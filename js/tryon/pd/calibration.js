/**
 * Tỷ lệ pixel/mm cho phép đo PD: theo mống mắt trung bình, hoặc theo thẻ chuẩn ID-1.
 * Hàm thuần, không đụng DOM, chạy được trong Node.
 */

/** Đường kính ngang trung bình của mống mắt người lớn. Từng người lệch quanh giá trị này (11,7 ± 0,5 mm). */
export const IRIS_DIAMETER_MM = 11.7;
export const IRIS_SPREAD_MM = 0.5;

/** Thẻ ID-1 (ISO/IEC 7810): thẻ thành viên, thẻ ATM... */
export const CARD_MM = { width: 85.6, height: 53.98 };

/**
 * Thẻ áp lên trán đứng gần camera hơn mống mắt chừng này, đo trên mô hình khuôn mặt
 * chuẩn của MediaPipe (trán z ≈ 52 mm, mống mắt z ≈ 36,5 mm). Người thật dao động vài mm.
 */
export const CARD_TO_IRIS_DEPTH_MM = 15;

/**
 * Tiêu cự giả định, tính theo cạnh dài khung hình (góc nhìn khoảng 64°). Chỉ dùng để
 * ước lượng khoảng cách tới thẻ khi bù độ sâu: sai 20% tiêu cự chỉ làm PD lệch cỡ 0,5 mm.
 */
export const ASSUMED_FOCAL_RATIO = 0.8;

export const CARD_LIMITS = {
  minWidthPx: 90,
  sideRatio: 0.06,      // hai cạnh đối chênh nhau nhiều nghĩa là thẻ nghiêng theo chiều sâu
  angleDeg: 7,
  aspect: 0.06,
  irisMismatch: 0.15    // lệch quá xa so với ước tính theo mống mắt: góc đánh dấu hoặc vị trí thẻ sai
};

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Sắp bốn điểm theo vòng quanh tâm, để người dùng kéo theo thứ tự nào cũng được. */
export function orderCorners(points) {
  const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length;
  return [...points].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
}

function isConvex(quad) {
  let sign = 0;
  for (let i = 0; i < 4; i += 1) {
    const a = quad[i];
    const b = quad[(i + 1) % 4];
    const c = quad[(i + 2) % 4];
    const turn = Math.sign((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x));
    if (!turn || (sign && turn !== sign)) return false;
    sign = turn;
  }
  return true;
}

function inside(point, quad, margin) {
  // quad lồi và xếp theo chiều tăng góc: điểm ở trong khi nằm cùng phía mọi cạnh
  return quad.every((a, i) => {
    const b = quad[(i + 1) % 4];
    const length = distance(a, b) || 1;
    return ((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x)) / length > -margin;
  });
}

const angleAt = (a, b, c) => {
  const u = { x: a.x - b.x, y: a.y - b.y };
  const w = { x: c.x - b.x, y: c.y - b.y };
  const cos = (u.x * w.x + u.y * w.y) / (Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y) || 1);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
};

/**
 * Kiểm tra bốn góc thẻ đã đánh dấu.
 * @param {{x:number,y:number}[]} corners toạ độ pixel của khung hình (chưa lật gương)
 * @param {{right:{x,y}, left:{x,y}, irisPx:number}} eyes
 * @returns {{ok:false, reason:string} | {ok:true, pxPerMm:number, widthPx:number, heightPx:number}}
 */
export function checkCard(corners, eyes) {
  if (!Array.isArray(corners) || corners.length !== 4 || corners.some(p => !Number.isFinite(p?.x) || !Number.isFinite(p?.y))) {
    return { ok: false, reason: 'corners' };
  }
  const quad = orderCorners(corners);
  if (!isConvex(quad)) return { ok: false, reason: 'shape' };

  const sides = quad.map((a, i) => distance(a, quad[(i + 1) % 4]));
  const pairA = (sides[0] + sides[2]) / 2;
  const pairB = (sides[1] + sides[3]) / 2;
  const widthPx = Math.max(pairA, pairB);
  const heightPx = Math.min(pairA, pairB);
  if (!(widthPx >= CARD_LIMITS.minWidthPx)) return { ok: false, reason: 'small' };

  const unequal = (a, b) => Math.abs(a - b) / ((a + b) / 2) > CARD_LIMITS.sideRatio;
  const skewed = quad.some((b, i) => Math.abs(angleAt(quad[(i + 3) % 4], b, quad[(i + 1) % 4]) - 90) > CARD_LIMITS.angleDeg);
  if (unequal(sides[0], sides[2]) || unequal(sides[1], sides[3]) || skewed) return { ok: false, reason: 'tilted' };

  const aspect = widthPx / heightPx / (CARD_MM.width / CARD_MM.height);
  if (Math.abs(aspect - 1) > CARD_LIMITS.aspect) return { ok: false, reason: 'aspect' };

  const margin = eyes.irisPx / 2;
  if (inside(eyes.right, quad, margin) || inside(eyes.left, quad, margin)) return { ok: false, reason: 'covers-eyes' };

  // "Phía trên mắt" tính theo trục đầu, nên đầu hơi nghiêng vẫn đúng
  const along = { x: eyes.left.x - eyes.right.x, y: eyes.left.y - eyes.right.y };
  const length = Math.hypot(along.x, along.y) || 1;
  const up = { x: along.y / length, y: -along.x / length };
  const centre = quad.reduce((s, p) => ({ x: s.x + p.x / 4, y: s.y + p.y / 4 }), { x: 0, y: 0 });
  const middle = { x: (eyes.right.x + eyes.left.x) / 2, y: (eyes.right.y + eyes.left.y) / 2 };
  if ((centre.x - middle.x) * up.x + (centre.y - middle.y) * up.y < eyes.irisPx) return { ok: false, reason: 'position' };

  // Nghiêng thẻ chỉ làm cạnh co lại, nên lấy cạnh ít bị co làm tỷ lệ
  const pxPerMm = Math.max(widthPx / CARD_MM.width, heightPx / CARD_MM.height);
  return { ok: true, pxPerMm, widthPx, heightPx };
}

/**
 * PD khi biết tỷ lệ của thẻ. Thẻ ở gần camera hơn mắt nên phải bù độ sâu:
 * PD = khoảng cách px / (px mỗi mm tại thẻ) × (1 + chênh sâu / khoảng cách tới thẻ).
 */
export function cardPd({ sepPx, pxPerMm, width, height }) {
  const focalPx = ASSUMED_FOCAL_RATIO * Math.max(width, height);
  const distanceMm = focalPx / pxPerMm;
  const depthFactor = 1 + CARD_TO_IRIS_DEPTH_MM / distanceMm;
  return { pdMm: (sepPx / pxPerMm) * depthFactor, distanceMm, depthFactor };
}

/**
 * Toàn bộ phép đo với thẻ: kiểm tra góc, quy đổi, rồi đối chiếu với ước tính theo mống mắt.
 * @param {{x,y}[]} corners
 * @param {{sepPx:number, irisPdMm:number, eyes:object, width:number, height:number}} capture
 * @returns {{ok:false, reason:string} | {ok:true, pdMm:number, distanceMm:number}}
 */
export function solveCard(corners, { sepPx, irisPdMm, eyes, width, height }) {
  const check = checkCard(corners, eyes);
  if (!check.ok) return check;
  const { pdMm, distanceMm } = cardPd({ sepPx, pxPerMm: check.pxPerMm, width, height });
  // Không đáng tin thì yêu cầu hiệu chuẩn lại, không đưa ra số
  if (Math.abs(pdMm / irisPdMm - 1) > CARD_LIMITS.irisMismatch || !(pdMm >= 40 && pdMm <= 85)) return { ok: false, reason: 'mismatch' };
  return { ok: true, pdMm, distanceMm };
}
