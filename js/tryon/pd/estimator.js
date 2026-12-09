/**
 * Số đo của một khung hình và tổng hợp nhiều khung hình thành PD. Hàm thuần.
 *
 * Landmark (MediaPipe Face Landmarker, 478 điểm; đã đối chiếu trên ảnh thử):
 *   468 tâm mống mắt phải của người đeo (nằm bên trái ảnh chưa lật), vòng 469–472;
 *   473 tâm mống mắt trái, vòng 474–477. 469/471 và 474/476 là hai đầu đường kính NGANG.
 * Tâm mống mắt được dùng làm ước lượng tâm đồng tử khi nhìn thẳng.
 *
 * Không dùng khoảng cách đồng tử trung bình (INTERPUPILLARY_MM của pose.js) và không dùng
 * toạ độ z của landmark.
 */

import { decomposeFaceMatrix, eulerFromBasis } from '../pose.js';
import { IRIS_DIAMETER_MM } from './calibration.js';
import { median, rejectOutliers, robustSpread, trimmedMean } from './smoothing.js';

export const EYES = {
  right: { centre: 468, ring: [469, 470, 471, 472], corners: [33, 133], lids: [159, 145] },
  left: { centre: 473, ring: [474, 475, 476, 477], corners: [362, 263], lids: [386, 374] }
};

export const AGGREGATE_LIMITS = {
  minKeptRatio: 0.8,
  maxSpreadMm: 2.0,     // dao động giữa các khung hình
  maxDriftMm: 1.2,      // nửa đầu và nửa sau lần đo phải khớp nhau
  minPdMm: 40,
  maxPdMm: 85
};

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * @param {{landmarks: Array<{x:number,y:number}>, matrix: ArrayLike<number>}} face
 * @param {number} width chiều rộng thật của khung video (pixel)
 * @param {number} height
 * @returns số đo của khung hình, hoặc null khi thiếu dữ liệu
 */
export function measureFrame(face, width, height) {
  const landmarks = face?.landmarks;
  if (!landmarks || landmarks.length < 478 || !(width > 0) || !(height > 0)) return null;
  const head = decomposeFaceMatrix(face.matrix);
  if (!head) return null;

  // Toạ độ chuẩn hoá phải nhân đúng chiều của nó trước khi đo khoảng cách
  const at = index => {
    const p = landmarks[index];
    return { x: p.x * width, y: p.y * height };
  };
  const needed = [234, 454, ...Object.values(EYES).flatMap(e => [e.centre, ...e.ring, ...e.corners, ...e.lids])];
  if (needed.some(i => !Number.isFinite(landmarks[i]?.x) || !Number.isFinite(landmarks[i]?.y))) return null;

  const eye = spec => {
    const centre = at(spec.centre);
    const [outerA, outerB] = spec.corners.map(at);
    const span = { x: outerB.x - outerA.x, y: outerB.y - outerA.y };
    const eyeWidth = Math.hypot(span.x, span.y);
    return {
      centre,
      diameter: distance(at(spec.ring[0]), at(spec.ring[2])),
      // vị trí mống mắt trong hốc mắt, 0 là chính giữa hai khoé
      offset: ((centre.x - outerA.x) * span.x + (centre.y - outerA.y) * span.y) / (eyeWidth * eyeWidth || 1) - 0.5,
      open: distance(at(spec.lids[0]), at(spec.lids[1])) / (eyeWidth || 1)
    };
  };
  const right = eye(EYES.right);
  const left = eye(EYES.left);
  const irisPx = (right.diameter + left.diameter) / 2;
  const sepPx = distance(right.centre, left.centre);
  if (!(irisPx > 0) || !(sepPx > 0)) return null;

  // Đầu hơi quay làm đoạn nối hai mắt co lại theo trục ngang của đầu; mống mắt đang nhìn
  // vào camera thì không co, nên chỉ bù cho khoảng cách hai mắt.
  const foreshorten = Math.max(0.5, Math.hypot(head.basis[0][0], head.basis[0][1]));
  const sepCorrectedPx = sepPx / foreshorten;

  const edge = [at(234), at(454)];
  return {
    right: right.centre,
    left: left.centre,
    irisRightPx: right.diameter,
    irisLeftPx: left.diameter,
    irisPx,
    sepPx,
    sepCorrectedPx,
    pdMm: (sepCorrectedPx / irisPx) * IRIS_DIAMETER_MM,
    euler: eulerFromBasis(head.basis),
    gaze: (right.offset + left.offset) / 2,
    openRight: right.open,
    openLeft: left.open,
    mid: { x: (right.centre.x + left.centre.x) / 2, y: (right.centre.y + left.centre.y) / 2 },
    faceLeft: Math.min(edge[0].x, edge[1].x),
    faceRight: Math.max(edge[0].x, edge[1].x),
    faceWidthPx: distance(edge[0], edge[1]),
    width,
    height
  };
}

/**
 * Gộp các khung hình hợp lệ: loại ngoại lai, trung bình cắt đuôi, kiểm tra độ ổn định.
 * @param {number[]} values PD (mm) của từng khung hình, theo thứ tự thời gian
 */
export function aggregate(values, limits = AGGREGATE_LIMITS) {
  const clean = values.filter(Number.isFinite);
  if (clean.length < 2) return { ok: false, reason: 'not-enough', total: clean.length };
  const kept = rejectOutliers(clean);
  const spread = robustSpread(kept);
  const half = Math.floor(clean.length / 2);
  const drift = Math.abs(median(clean.slice(0, half)) - median(clean.slice(-half)));
  const info = { total: clean.length, kept: kept.length, spread, drift };
  if (kept.length < clean.length * limits.minKeptRatio || spread > limits.maxSpreadMm || drift > limits.maxDriftMm) {
    return { ok: false, reason: 'unstable', ...info };
  }
  const pdMm = trimmedMean(kept);
  // Ngoài khoảng người thật thì coi là đo hỏng, không ép về giới hạn
  if (!(pdMm >= limits.minPdMm && pdMm <= limits.maxPdMm)) return { ok: false, reason: 'implausible', ...info };
  return { ok: true, pdMm, stability: spread <= limits.maxSpreadMm / 2 && drift <= limits.maxDriftMm / 2 ? 'high' : 'medium', ...info };
}
