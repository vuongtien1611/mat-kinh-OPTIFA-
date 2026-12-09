/**
 * Máy trạng thái của một lần đo PD. Không đụng DOM và không tự đặt hẹn giờ: mọi mốc thời
 * gian đi vào qua push() / tick(), nên kiểm thử được trong Node.
 *
 *   IDLE → ALIGNING → COUNTDOWN → MEASURING → PROCESSING → COMPLETED
 *   Đo với thẻ: MEASURING (chụp loạt ngắn) → MARKING (người dùng đánh dấu góc) → PROCESSING
 *   Bất kỳ lúc nào: → CANCELLED; đo không được: → ERROR.
 */

import { aggregate } from './estimator.js';
import { median, robustSpread } from './smoothing.js';
import { solveCard } from './calibration.js';

export const STATES = Object.freeze({
  IDLE: 'IDLE', ALIGNING: 'ALIGNING', COUNTDOWN: 'COUNTDOWN', MEASURING: 'MEASURING',
  MARKING: 'MARKING', PROCESSING: 'PROCESSING', COMPLETED: 'COMPLETED', ERROR: 'ERROR', CANCELLED: 'CANCELLED'
});

export const TIMING = {
  settleMs: 500,         // đạt điều kiện liên tục bấy lâu mới đếm ngược
  countdownMs: 3000,
  countdownGraceMs: 400,
  measureMinMs: 2000,
  measureMaxMs: 6500,
  graceMs: 700,          // sai điều kiện lâu hơn thế (chớp mắt thì ngắn hơn) là đo lại từ đầu
  minValid: 30,
  minRatio: 0.6,
  cardMinMs: 700,
  cardMinValid: 12,
  stallMs: 1500,
  alignTimeoutMs: 60000,
  messageMs: 300         // lý do mới phải kéo dài mới thay thông báo, để chữ không nhấp nháy
};

const ACTIVE = [STATES.ALIGNING, STATES.COUNTDOWN, STATES.MEASURING];

export class PdSession {
  constructor({ method = 'camera', onChange, timing = {} } = {}) {
    this.method = method === 'card' ? 'card' : 'camera';
    this.timing = { ...TIMING, ...timing };
    this.onChange = onChange || (() => {});
    this.state = STATES.IDLE;
    this.clear();
  }

  clear() {
    this.samples = [];
    this.total = 0;
    this.reason = null;
    this.pending = null;
    this.result = null;
    this.error = null;
    this.restarts = 0;
    this.lastFrameId = null;
    this.lastFrameAt = null;
    this.goodSince = null;
    this.badSince = null;
    this.phaseAt = 0;
    this.alignAt = 0;
    this.seen = {};
    this.card = null;
  }

  get active() {
    return ACTIVE.includes(this.state);
  }

  start(now) {
    this.clear();
    this.alignAt = now;
    this.lastFrameAt = now;
    this.to(STATES.ALIGNING, now);
  }

  cancel() {
    if (this.state === STATES.CANCELLED) return;
    this.samples = [];
    this.card = null;
    this.result = null;
    this.to(STATES.CANCELLED, this.phaseAt);
  }

  to(state, now) {
    this.state = state;
    this.phaseAt = now;
    this.onChange(this);
  }

  realign(now, reason) {
    this.samples = [];
    this.total = 0;
    this.goodSince = null;
    this.badSince = null;
    if (this.state !== STATES.ALIGNING) {
      this.restarts += 1;
      this.alignAt = now;
      if (reason) this.reason = reason;
      this.to(STATES.ALIGNING, now);
    }
  }

  fail(code, now) {
    this.error = code;
    this.samples = [];
    this.card = null;
    this.to(STATES.ERROR, now);
  }

  showReason(reason, now) {
    if (reason === this.reason) {
      this.pending = null;
      return;
    }
    if (this.pending?.reason !== reason) this.pending = { reason, since: now };
    if (this.reason === null || reason === null || now - this.pending.since >= this.timing.messageMs) {
      this.reason = reason;
      this.pending = null;
    }
  }

  /**
   * Một khung hình mới. frameId giống khung trước thì bỏ qua (không đếm hai lần một hình).
   * @param {{frameId:number, reason:string|null, measure:object|null}} sample
   */
  push({ frameId, reason, measure }, now) {
    if (!this.active || frameId === this.lastFrameId) return;
    this.lastFrameId = frameId;
    this.lastFrameAt = now;
    const t = this.timing;
    const good = !reason && Boolean(measure);
    this.showReason(good ? null : reason || 'no-face', now);
    if (good) {
      this.goodSince ??= now;
      this.badSince = null;
    } else {
      this.goodSince = null;
      this.badSince ??= now;
      this.seen[reason] = (this.seen[reason] || 0) + 1;
    }

    if (this.state === STATES.ALIGNING) {
      if (good && now - this.goodSince >= t.settleMs) this.to(STATES.COUNTDOWN, now);
      else this.checkTimeout(now);
    } else if (this.state === STATES.COUNTDOWN) {
      if (!good && now - this.badSince >= t.countdownGraceMs) this.realign(now, reason);
      else if (good && now - this.phaseAt >= t.countdownMs) {
        this.samples = [];
        this.total = 0;
        this.to(STATES.MEASURING, now);
      }
    } else if (this.state === STATES.MEASURING) {
      if (!good && now - this.badSince >= t.graceMs) {
        this.realign(now, reason);
        return;
      }
      this.total += 1;
      if (good) this.samples.push(measure);
      this.finishMeasuring(now);
    }
    if (this.active) this.onChange(this);
  }

  finishMeasuring(now) {
    const t = this.timing;
    const card = this.method === 'card';
    const minMs = card ? t.cardMinMs : t.measureMinMs;
    const minValid = card ? t.cardMinValid : t.minValid;
    const elapsed = now - this.phaseAt;
    const enough = elapsed >= minMs && this.samples.length >= minValid;
    if (!enough && elapsed < t.measureMaxMs) return;
    if (!enough || this.samples.length / this.total < t.minRatio) {
      this.fail('not-enough', now);
      return;
    }
    if (card) {
      this.holdCard(now);
      return;
    }
    this.to(STATES.PROCESSING, now);
    const outcome = aggregate(this.samples.map(s => s.pdMm));
    if (!outcome.ok) {
      this.fail(outcome.reason, now);
      return;
    }
    this.complete({
      method: 'camera',
      pdMm: Math.round(outcome.pdMm),
      stability: outcome.stability,
      frames: outcome.kept,
      spreadMm: outcome.spread
    }, now);
  }

  /** Đo với thẻ: giữ số đo hai mắt của loạt ảnh để ghép với thẻ trên khung hình đã dừng. */
  holdCard(now) {
    const pick = key => median(this.samples.map(s => key(s)));
    const sep = this.samples.map(s => s.sepCorrectedPx);
    if (robustSpread(sep) / median(sep) > 0.02) {
      this.fail('unstable', now);
      return;
    }
    const last = this.samples[this.samples.length - 1];
    this.card = {
      sepPx: median(sep),
      irisPdMm: pick(s => s.pdMm),
      spreadRatio: robustSpread(sep) / median(sep),
      frames: this.samples.length,
      eyes: { right: last.right, left: last.left, irisPx: pick(s => s.irisPx) },
      width: last.width,
      height: last.height
    };
    this.samples = [];
    this.to(STATES.MARKING, now);
  }

  /** @returns {string|null} lý do thẻ không dùng được, null khi đã có kết quả */
  submitCard(corners, now) {
    if (this.state !== STATES.MARKING || !this.card) return 'state';
    const c = this.card;
    const solved = solveCard(corners, c);
    if (!solved.ok) return solved.reason;
    const { pdMm, distanceMm } = solved;
    this.to(STATES.PROCESSING, now);
    this.card = null;
    this.complete({
      method: 'card',
      pdMm: Math.round(pdMm),
      stability: c.spreadRatio <= 0.01 ? 'high' : 'medium',
      frames: c.frames,
      distanceMm
    }, now);
    return null;
  }

  complete(result, now) {
    this.result = result;
    this.samples = [];
    this.reason = null;
    this.to(STATES.COMPLETED, now);
  }

  checkTimeout(now) {
    if (now - this.alignAt < this.timing.alignTimeoutMs) return;
    this.blocker = Object.entries(this.seen).sort((a, b) => b[1] - a[1])[0]?.[0] || 'no-face';
    this.fail('timeout', now);
  }

  /** Gọi định kỳ: camera đứng hình (ẩn tab, mất khung) thì bỏ dữ liệu đang gom. */
  tick(now) {
    if (!this.active) return;
    if (now - this.lastFrameAt > this.timing.stallMs) {
      this.reason = 'stalled';
      if (this.state !== STATES.ALIGNING) this.realign(now, 'stalled');
      else {
        this.goodSince = null;
        this.checkTimeout(now);
        if (this.active) this.onChange(this);
      }
    }
  }

  /** Số hiển thị khi đếm ngược và phần đã đo. */
  view(now) {
    const t = this.timing;
    const card = this.method === 'card';
    let progress = 0;
    if (this.state === STATES.MEASURING) {
      const byTime = (now - this.phaseAt) / (card ? t.cardMinMs : t.measureMinMs);
      const byFrames = this.samples.length / (card ? t.cardMinValid : t.minValid);
      progress = Math.max(0, Math.min(1, byTime, byFrames));
    }
    return {
      state: this.state,
      reason: this.reason,
      count: this.state === STATES.COUNTDOWN ? Math.max(1, Math.ceil((t.countdownMs - (now - this.phaseAt)) / 1000)) : 0,
      progress,
      valid: this.samples.length
    };
  }
}
