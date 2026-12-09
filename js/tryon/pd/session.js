/**
 * Máy trạng thái của một lần đo PD. Không đụng DOM và không tự đặt hẹn giờ: mọi mốc thời
 * gian đi vào qua push() / tick(), nên kiểm thử được trong Node.
 *
 *   IDLE → ALIGNING (tìm mặt, chờ đạt điều kiện) → MEASURING (thu mẫu) ⇄ PAUSED → PROCESSING → COMPLETED
 *   Đo với thẻ: MEASURING (chụp loạt ngắn) → MARKING (người dùng đánh dấu góc) → PROCESSING
 *   Bất kỳ lúc nào: → CANCELLED; đo không được: → ERROR.
 *
 * Thu mẫu thông minh:
 *  – Không có đếm ngược và không cần liên tục hợp lệ: khung hình không đạt chỉ bị bỏ qua.
 *  – Chớp mắt / rung nhẹ (dưới pauseMs) không làm gì; kéo dài hơn thì TẠM DỪNG, giữ mẫu đã có
 *    và tự tiếp tục khi điều kiện trở lại; tạm dừng quá abandonMs mới bỏ mẫu và tìm lại từ đầu.
 *  – Mẫu nằm trong cửa sổ thời gian windowMs; khoảng cách hoặc tư thế đổi nhiều thì bỏ mẫu cũ.
 *  – Mỗi mẫu có trọng số chất lượng; kết thúc ngay khi đủ mẫu độc lập và sai số chuẩn đạt.
 */

import { aggregate } from './estimator.js';
import { median, robustSpread } from './smoothing.js';
import { solveCard } from './calibration.js';

export const STATES = Object.freeze({
  IDLE: 'IDLE', ALIGNING: 'ALIGNING', MEASURING: 'MEASURING', PAUSED: 'PAUSED',
  MARKING: 'MARKING', PROCESSING: 'PROCESSING', COMPLETED: 'COMPLETED', ERROR: 'ERROR', CANCELLED: 'CANCELLED'
});

export const TIMING = {
  startFrames: 4,        // số khung hình đạt liên tiếp để bắt đầu thu mẫu
  startMs: 150,
  minGapMs: 12,          // hai khung hình cách nhau ít hơn thế coi là một (không tính lặp)
  windowMs: 5000,        // chỉ dùng mẫu trong khoảng này
  pauseMs: 450,          // sai điều kiện lâu hơn thế mới tạm dừng (chớp mắt ~ 100–400 ms thì không)
  resumeFrames: 2,       // số khung hình đạt liên tiếp để tiếp tục sau khi tạm dừng
  abandonMs: 5000,       // tạm dừng lâu hơn thế thì bỏ mẫu cũ, tìm lại từ đầu
  minSamples: 24,
  minSpanMs: 1200,       // mẫu phải trải trên khoảng thời gian này (không chốt trong tích tắc)
  maxSamples: 150,
  collectMaxMs: 14000,   // thu mẫu quá lâu mà vẫn chưa ổn định thì báo không ổn định
  minScore: 0.3,
  conditionRatio: 0.15,  // cỡ mống mắt đổi hơn thế = khoảng cách đã đổi
  conditionYawDeg: 7,
  cardMinMs: 700,
  cardMinSamples: 12,
  cardMaxMs: 8000,
  slowMs: 15000,         // chưa xong sau chừng này thì gợi ý thử lại hoặc dùng thẻ chuẩn
  stallMs: 1500,
  timeoutMs: 45000,
  messageMs: 300         // lý do mới phải kéo dài mới thay thông báo, để chữ không nhấp nháy
};

const ACTIVE = [STATES.ALIGNING, STATES.MEASURING, STATES.PAUSED];
const TRACE = 240;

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
    this.reason = null;
    this.tip = null;
    this.checks = null;
    this.pending = null;
    this.result = null;
    this.error = null;
    this.blocker = null;
    this.blockers = [];
    this.errorInfo = null;
    this.pauses = 0;
    this.resets = 0;
    this.lastFrameId = null;
    this.lastFrameAt = null;
    this.goodRun = 0;
    this.goodSince = null;
    this.badSince = null;
    this.phaseAt = 0;
    this.alignAt = 0;
    this.collectAt = 0;
    this.finishedAt = 0;
    this.seen = {};
    this.card = null;
    this.latest = null;
    // Thống kê để gỡ lỗi: chỉ con số, không có ảnh hay toạ độ khuôn mặt, và mất khi đóng hộp
    this.stats = { frames: 0, accepted: 0, rejected: 0, lowScore: 0, byReason: {}, scoreSum: 0 };
    this.trace = [];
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

  /** Bỏ mẫu và tìm lại từ đầu (đổi khoảng cách, tạm dừng quá lâu). */
  restart(now, reason) {
    this.samples = [];
    this.goodRun = 0;
    this.goodSince = null;
    this.resets += 1;
    if (reason) this.reason = reason;
    if (this.state !== STATES.ALIGNING) this.to(STATES.ALIGNING, now);
  }

  fail(code, now, extra = {}) {
    this.error = code;
    this.finishedAt = now;
    this.blockers = Object.entries(this.seen).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([reason, count]) => ({ reason, count }));
    this.blocker = this.blockers[0]?.reason || null;
    this.errorInfo = extra;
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
   * @param {{frameId:number, reason:string|null, score?:number, tip?:string|null, checks?:object, measure:object|null}} sample
   *   reason: lý do bắt buộc (khung hình bị loại), null khi dùng được. score: trọng số 0..1.
   */
  push({ frameId, reason, score = 1, tip = null, checks = null, measure }, now) {
    if (!this.active || frameId === this.lastFrameId) return;
    this.lastFrameId = frameId;
    this.lastFrameAt = now;
    const t = this.timing;
    const lowScore = !reason && Boolean(measure) && score < t.minScore;
    const good = !reason && Boolean(measure) && !lowScore;
    const why = good ? null : reason || (measure ? 'low-quality' : 'no-face');
    if (checks) this.checks = checks;
    this.tip = good ? tip : null;
    this.showReason(why, now);

    this.stats.frames += 1;
    if (good) {
      this.stats.accepted += 1;
      this.stats.scoreSum += score;
      this.goodRun += 1;
      this.goodSince ??= now;
      this.badSince = null;
    } else {
      this.stats.rejected += 1;
      if (lowScore) this.stats.lowScore += 1;
      this.stats.byReason[why] = (this.stats.byReason[why] || 0) + 1;
      this.seen[why] = (this.seen[why] || 0) + 1;
      this.goodRun = 0;
      this.goodSince = null;
      this.badSince ??= now;
    }
    this.record(now, why, score, measure);

    if (this.state === STATES.ALIGNING) {
      if (good) {
        this.addSample(measure, score, now);
        if (this.goodRun >= t.startFrames && now - this.goodSince >= t.startMs) {
          this.collectAt = now;
          this.to(STATES.MEASURING, now);
        }
      } else if (this.samples.length && now - this.badSince > t.pauseMs) {
        this.samples = [];
      }
      this.checkTimeout(now);
    } else if (this.state === STATES.MEASURING) {
      if (good) this.addSample(measure, score, now);
      else if (now - this.badSince >= t.pauseMs) {
        this.pauses += 1;
        this.to(STATES.PAUSED, now);
      }
      if (this.state === STATES.MEASURING) this.tryFinish(now);
    } else if (this.state === STATES.PAUSED) {
      if (good) this.addSample(measure, score, now);
      if (good && this.goodRun >= t.resumeFrames) this.to(STATES.MEASURING, now);
      else if (now - this.phaseAt >= t.abandonMs) this.restart(now, why);
    }
    if (this.active) {
      this.checkTimeout(now);
      if (this.active) this.onChange(this);
    }
  }

  /** Thêm một mẫu hợp lệ; bỏ mẫu quá cũ và mẫu thu trong điều kiện khác (khoảng cách, góc quay). */
  addSample(measure, score, now) {
    const t = this.timing;
    const last = this.samples[this.samples.length - 1];
    if (last && now - last.t < t.minGapMs) return;
    this.samples = this.samples.filter(s => now - s.t <= t.windowMs);
    if (this.samples.length >= 5) {
      const iris = median(this.samples.map(s => s.irisPx));
      const yaw = median(this.samples.map(s => s.yaw));
      if (Math.abs(measure.irisPx / iris - 1) > t.conditionRatio || Math.abs(measure.euler.yaw - yaw) > t.conditionYawDeg) {
        this.samples = [];
        this.resets += 1;
        this.collectAt = now;
      }
    }
    this.samples.push({ ...measure, t: now, score, yaw: measure.euler.yaw });
    if (this.samples.length > t.maxSamples) this.samples.shift();
  }

  get needed() {
    return this.method === 'card' ? this.timing.cardMinSamples : this.timing.minSamples;
  }

  get spanMs() {
    const n = this.samples.length;
    return n > 1 ? this.samples[n - 1].t - this.samples[0].t : 0;
  }

  tryFinish(now) {
    const t = this.timing;
    const card = this.method === 'card';
    const n = this.samples.length;
    const spanNeeded = card ? t.cardMinMs : t.minSpanMs;
    const maxMs = card ? t.cardMaxMs : t.collectMaxMs;
    const ready = n >= this.needed && this.spanMs >= spanNeeded;

    if (ready && card) {
      const sep = this.samples.map(s => s.sepPx);
      if (robustSpread(sep) / median(sep) <= 0.02) {
        this.holdCard(now);
        return;
      }
    } else if (ready) {
      const outcome = aggregate(this.samples.map(s => s.pdMm), undefined, this.samples.map(s => s.score));
      this.latest = outcome;
      if (outcome.ok) {
        this.to(STATES.PROCESSING, now);
        this.finishedAt = now;
        this.complete({
          method: 'camera',
          pdMm: Math.round(outcome.pdMm),
          stability: outcome.stability,
          frames: outcome.kept,
          spreadMm: outcome.spread,
          stdErrMm: outcome.stdErr,
          meanScore: this.samples.reduce((s, x) => s + x.score, 0) / n,
          durationMs: now - this.alignAt
        }, now);
        return;
      }
      if (outcome.reason === 'implausible') {
        this.fail('implausible', now);
        return;
      }
    }
    if (now - this.collectAt > maxMs) {
      this.fail(n < this.needed ? 'not-enough' : 'unstable', now, this.latest || {});
    }
  }

  /** Đo với thẻ: giữ số đo hai mắt của loạt ảnh để ghép với thẻ trên khung hình đã dừng. */
  holdCard(now) {
    const pick = key => median(this.samples.map(s => key(s)));
    // Thẻ nằm trên trán, cùng mặt phẳng và cùng góc quay với hai mắt nên không bù yaw ở đây
    const sep = this.samples.map(s => s.sepPx);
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
    this.tip = null;
    this.to(STATES.COMPLETED, now);
  }

  checkTimeout(now) {
    if (!this.active || now - this.alignAt < this.timing.timeoutMs) return;
    this.fail('timeout', now);
  }

  /** Gọi định kỳ: camera đứng hình (ẩn tab, mất khung) thì tạm dừng, lâu quá thì bỏ dữ liệu. */
  tick(now) {
    if (!this.active) return;
    const t = this.timing;
    if (now - this.lastFrameAt > t.stallMs) {
      this.reason = 'stalled';
      this.checks = null; // không còn hình mới thì không khẳng định điều kiện nào đạt
      this.goodSince = null;
      this.goodRun = 0;
      if (this.state === STATES.MEASURING) {
        this.pauses += 1;
        this.to(STATES.PAUSED, now);
      } else if (this.state === STATES.PAUSED && now - this.phaseAt >= t.abandonMs) {
        this.restart(now, 'stalled');
      }
      this.checkTimeout(now);
      if (this.active) this.onChange(this);
    }
  }

  /** Ghi một dòng gỡ lỗi (chỉ con số) vào vòng đệm giới hạn. */
  record(now, reason, score, m) {
    this.trace.push({
      t: Math.round(now),
      reason,
      score: Math.round(score * 100) / 100,
      pd: m ? Math.round(m.pdMm * 10) / 10 : null,
      iris: m ? Math.round(m.irisPx * 10) / 10 : null,
      sep: m ? Math.round(m.sepPx * 10) / 10 : null,
      yaw: m ? Math.round(m.euler.yaw * 10) / 10 : null,
      pitch: m ? Math.round(m.euler.pitch * 10) / 10 : null,
      roll: m ? Math.round(m.euler.roll * 10) / 10 : null
    });
    if (this.trace.length > TRACE) this.trace.shift();
  }

  /** Mô hình hiển thị: giao diện chỉ đọc từ đây. */
  view(now) {
    const t = this.timing;
    const card = this.method === 'card';
    const n = this.samples.length;
    const spanNeeded = card ? t.cardMinMs : t.minSpanMs;
    const measuring = this.state === STATES.MEASURING || this.state === STATES.PAUSED;
    // Tiến trình = phần nhỏ hơn của "số mẫu hợp lệ đã có" và "thời gian mẫu đã trải"; dừng ở 95%
    // cho tới khi số đo thật sự ổn định (kết thúc mới lên 100%), không có số đếm giả.
    const raw = measuring ? Math.min(1, n / this.needed, this.spanMs / spanNeeded) : 0;
    const done = this.state === STATES.COMPLETED || this.state === STATES.MARKING || this.state === STATES.PROCESSING;
    const elapsed = this.active ? now - this.alignAt : 0;
    return {
      state: this.state,
      reason: this.reason,
      tip: this.tip,
      checks: this.checks,
      progress: done ? 1 : Math.min(0.95, raw * 0.95),
      settling: measuring && raw >= 1,
      valid: n,
      needed: this.needed,
      paused: this.state === STATES.PAUSED,
      slow: this.active && elapsed > t.slowMs,
      elapsedMs: elapsed
    };
  }
}
