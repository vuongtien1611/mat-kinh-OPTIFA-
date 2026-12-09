/**
 * Điều kiện để một khung hình được dùng để đo. Chỉ trả về lý do mà dữ liệu thật sự cho thấy.
 * Không có bước nhận ra kính đang đeo: MediaPipe không cung cấp, nên giao diện chỉ nhắc trước.
 */

export const LIMITS = {
  yawDeg: 8,
  pitchDeg: 8,
  rollDeg: 5,
  gaze: 0.08,            // độ lệch mống mắt trong hốc mắt (khoảng 14°)
  eyeOpen: 0.17,         // độ mở mí / bề rộng mắt
  irisMinPx: 14,
  irisMismatch: 0.1,     // chênh đường kính hai mống mắt
  faceMin: 0.22,         // bề rộng mặt / cạnh ngắn khung hình
  faceMax: 0.85,
  centreX: 0.2,          // tâm hai mắt lệch tâm vùng nhìn thấy, theo bề rộng vùng đó
  centreY: [0.2, 0.68],
  speed: 2.5,            // đường kính mống mắt mỗi giây
  turnDegPerSec: 25,
  lumaMin: 45,           // vùng củng mạc quá tối
  contrastMin: 0.08,     // mống mắt phải tối hơn hai bên
  sharpMin: 0.12         // độ dốc ở mép mống mắt / độ tương phản; mờ làm số đo bị đội lên vài mm
};

export const MESSAGES = {
  'no-face': 'Đưa khuôn mặt vào giữa khung hình.',
  'multi-face': 'Chỉ một người trong khung hình.',
  'off-centre': 'Đưa khuôn mặt vào giữa khung hình.',
  'too-far': 'Di chuyển lại gần camera một chút.',
  'too-close': 'Di chuyển ra xa camera một chút.',
  yaw: 'Nhìn thẳng về phía camera, không quay sang bên.',
  pitch: 'Giữ mặt ngang tầm camera, không cúi hay ngẩng.',
  roll: 'Giữ đầu thẳng, không nghiêng.',
  'eyes-closed': 'Vui lòng mở mắt.',
  gaze: 'Nhìn thẳng vào camera.',
  moving: 'Giữ đầu ổn định.',
  dark: 'Điều chỉnh ánh sáng để nhìn rõ mắt.',
  blur: 'Hình mắt chưa rõ nét. Giữ yên, lau ống kính và đủ sáng.',
  'eyes-unclear': 'Chưa nhìn rõ cả hai mắt. Không che mắt, tránh lóa sáng.',
  stalled: 'Đang chờ hình từ camera…'
};

/**
 * @param {object} input
 * @param {number} input.faces số khuôn mặt nhận được
 * @param {object|null} input.measure kết quả measureFrame
 * @param {{x,y,width,height}} [input.view] phần khung hình đang hiển thị, theo pixel video
 * @param {{luma,contrast,sharp}[]|null} [input.eyes] phân tích điểm ảnh của hai mắt
 * @param {{speed:number, turn:number}|null} [input.motion]
 * @returns {string|null} mã lý do, null khi khung hình dùng được
 */
export function judge({ faces, measure: m, view, eyes, motion }, limits = LIMITS) {
  if (!faces || !m) return 'no-face';
  if (faces > 1) return 'multi-face';

  const area = view || { x: 0, y: 0, width: m.width, height: m.height };
  const relX = (m.mid.x - area.x) / area.width;
  const relY = (m.mid.y - area.y) / area.height;
  const size = m.faceWidthPx / Math.min(m.width, m.height);
  if (size > limits.faceMax || m.faceWidthPx > area.width * 0.96) return 'too-close';
  if (Math.abs(relX - 0.5) > limits.centreX || relY < limits.centreY[0] || relY > limits.centreY[1]) return 'off-centre';
  if (size < limits.faceMin || m.irisPx < limits.irisMinPx) return 'too-far';

  if (Math.abs(m.euler.yaw) > limits.yawDeg) return 'yaw';
  if (Math.abs(m.euler.pitch) > limits.pitchDeg) return 'pitch';
  if (Math.abs(m.euler.roll) > limits.rollDeg) return 'roll';
  if (m.openRight < limits.eyeOpen || m.openLeft < limits.eyeOpen) return 'eyes-closed';

  if (eyes) {
    if (eyes.some(e => e.luma < limits.lumaMin)) return 'dark';
    if (eyes.some(e => e.contrast < limits.contrastMin)) return 'eyes-unclear';
    if (eyes.some(e => e.sharp < limits.sharpMin)) return 'blur';
  }
  if (Math.abs(m.irisRightPx - m.irisLeftPx) / m.irisPx > limits.irisMismatch) return 'eyes-unclear';
  if (Math.abs(m.gaze) > limits.gaze) return 'gaze';
  if (motion && (motion.speed > limits.speed || motion.turn > limits.turnDegPerSec)) return 'moving';
  return null;
}

/** Tốc độ dịch chuyển và quay đầu, so với khung hình cách đó chừng 150 ms để bớt nhiễu. */
export class MotionMeter {
  constructor(windowMs = 150) {
    this.windowMs = windowMs;
    this.history = [];
  }

  reset() {
    this.history = [];
  }

  update(m, time) {
    this.history.push({ time, mid: m.mid, iris: m.irisPx, euler: m.euler });
    while (this.history.length > 2 && time - this.history[1].time >= this.windowMs) this.history.shift();
    const past = this.history[0];
    const seconds = (time - past.time) / 1000;
    if (seconds < this.windowMs / 2000) return null;
    return {
      speed: Math.hypot(m.mid.x - past.mid.x, m.mid.y - past.mid.y) / m.irisPx / seconds,
      turn: Math.hypot(m.euler.yaw - past.euler.yaw, m.euler.pitch - past.euler.pitch, m.euler.roll - past.euler.roll) / seconds
    };
  }
}

/**
 * Chỉ số độ sáng, độ tương phản mống mắt và độ nét của một vùng mắt đã chuẩn hoá cỡ.
 * @param {Uint8ClampedArray} rgba ảnh width×height, mống mắt ở giữa, bán kính = radius
 */
export function eyeStats(rgba, width, height, radius) {
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const inner = [];
  const outer = [];
  // Mặt cắt ngang qua mống mắt, lấy trung bình nhiều hàng để nhiễu cảm biến không giả làm độ nét
  const profile = new Float64Array(width);
  let rows = 0;
  for (let y = 0; y < height; y += 1) {
    const dy = Math.abs(y - cy) / radius;
    if (dy > 0.45) continue;
    rows += 1;
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const luma = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
      profile[x] += luma;
      if (dy > 0.35) continue;
      const dx = Math.abs(x - cx) / radius;
      if (dx <= 0.75) inner.push(luma);
      else if (dx >= 1.25 && dx <= 1.6) outer.push(luma);
    }
  }
  const pick = (list, q) => {
    list.sort((a, b) => a - b);
    return list.length ? list[Math.min(list.length - 1, Math.floor(list.length * q))] : 0;
  };
  const dark = pick(inner, 0.5);
  const light = pick(outer, 0.6);

  // Độ dốc lớn nhất ở hai mép: mép trái từ sáng sang tối, mép phải từ tối sang sáng
  let left = 0;
  let right = 0;
  for (let x = 1; x < width - 1; x += 1) {
    const dx = (x - cx) / radius;
    const slope = (profile[x + 1] - profile[x - 1]) / 2 / (rows || 1);
    if (dx >= -1.4 && dx <= -0.6) left = Math.max(left, -slope);
    else if (dx >= 0.6 && dx <= 1.4) right = Math.max(right, slope);
  }
  return {
    luma: light,
    contrast: (light - dark) / (light + 1),
    sharp: (left + right) / 2 / Math.max(light - dark, 20)
  };
}

/** Cắt hai vùng mắt từ video vào canvas nhỏ trong bộ nhớ (không lưu, không gửi đi) rồi chấm điểm. */
export function createEyeSampler() {
  const canvas = document.createElement('canvas');
  const radius = 12;
  canvas.width = Math.round(radius * 3.6);
  canvas.height = radius * 2;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  return (source, m) => [
    [m.right, m.irisRightPx],
    [m.left, m.irisLeftPx]
  ].map(([centre, diameter]) => {
    const r = diameter / 2;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, centre.x - r * 1.8, centre.y - r, r * 3.6, r * 2, 0, 0, canvas.width, canvas.height);
    return eyeStats(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, radius);
  });
}
