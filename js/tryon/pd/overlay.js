/**
 * Hình vẽ trên khung camera: khung bốn góc bám khuôn mặt, vùng hướng dẫn cố định (khi chưa thấy
 * mặt), hai vòng mống mắt, đường đo và nhãn PD.
 * Vẽ trên một canvas riêng KHÔNG bị lật gương (để chữ đọc được), nên tự tính toạ độ theo
 * object-fit và gương của video (createMapping).
 *
 * Khung bám mặt chỉ là phản hồi hình ảnh. Việc kiểm tra "mặt có nằm trong vùng đo hay không"
 * làm ở quality.js, trên toạ độ video, độc lập với những gì vẽ ở đây, nên khung bám mặt không
 * thể làm điều kiện vị trí luôn "đạt".
 */

import { PointFilter } from './smoothing.js';

export const GOLD = '#E1AB31';
export const BROWN = '#6C391A';
const BROWN_DARK = '#4A2815';
const WHITE = '#FFFFFF';
const GOLD_TEXT = '#F2C45A'; // chữ vàng trên nền nâu cần sáng hơn để đạt 4,5:1
const GREEN = '#3DDC84';
export const TONES = { ready: GREEN, adjust: GOLD, idle: GOLD };

/** Phép biến đổi từ pixel video sang pixel CSS của khung hiển thị (và ngược lại). */
export function createMapping({ mediaWidth, mediaHeight, viewWidth, viewHeight, fit = 'cover', mirrored = false }) {
  const ratios = [viewWidth / mediaWidth, viewHeight / mediaHeight];
  const scale = fit === 'contain' ? Math.min(...ratios) : Math.max(...ratios);
  const dx = (viewWidth - mediaWidth * scale) / 2;
  const dy = (viewHeight - mediaHeight * scale) / 2;
  const flip = x => (mirrored ? viewWidth - x : x);
  return {
    scale,
    toView: p => ({ x: flip(dx + p.x * scale), y: dy + p.y * scale }),
    toMedia: p => ({ x: (flip(p.x) - dx) / scale, y: (p.y - dy) / scale }),
    /** Phần khung hình thật sự nhìn thấy, theo pixel video. */
    visible() {
      const x = Math.max(0, -dx / scale);
      const y = Math.max(0, -dy / scale);
      return { x, y, width: Math.min(mediaWidth, viewWidth / scale), height: Math.min(mediaHeight, viewHeight / scale) };
    }
  };
}

/** Bốn góc bo tròn của khung quét. */
function brackets(g, x, y, w, h, arm, radius, colour, width) {
  const r = Math.min(radius, arm, w / 2, h / 2);
  const draw = () => {
    g.beginPath();
    g.moveTo(x, y + arm);
    g.lineTo(x, y + r);
    g.arcTo(x, y, x + r, y, r);
    g.lineTo(x + arm, y);
    g.moveTo(x + w - arm, y);
    g.lineTo(x + w - r, y);
    g.arcTo(x + w, y, x + w, y + r, r);
    g.lineTo(x + w, y + arm);
    g.moveTo(x + w, y + h - arm);
    g.lineTo(x + w, y + h - r);
    g.arcTo(x + w, y + h, x + w - r, y + h, r);
    g.lineTo(x + w - arm, y + h);
    g.moveTo(x + arm, y + h);
    g.lineTo(x + r, y + h);
    g.arcTo(x, y + h, x, y + h - r, r);
    g.lineTo(x, y + h - arm);
    g.stroke();
  };
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = BROWN_DARK;
  g.globalAlpha = 0.55;
  g.lineWidth = width + 3;
  draw();
  g.globalAlpha = 1;
  g.strokeStyle = colour;
  g.lineWidth = width;
  draw();
}

export class PdOverlay {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.eyes = new PointFilter(2, { minCutoff: 1.6, beta: 0.04 }, 80);
    this.box = new PointFilter(2, { minCutoff: 0.9, beta: 0.012 }, 160);
    this.points = null;
    this.frame = null;
  }

  resize() {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.eyes.reset();
      this.box.reset();
    }
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { width, height };
  }

  clear() {
    this.context.setTransform(1, 0, 0, 1, 0, 0);
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.points = null;
    this.frame = null;
  }

  /**
   * @param {object} frame
   * @param {object|null} frame.measure số đo của khung hình hiện tại
   * @param {object|null} frame.mapping createMapping(...)
   * @param {'ready'|'adjust'|'idle'} frame.tone
   * @param {string} frame.label chữ trên đường đo
   * @param {number} frame.time thời điểm khung hình (ms), cho bộ lọc làm mượt
   * @param {boolean} [frame.guide] hiện vùng hướng dẫn cố định khi chưa thấy mặt
   */
  draw({ measure, mapping, tone = 'idle', label = 'PD', time = performance.now(), guide = true }) {
    const { width, height } = this.resize();
    const g = this.context;
    g.clearRect(0, 0, width, height);
    this.points = null;
    this.frame = null;
    if (!width || !height) return;
    const colour = TONES[tone];

    if (!measure || !mapping) {
      this.eyes.reset();
      this.box.reset();
      if (guide) this.guide(g, width, height);
      return;
    }

    // ---- khung bốn góc bám khuôn mặt (làm mượt bằng One Euro: ít trễ khi di chuyển)
    const f = measure.faceBox;
    if (f) {
      const corners = [mapping.toView({ x: f.x0, y: f.y0 }), mapping.toView({ x: f.x1, y: f.y1 })];
      let [p, q] = this.box.update([
        { x: Math.min(corners[0].x, corners[1].x), y: Math.min(corners[0].y, corners[1].y) },
        { x: Math.max(corners[0].x, corners[1].x), y: Math.max(corners[0].y, corners[1].y) }
      ], time);
      const padX = (q.x - p.x) * 0.1;
      const padY = (q.y - p.y) * 0.08;
      p = { x: p.x - padX, y: p.y - padY };
      q = { x: q.x + padX, y: q.y + padY };
      const w = q.x - p.x;
      const h = q.y - p.y;
      this.frame = { x: p.x, y: p.y, width: w, height: h };
      brackets(g, p.x, p.y, w, h, Math.max(16, Math.min(40, Math.min(w, h) * 0.2)), 12, colour, 3.5);
    }

    // ---- hai mống mắt và đường đo
    let [a, b] = this.eyes.update([mapping.toView(measure.right), mapping.toView(measure.left)], time);
    if (a.x > b.x) [a, b] = [b, a];
    const radius = Math.max(4, (measure.irisPx * mapping.scale) / 2);
    this.points = { a, b, radius };

    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const u = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
    // Đường đo với mũi tên hai đầu, viền nâu đậm để thấy được trên mọi nền
    const head = Math.max(6, radius * 0.7);
    const line = () => {
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      [[a, 1], [b, -1]].forEach(([p, s]) => {
        [-1, 1].forEach(side => {
          g.moveTo(p.x, p.y);
          g.lineTo(p.x + s * u.x * head - side * u.y * head * 0.55, p.y + s * u.y * head + side * u.x * head * 0.55);
        });
      });
      g.stroke();
    };
    g.lineCap = 'round';
    g.strokeStyle = BROWN;
    g.lineWidth = 4.5;
    line();
    g.strokeStyle = GOLD;
    g.lineWidth = 2;
    line();

    [a, b].forEach(point => {
      g.beginPath();
      g.arc(point.x, point.y, radius, 0, Math.PI * 2);
      g.lineWidth = 3.5;
      g.strokeStyle = BROWN;
      g.stroke();
      g.lineWidth = 1.6;
      g.strokeStyle = GOLD;
      g.stroke();
      g.beginPath();
      g.arc(point.x, point.y, 2.4, 0, Math.PI * 2);
      g.fillStyle = WHITE;
      g.fill();
      g.lineWidth = 1;
      g.strokeStyle = BROWN;
      g.stroke();
    });

    // Nhãn đặt phía trên, cách mắt đủ xa để không che
    g.font = '700 13px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    const boxWidth = g.measureText(label).width + 18;
    const x = Math.min(width - boxWidth / 2 - 4, Math.max(boxWidth / 2 + 4, (a.x + b.x) / 2));
    const y = Math.max(14, (a.y + b.y) / 2 - radius - 24);
    g.fillStyle = BROWN;
    g.beginPath();
    if (g.roundRect) g.roundRect(x - boxWidth / 2, y - 11, boxWidth, 22, 11);
    else g.rect(x - boxWidth / 2, y - 11, boxWidth, 22);
    g.fill();
    g.fillStyle = GOLD_TEXT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, x, y + 0.5);
  }

  /** Vùng hướng dẫn cố định khi chưa thấy mặt: nhỏ gọn, không che, chỉ gợi ý chỗ đặt mặt. */
  guide(g, width, height) {
    const h = Math.min(height * 0.56, width * 0.86);
    const w = h * 0.8;
    const x = (width - w) / 2;
    const y = height * 0.46 - h / 2;
    g.save();
    g.setLineDash([2, 9]);
    brackets(g, x, y, w, h, Math.min(w, h) * 0.2, 14, 'rgba(225, 171, 49, 0.9)', 3);
    g.restore();
    this.frame = null;
  }
}
