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

/** Trung vị có trọng số: giá trị mà tổng trọng số hai phía không vượt quá một nửa. */
export function weightedMedian(values, weights) {
  if (!values.length) return NaN;
  const pairs = values.map((v, i) => [v, Math.max(0, weights?.[i] ?? 1)]).sort((a, b) => a[0] - b[0]);
  const total = pairs.reduce((s, p) => s + p[1], 0);
  if (!(total > 0)) return median(values);
  let run = 0;
  for (const [v, w] of pairs) {
    run += w;
    if (run >= total / 2) return v;
  }
  return pairs[pairs.length - 1][0];
}

/** Trung bình cắt đuôi theo số lượng, có trọng số. */
export function weightedTrimmedMean(values, weights, fraction = 0.15) {
  if (!values.length) return NaN;
  const pairs = values.map((v, i) => [v, Math.max(0, weights?.[i] ?? 1)]).sort((a, b) => a[0] - b[0]);
  const cut = Math.floor(pairs.length * fraction);
  const kept = pairs.slice(cut, pairs.length - cut);
  const total = kept.reduce((s, p) => s + p[1], 0);
  if (!(total > 0)) return trimmedMean(values, fraction);
  return kept.reduce((s, p) => s + p[0] * p[1], 0) / total;
}

/**
 * Bộ lọc One Euro (Casiez 2012) cho một đại lượng: đứng yên thì mượt, di chuyển nhanh thì
 * bám sát gần như không trễ. Chỉ dùng để VẼ; số đo dùng dữ liệu thô đã lọc ở estimator.
 */
export class OneEuroFilter {
  constructor({ minCutoff = 1.2, beta = 0.02, dCutoff = 1 } = {}) {
    Object.assign(this, { minCutoff, beta, dCutoff });
    this.reset();
  }

  reset() {
    this.x = null;
    this.dx = 0;
    this.t = null;
  }

  static alpha(cutoff, dt) {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  /** @param {number} value @param {number} time mili giây */
  filter(value, time) {
    if (this.x === null || this.t === null || time <= this.t) {
      this.x = value;
      this.t = time;
      this.dx = 0;
      return value;
    }
    const dt = (time - this.t) / 1000;
    const rate = (value - this.x) / dt;
    this.dx += OneEuroFilter.alpha(this.dCutoff, dt) * (rate - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += OneEuroFilter.alpha(cutoff, dt) * (value - this.x);
    this.t = time;
    return this.x;
  }
}

/** Nhiều điểm 2D, mỗi toạ độ một bộ lọc One Euro; nhảy xa quá thì đặt lại (đổi người, mất rồi thấy lại). */
export class PointFilter {
  constructor(count, options, jump = 60) {
    this.jump = jump;
    this.options = options;
    this.filters = Array.from({ length: count }, () => [new OneEuroFilter(options), new OneEuroFilter(options)]);
    this.last = null;
  }

  reset() {
    this.filters.forEach(pair => pair.forEach(f => f.reset()));
    this.last = null;
  }

  update(points, time) {
    if (this.last && points.some((p, i) => Math.hypot(p.x - this.last[i].x, p.y - this.last[i].y) > this.jump)) this.reset();
    const out = points.map((p, i) => ({ x: this.filters[i][0].filter(p.x, time), y: this.filters[i][1].filter(p.y, time) }));
    this.last = out;
    return out;
  }
}
