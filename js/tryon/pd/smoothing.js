/** Lọc nhiều khung hình: trung vị, loại ngoại lai theo MAD, trung bình cắt đuôi. Hàm thuần. */

export function median(values) {
  if (!values.length) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Độ lệch chuẩn "bền" (1,4826 × MAD): vài khung hình sai không làm nó phình ra. */
export function robustSpread(values) {
  const centre = median(values);
  return 1.4826 * median(values.map(v => Math.abs(v - centre)));
}

/** Giữ các giá trị cách trung vị không quá k lần độ lệch bền (ít nhất là floor). */
export function rejectOutliers(values, { k = 3, floor = 1 } = {}) {
  const centre = median(values);
  const limit = Math.max(floor, k * robustSpread(values));
  return values.filter(v => Math.abs(v - centre) <= limit);
}

export function trimmedMean(values, fraction = 0.15) {
  if (!values.length) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const cut = Math.floor(sorted.length * fraction);
  const kept = sorted.slice(cut, sorted.length - cut);
  return kept.reduce((s, v) => s + v, 0) / kept.length;
}

/** Làm mượt riêng cho hình vẽ trên khung hình; không dùng cho số đo. */
export class PointSmoother {
  constructor(alpha = 0.55) {
    this.alpha = alpha;
    this.points = null;
  }

  reset() {
    this.points = null;
  }

  update(points, jump) {
    const far = !this.points || points.some((p, i) => Math.hypot(p.x - this.points[i].x, p.y - this.points[i].y) > jump);
    this.points = far
      ? points.map(p => ({ ...p }))
      : points.map((p, i) => ({
        x: this.points[i].x + (p.x - this.points[i].x) * this.alpha,
        y: this.points[i].y + (p.y - this.points[i].y) * this.alpha
      }));
    return this.points;
  }
}
