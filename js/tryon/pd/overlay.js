/**
 * Hình vẽ trên khung camera: khung căn mặt, hai điểm mống mắt, đường đo.
 * Vẽ trên một canvas riêng KHÔNG bị lật gương (để chữ đọc được), nên tự tính toạ độ
 * theo object-fit và gương của video.
 */

import { PointSmoother } from './smoothing.js';

const GOLD = '#E1AB31';
const NAVY = '#14294B';
const WHITE = '#FFFFFF';
const TONES = { ready: '#2fbf71', adjust: '#e5484d', idle: GOLD };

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

export class PdOverlay {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.smoother = new PointSmoother();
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
      this.smoother.reset();
    }
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { width, height };
  }

  clear() {
    this.context.setTransform(1, 0, 0, 1, 0, 0);
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.points = null;
  }

  /**
   * @param {object} frame
   * @param {object|null} frame.measure số đo của khung hình hiện tại
   * @param {object|null} frame.mapping createMapping(...)
   * @param {'ready'|'adjust'|'idle'} frame.tone
   * @param {string} frame.label chữ trên đường đo
   */
  draw({ measure, mapping, tone = 'idle', label = 'PD' }) {
    const { width, height } = this.resize();
    const g = this.context;
    g.clearRect(0, 0, width, height);
    this.points = null;
    if (!width || !height) return;

    // Khung căn mặt: tâm mắt nên nằm quanh đường 44% chiều cao
    const ry = Math.min(height * 0.4, width * 0.52);
    const rx = ry * 0.74;
    g.save();
    g.lineWidth = 2.5;
    g.setLineDash([9, 7]);
    g.strokeStyle = TONES[tone];
    g.beginPath();
    g.ellipse(width / 2, height * 0.5, rx, ry, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();

    if (!measure || !mapping) {
      this.smoother.reset();
      return;
    }

    let [a, b] = this.smoother.update([mapping.toView(measure.right), mapping.toView(measure.left)], 24);
    if (a.x > b.x) [a, b] = [b, a];
    const radius = Math.max(4, (measure.irisPx * mapping.scale) / 2);
    this.points = { a, b, radius };

    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const u = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };

    // Đường đo với mũi tên hai đầu, viền navy để thấy được trên mọi nền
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
    g.strokeStyle = NAVY;
    g.lineWidth = 4.5;
    line();
    g.strokeStyle = GOLD;
    g.lineWidth = 2;
    line();

    [a, b].forEach(p => {
      g.beginPath();
      g.arc(p.x, p.y, radius, 0, Math.PI * 2);
      g.lineWidth = 3.5;
      g.strokeStyle = NAVY;
      g.stroke();
      g.lineWidth = 1.6;
      g.strokeStyle = GOLD;
      g.stroke();
      g.beginPath();
      g.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
      g.fillStyle = WHITE;
      g.fill();
      g.lineWidth = 1;
      g.strokeStyle = NAVY;
      g.stroke();
    });

    // Nhãn đặt phía trên, cách mắt đủ xa để không che
    g.font = '700 13px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    const boxWidth = g.measureText(label).width + 18;
    const x = Math.min(width - boxWidth / 2 - 4, Math.max(boxWidth / 2 + 4, (a.x + b.x) / 2));
    const y = Math.max(14, (a.y + b.y) / 2 - radius - 24);
    g.fillStyle = NAVY;
    g.beginPath();
    if (g.roundRect) g.roundRect(x - boxWidth / 2, y - 11, boxWidth, 22, 11);
    else g.rect(x - boxWidth / 2, y - 11, boxWidth, 22);
    g.fill();
    g.fillStyle = GOLD;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, x, y + 0.5);
  }
}
