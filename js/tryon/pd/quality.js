/**
 * Chấm chất lượng từng khung hình. Ba loại điều kiện, tách bạch:
 *   BẮT BUỘC  – vi phạm thì khung hình KHÔNG được dùng (reason): không có mặt, hai mặt, một mắt
 *               nhắm/che/nhận sai, mống mắt quá nhỏ, tư thế quá lệch, mờ, tối, mắt bị cắt…
 *   CẢNH BÁO  – vẫn dùng nhưng trọng số thấp đi (score) và có gợi ý (tip): lệch tâm, hơi nghiêng,
 *               hơi xa, hơi chuyển động…
 *   CĂN CHỈNH – chỉ để hướng dẫn người dùng (vị trí ngang trong khung), không loại khung hình.
 * Mỗi nhóm hiển thị trong checklist (checks): face, eyes, distance, pose, steady, light.
 * Không có bước nhận ra kính đang đeo: MediaPipe không cung cấp, nên giao diện chỉ nhắc trước.
 *
 * Cơ sở các ngưỡng (khảo sát trên khuôn mặt giả lập, tools/pd-measurement/tests/sweep):
 *  – Roll và pitch không làm đổi khoảng cách ngang giữa hai tâm mống mắt cũng như đường kính
 *    ngang của mống mắt; chúng chỉ làm landmark kém tin cậy hơn, nên ngưỡng rộng hơn yaw.
 *  – Yaw làm sai số tối đa (1−cos yaw)/2 sau khi bù một nửa: dưới 0,5 mm ở yaw 10°.
 *  – Mống mắt càng ít pixel thì mỗi khung càng nhiễu (±1,9 mm ở 12 px, ±1,2 mm ở 18 px với
 *    nhiễu 0,4 px) nhưng trung bình nhiều khung vẫn chắc, nên 12 px là ngưỡng bắt buộc.
 */

export const LIMITS = {
  // ---- bắt buộc (vượt là loại khung hình)
  yawDeg: 10,
  pitchDeg: 15,
  rollDeg: 15,
  gaze: 0.12,            // độ lệch mống mắt trong hốc mắt (khoảng 20°)
  eyeOpen: 0.15,         // độ mở mí / bề rộng mắt; dưới mức này coi là đang chớp
  eyeAsymmetry: 0.55,    // mắt này mở chưa bằng nửa mắt kia: nheo / che một mắt
  irisMinPx: 12,
  irisMismatch: 0.15,    // chênh đường kính hai mống mắt: một mắt bị che hoặc nhận sai
  edgeMargin: 0.03,      // mắt cách mép vùng nhìn thấy dưới mức này (theo cạnh ngắn) là bị cắt
  sideLimit: 0.4,        // tâm hai mắt lệch tâm vùng nhìn thấy (theo bề rộng): sát cạnh, méo ống kính
  faceMax: 0.9,
  lumaMin: 40,
  contrastMin: 0.07,
  sharpMin: 0.1,         // mờ làm số đo bị đội lên vài mm
  speed: 3,              // đường kính mống mắt mỗi giây
  turnDegPerSec: 35,
  // ---- cảnh báo (giảm trọng số từ mức "mềm" đến mức "bắt buộc")
  soft: {
    yawDeg: 5, pitchDeg: 8, rollDeg: 6, gaze: 0.05, eyeOpen: 0.2,
    irisPx: 18, side: 0.22, margin: 0.08, luma: 80, sharp: 0.18, speed: 1.2, turnDegPerSec: 12
  },
  minScore: 0.3
};

export const MESSAGES = {
  'no-face': 'Đưa khuôn mặt vào khung hình.',
  'multi-face': 'Chỉ một người trong khung hình.',
  'off-centre': 'Dịch mặt về gần giữa khung hình hơn một chút.',
  'eye-cut': 'Mắt đang sát mép khung hình. Dịch mặt vào trong.',
  'side-edge': 'Mặt đang sát cạnh khung hình. Dịch vào giữa hơn.',
  closer: 'Lại gần camera thêm một chút để đo chính xác hơn.',
  'too-far': 'Di chuyển lại gần camera hơn.',
  'too-close': 'Di chuyển ra xa camera một chút.',
  yaw: 'Nhìn thẳng về phía camera, không quay sang bên.',
  pitch: 'Giữ mặt ngang tầm camera, không cúi hay ngẩng.',
  roll: 'Giữ đầu thẳng, không nghiêng.',
  'eyes-closed': 'Vui lòng mở mắt.',
  gaze: 'Nhìn thẳng vào camera.',
  moving: 'Giữ đầu ổn định.',
  dark: 'Cần thêm ánh sáng để nhìn rõ mắt.',
  blur: 'Hình mắt chưa rõ nét. Giữ yên, lau ống kính và đủ sáng.',
  'eyes-unclear': 'Chưa nhìn rõ cả hai mắt. Không che mắt, tránh lóa sáng.',
  'low-quality': 'Chất lượng hình chưa đạt. Giữ yên, đủ sáng, nhìn thẳng camera.',
  stalled: 'Đang chờ hình từ camera…'
};

/** Nhóm trong checklist cho từng mã lý do. */
export const CHECK_OF = {
  'no-face': 'face', 'multi-face': 'face',
  'eye-cut': 'eyes', 'eyes-closed': 'eyes', 'eyes-unclear': 'eyes',
  'too-far': 'distance', 'too-close': 'distance', closer: 'distance', 'off-centre': 'distance', 'side-edge': 'distance',
  yaw: 'pose', pitch: 'pose', roll: 'pose', gaze: 'pose',
  moving: 'steady',
  dark: 'light', blur: 'light', 'low-quality': 'light', stalled: 'face'
};

/** 1 khi v ≤ soft, 0 khi v ≥ hard, tuyến tính ở giữa. */
const ramp = (v, soft, hard) => (v <= soft ? 1 : v >= hard ? 0 : 1 - (v - soft) / (hard - soft));
/** 1 khi v ≥ soft, 0 khi v ≤ hard (đại lượng càng lớn càng tốt). */
const rampUp = (v, soft, hard) => (v >= soft ? 1 : v <= hard ? 0 : (v - hard) / (soft - hard));

/**
 * @param {object} input
 * @param {number} input.faces số khuôn mặt nhận được
 * @param {object|null} input.measure kết quả measureFrame
 * @param {{x,y,width,height}} [input.view] phần khung hình đang hiển thị, theo pixel video
 * @param {{luma,contrast,sharp}[]|null} [input.eyes] phân tích điểm ảnh của hai mắt
 * @param {{speed:number, turn:number}|null} [input.motion]
 * @returns {{reason:string|null, tip:string|null, score:number, checks:object}}
 *   reason: lý do bắt buộc (khung hình bị loại), null khi dùng được
 *   tip: gợi ý khi khung hình vẫn dùng được nhưng nên chỉnh
 *   score: 0..1, trọng số của khung hình trong phép đo
 */
export function assess({ faces, measure: m, view, eyes, motion }, limits = LIMITS) {
  const checks = { face: 'unknown', eyes: 'unknown', distance: 'unknown', pose: 'unknown', steady: 'unknown', light: 'unknown' };
  if (!faces || !m || faces > 1) {
    const reason = faces > 1 ? 'multi-face' : 'no-face';
    checks.face = 'bad';
    return { reason, tip: null, score: 0, checks };
  }
  Object.keys(checks).forEach(k => { checks[k] = 'ok'; });

  const s = limits.soft;
  const hard = [];   // [mã, nhóm] theo thứ tự ưu tiên
  const soft = [];
  let score = 1;
  const need = (code) => hard.push(code);
  const warn = (code) => soft.push(code);

  const area = view || { x: 0, y: 0, width: m.width, height: m.height };
  const shortSide = Math.min(area.width, area.height);
  const relX = (m.mid.x - area.x) / area.width;
  const side = Math.abs(relX - 0.5);

  // --- khung hình: mắt bị cắt, sát cạnh, quá gần, quá xa (kiểm tra trong toạ độ video, không phải toạ độ CSS)
  const box = m.eyesBox;
  const margin = box
    ? Math.min(box.x0 - area.x, area.x + area.width - box.x1, box.y0 - area.y, area.y + area.height - box.y1) / shortSide
    : 1;
  if (margin < limits.edgeMargin) need('eye-cut');
  else if (margin < s.margin) { warn('eye-cut'); score *= 0.4 + 0.6 * rampUp(margin, s.margin, limits.edgeMargin); }
  if (side > limits.sideLimit) need('side-edge');
  else if (side > s.side) { warn('off-centre'); score *= 0.5 + 0.5 * ramp(side, s.side, limits.sideLimit); }
  if (m.faceWidthPx / shortSide > limits.faceMax || m.faceWidthPx > area.width * 0.96) need('too-close');
  if (m.irisPx < limits.irisMinPx) need('too-far');
  else if (m.irisPx < s.irisPx) { warn('closer'); score *= 0.3 + 0.7 * rampUp(m.irisPx, s.irisPx, limits.irisMinPx); }

  // --- tư thế đầu và hướng nhìn
  const yaw = Math.abs(m.euler.yaw);
  const pitch = Math.abs(m.euler.pitch);
  const roll = Math.abs(m.euler.roll);
  if (yaw > limits.yawDeg) need('yaw'); else if (yaw > s.yawDeg) { warn('yaw'); score *= ramp(yaw, s.yawDeg, limits.yawDeg) * 0.7 + 0.3; }
  if (pitch > limits.pitchDeg) need('pitch'); else if (pitch > s.pitchDeg) { warn('pitch'); score *= ramp(pitch, s.pitchDeg, limits.pitchDeg) * 0.7 + 0.3; }
  if (roll > limits.rollDeg) need('roll'); else if (roll > s.rollDeg) { warn('roll'); score *= ramp(roll, s.rollDeg, limits.rollDeg) * 0.7 + 0.3; }
  const gaze = Math.abs(m.gaze);
  if (gaze > limits.gaze) need('gaze'); else if (gaze > s.gaze) { warn('gaze'); score *= ramp(gaze, s.gaze, limits.gaze) * 0.7 + 0.3; }

  // --- hai mắt: mở, cân đối, không bị che
  const open = Math.min(m.openRight, m.openLeft);
  const openMax = Math.max(m.openRight, m.openLeft);
  if (open < limits.eyeOpen) need('eyes-closed');
  else if (open / (openMax || 1) < limits.eyeAsymmetry) need('eyes-unclear');
  else if (open < s.eyeOpen) score *= 0.4 + 0.6 * rampUp(open, s.eyeOpen, limits.eyeOpen);
  if (Math.abs(m.irisRightPx - m.irisLeftPx) / m.irisPx > limits.irisMismatch) need('eyes-unclear');

  // --- ánh sáng và độ nét (cần điểm ảnh thật của vùng mắt)
  if (eyes) {
    const luma = Math.min(...eyes.map(e => e.luma));
    const contrast = Math.min(...eyes.map(e => e.contrast));
    const sharp = Math.min(...eyes.map(e => e.sharp));
    if (luma < limits.lumaMin) need('dark');
    else if (luma < s.luma) { warn('dark'); score *= 0.4 + 0.6 * rampUp(luma, s.luma, limits.lumaMin); }
    if (contrast < limits.contrastMin) need('eyes-unclear');
    if (sharp < limits.sharpMin) need('blur');
    else if (sharp < s.sharp) { warn('blur'); score *= 0.4 + 0.6 * rampUp(sharp, s.sharp, limits.sharpMin); }
  }

  // --- chuyển động
  if (motion) {
    const speed = motion.speed;
    const turn = motion.turn;
    if (speed > limits.speed || turn > limits.turnDegPerSec) need('moving');
    else if (speed > s.speed || turn > s.turnDegPerSec) {
      warn('moving');
      score *= 0.4 + 0.6 * Math.min(ramp(speed, s.speed, limits.speed), ramp(turn, s.turnDegPerSec, limits.turnDegPerSec));
    }
  }

  hard.forEach(code => { checks[CHECK_OF[code]] = 'bad'; });
  soft.forEach(code => { if (checks[CHECK_OF[code]] === 'ok') checks[CHECK_OF[code]] = 'warn'; });
  const reason = hard[0] || null;
  return { reason, tip: reason ? null : soft[0] || null, score: reason ? 0 : Math.max(0, Math.min(1, score)), checks };
}

/** Chỉ lý do bắt buộc; giữ cho nơi chỉ cần biết khung hình có dùng được hay không. */
export function judge(input, limits = LIMITS) {
  const result = assess(input, limits);
  if (result.reason) return result.reason;
  return result.score < limits.minScore ? 'low-quality' : null;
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
