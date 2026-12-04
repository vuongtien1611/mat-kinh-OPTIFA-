/**
 * Pure maths for the virtual try-on: no DOM, no libraries, testable in Node.
 *
 * Coordinate system (same as MediaPipe face geometry and Three.js):
 * camera at the origin looking along -Z, +X image right (unmirrored), +Y up,
 * vertical field of view 63 degrees. Lengths are millimetres of the MediaPipe
 * canonical face model ("canonical mm"). Head axes: +X wearer's left,
 * +Y up, +Z out of the face.
 */

export const CAMERA_FOV_DEG = 63;
export const IRIS_DIAMETER_MM = 11.7;
export const INTERPUPILLARY_MM = 63;

/**
 * Rigid landmarks used to pin the glasses, with their positions on the MediaPipe
 * canonical face model (canonical_face_model.obj, Apache-2.0), converted to mm.
 * Irises are deliberately not used for position: they move with the gaze.
 */
export const RIG = [
  { index: 168, weight: 2.0, point: [0, 32.71, 52.36] },   // nose bridge, between the eyes
  { index: 6, weight: 1.5, point: [0, 24.73, 57.89] },     // nose bridge, eye height
  { index: 33, weight: 1.0, point: [-44.46, 26.64, 31.73] },  // outer eye corners
  { index: 263, weight: 1.0, point: [44.46, 26.64, 31.73] },
  { index: 133, weight: 1.0, point: [-18.56, 25.85, 37.58] }, // inner eye corners
  { index: 362, weight: 1.0, point: [18.56, 25.85, 37.58] }
];

/** Point between the lens centres on the front plane of a worn frame: pupil height, about 14 mm in front of the cornea. */
export const ANCHOR = [0, 26.3, 54];

const IRISES = [
  { center: 468, h: [469, 471], point: [-31.7, 26.3, 36.5], lids: [159, 145], corners: [33, 133] },
  { center: 473, h: [474, 476], point: [31.7, 26.3, 36.5], lids: [386, 374], corners: [362, 263] }
];

const DEG = 180 / Math.PI;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/* ------------------------------------------------------------------ camera */

export function focalLengthPx(height, fovDeg = CAMERA_FOV_DEG) {
  return (height / 2) / Math.tan(fovDeg / 2 / DEG);
}

/** Camera-space point -> pixel (origin top-left). */
export function project(p, width, height) {
  const f = focalLengthPx(height);
  const depth = -p[2];
  return { x: width / 2 + (p[0] * f) / depth, y: height / 2 - (p[1] * f) / depth };
}

/** Pixel + positive depth -> camera-space point. */
export function unproject(x, y, depth, width, height) {
  const f = focalLengthPx(height);
  return [((x - width / 2) * depth) / f, (-(y - height / 2) * depth) / f, -depth];
}

/* ------------------------------------------------------------------ rotation */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l > 1e-9 ? mul(a, 1 / l) : null;
};

/** Rotate vector by basis given as three column vectors. */
export function rotate(basis, v) {
  const [x, y, z] = basis;
  return [
    x[0] * v[0] + y[0] * v[1] + z[0] * v[2],
    x[1] * v[0] + y[1] * v[1] + z[1] * v[2],
    x[2] * v[0] + y[2] * v[1] + z[2] * v[2]
  ];
}

/**
 * Splits a MediaPipe facial transformation matrix (4x4, column-major, centimetres)
 * into an orthonormal head basis and a translation in mm. Returns null when degenerate.
 */
export function decomposeFaceMatrix(data) {
  if (!data || data.length < 16 || !Array.from(data).every(Number.isFinite)) return null;
  // Column-major keeps the translation at 12..14; accept a row-major layout too.
  const rowMajor = Math.abs(data[12]) + Math.abs(data[13]) + Math.abs(data[14]) < 1e-9;
  const at = (r, c) => (rowMajor ? data[r * 4 + c] : data[c * 4 + r]);
  const column = c => [at(0, c), at(1, c), at(2, c)];
  const x = norm(column(0));
  if (!x) return null;
  const c1 = column(1);
  const y = norm(sub(c1, mul(x, dot(c1, x))));
  if (!y) return null;
  return { basis: [x, y, cross(x, y)], translation: mul(column(3), 10) };
}

export function quaternionFromBasis(basis) {
  const [[m00, m10, m20], [m01, m11, m21], [m02, m12, m22]] = basis;
  const trace = m00 + m11 + m22;
  let q;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    q = [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s];
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    q = [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s];
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    q = [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s];
  } else {
    const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
    q = [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s];
  }
  return normalizeQuaternion(q);
}

export function basisFromQuaternion([x, y, z, w]) {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
    [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
    [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]
  ];
}

export function normalizeQuaternion(q) {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}

export function quaternionAngle(a, b) {
  const d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
  return 2 * Math.acos(Math.min(1, d));
}

export function slerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const sign = d < 0 ? -1 : 1;
  d *= sign;
  let wa = 1 - t;
  let wb = t;
  if (d < 0.9995) {
    const angle = Math.acos(d);
    const s = Math.sin(angle);
    wa = Math.sin((1 - t) * angle) / s;
    wb = Math.sin(t * angle) / s;
  }
  return normalizeQuaternion([0, 1, 2, 3].map(i => a[i] * wa + b[i] * sign * wb));
}

/**
 * Angles in degrees. yaw > 0: face turned towards image right (unmirrored);
 * pitch > 0: looking up; roll > 0: counter-clockwise in the unmirrored image.
 */
export function eulerFromBasis([x, y, z]) {
  return { // order: roll (Z) * yaw (Y) * pitch (X)
    yaw: Math.asin(clamp(-x[2], -1, 1)) * DEG,
    pitch: -Math.atan2(y[2], z[2]) * DEG,
    roll: Math.atan2(x[1], x[0]) * DEG
  };
}

/* ------------------------------------------------------------------ single-frame pose */

const pixelDistance = (a, b, width, height) => Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);

const eyesOpen = (landmarks, width, height) => IRISES.every(eye => {
  const wide = pixelDistance(landmarks[eye.corners[0]], landmarks[eye.corners[1]], width, height);
  return wide > 0 && pixelDistance(landmarks[eye.lids[0]], landmarks[eye.lids[1]], width, height) / wide >= 0.17;
});

/**
 * How far above (+) or below (-) the canonical position this person's pupils sit
 * relative to the nose bridge and eye corners, in canonical mm along the head's
 * up axis. Taken as a slow median, so a change of gaze does not move the glasses.
 */
function eyeHeightSample(landmarks, basis, origin, euler, width, height) {
  if (landmarks.length < 478 || Math.abs(euler.yaw) > 35 || Math.abs(euler.pitch) > 22) return null;
  if (!eyesOpen(landmarks, width, height)) return null;
  const middle = [0, IRISES[0].point[1], IRISES[0].point[2]];
  const at = point => project(add(rotate(basis, point), origin), width, height);
  const model = at(middle);
  const up = at(add(middle, [0, 1, 0]));
  const step = { x: up.x - model.x, y: up.y - model.y };
  const length = step.x * step.x + step.y * step.y;
  if (!(length > 1e-6)) return null;
  const seen = {
    x: ((landmarks[468].x + landmarks[473].x) / 2) * width,
    y: ((landmarks[468].y + landmarks[473].y) / 2) * height
  };
  const offset = ((seen.x - model.x) * step.x + (seen.y - model.y) * step.y) / length;
  return Math.abs(offset) < 12 ? offset : null;
}

/**
 * Estimates "canonical mm per real mm" from two nearly constant adult measures:
 * iris diameter (about 11.7 mm) and distance between the pupils (about 63 mm).
 * Each alone is rough for one person, so they are averaged. Returns null when
 * the view is not trustworthy.
 */
function faceSizeSample(landmarks, basis, translation, euler, width, height) {
  if (landmarks.length < 478) return null;
  if (Math.abs(euler.yaw) > 22 || Math.abs(euler.pitch) > 25) return null;
  const foreshorten = Math.hypot(basis[0][0], basis[0][1]);
  const f = focalLengthPx(height);
  if (!eyesOpen(landmarks, width, height)) return null; // blinking or squinting
  const values = [];
  for (const iris of IRISES) {
    const diameter = pixelDistance(landmarks[iris.h[0]], landmarks[iris.h[1]], width, height) / foreshorten;
    const depth = -add(rotate(basis, iris.point), translation)[2];
    values.push((diameter * depth) / f / IRIS_DIAMETER_MM);
  }
  if (Math.abs(values[0] - values[1]) > 0.18) return null;
  const iris = (values[0] + values[1]) / 2;
  const pupilDepth = -add(rotate(basis, [0, IRISES[0].point[1], IRISES[0].point[2]]), translation)[2];
  const apart = pixelDistance(landmarks[IRISES[0].center], landmarks[IRISES[1].center], width, height) / foreshorten;
  const pupils = (apart * pupilDepth) / f / INTERPUPILLARY_MM;
  const mean = (iris + pupils) / 2;
  return mean > 0.7 && mean < 1.4 ? mean : null;
}

/**
 * Head pose for one detected face.
 * Rotation and depth come from the facial transformation matrix; the lateral and
 * vertical position is re-fitted to the observed landmarks around the eyes and
 * nose bridge, so the glasses stay on this particular face.
 */
export function estimatePose({ landmarks, matrix }, width, height) {
  if (!landmarks || landmarks.length < 468 || !(width > 0) || !(height > 0)) return null;
  const head = decomposeFaceMatrix(matrix);
  if (!head) return null;
  const { basis, translation } = head;
  if (!(translation[2] < -50)) return null; // behind or on top of the camera

  let sumX = 0;
  let sumY = 0;
  let total = 0;
  const observed = [];
  for (const { index, weight, point } of RIG) {
    const lm = landmarks[index];
    if (!lm || !Number.isFinite(lm.x) || !Number.isFinite(lm.y)) return null;
    const turned = rotate(basis, point);
    const depth = -(turned[2] + translation[2]);
    if (!(depth > 50)) return null;
    const seen = unproject(lm.x * width, lm.y * height, depth, width, height);
    sumX += (seen[0] - turned[0]) * weight;
    sumY += (seen[1] - turned[1]) * weight;
    total += weight;
    observed.push({ turned, x: lm.x * width, y: lm.y * height });
  }
  const origin = [sumX / total, sumY / total, translation[2]];

  const residualPx = Math.sqrt(observed.reduce((s, o) => {
    const p = project(add(o.turned, origin), width, height);
    return s + (p.x - o.x) ** 2 + (p.y - o.y) ** 2;
  }, 0) / observed.length);

  const position = add(rotate(basis, ANCHOR), origin);
  const euler = eulerFromBasis(basis);
  const right = landmarks[468];
  const left = landmarks[473];
  return {
    quaternion: quaternionFromBasis(basis),
    position,
    anchorPx: project(position, width, height),
    depth: -position[2],
    euler,
    residualPx,
    sizeSample: faceSizeSample(landmarks, basis, translation, euler, width, height),
    eyeHeightSample: eyeHeightSample(landmarks, basis, origin, euler, width, height),
    irisPx: right && left
      ? { right: { x: right.x * width, y: right.y * height }, left: { x: left.x * width, y: left.y * height } }
      : null,
    faceWidthPx: pixelDistance(landmarks[234], landmarks[454], width, height)
  };
}

/* ------------------------------------------------------------------ smoothing */

const smoothingAlpha = (cutoffHz, dt) => 1 / (1 + 1 / (2 * Math.PI * cutoffHz * dt));

/** One-Euro filter (Casiez et al.): heavy smoothing when still, little lag when moving. */
export class OneEuroFilter {
  constructor({ minCutoff = 1, beta = 0, derivativeCutoff = 1 } = {}) {
    this.options = { minCutoff, beta, derivativeCutoff };
    this.reset();
  }

  reset() {
    this.value = null;
    this.raw = null;
    this.speed = 0;
  }

  filter(x, dt) {
    if (this.value === null || !(dt > 0)) {
      this.value = this.raw = x;
      this.speed = 0;
      return x;
    }
    const { minCutoff, beta, derivativeCutoff } = this.options;
    this.speed += smoothingAlpha(derivativeCutoff, dt) * ((x - this.raw) / dt - this.speed);
    this.raw = x;
    this.value += smoothingAlpha(minCutoff + beta * Math.abs(this.speed), dt) * (x - this.value);
    return this.value;
  }
}

export class QuaternionFilter {
  constructor({ minCutoff = 1.2, beta = 2, derivativeCutoff = 1 } = {}) {
    this.options = { minCutoff, beta, derivativeCutoff };
    this.reset();
  }

  reset() {
    this.value = null;
    this.raw = null;
    this.speed = 0;
  }

  filter(q, dt) {
    if (this.value === null || !(dt > 0)) {
      this.value = this.raw = q;
      this.speed = 0;
      return q;
    }
    const { minCutoff, beta, derivativeCutoff } = this.options;
    this.speed += smoothingAlpha(derivativeCutoff, dt) * (quaternionAngle(this.raw, q) / dt - this.speed);
    this.raw = q;
    this.value = slerp(this.value, q, smoothingAlpha(minCutoff + beta * this.speed, dt));
    return this.value;
  }
}

/**
 * A property of the face (its size, the height of its pupils): taken as a running
 * median, damped towards the neutral value, clamped, and moved slowly.
 */
export class FaceTrait {
  constructor({ neutral, gain, min, max, window = 90, tau = 0.8 }) {
    this.options = { neutral, gain, min, max, window, tau };
    this.reset();
  }

  reset() {
    this.samples = [];
    this.value = this.options.neutral;
    this.started = false;
  }

  update(sample, dt = 0) {
    const { neutral, window, gain, min, max, tau } = this.options;
    if (Number.isFinite(sample)) {
      this.samples.push(sample);
      if (this.samples.length > window) this.samples.shift();
    }
    if (!this.samples.length) return this.value;
    const sorted = [...this.samples].sort((a, b) => a - b);
    const middle = sorted.length >> 1;
    const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    const target = clamp(neutral + gain * (median - neutral), min, max);
    if (!this.started) {
      this.value = target;
      this.started = true;
    } else {
      this.value += (target - this.value) * (1 - Math.exp(-Math.max(dt, 0) / tau));
    }
    return this.value;
  }
}

/** "Canonical mm per real mm" of this face. */
export const sizeTrait = () => new FaceTrait({ neutral: 1, gain: 0.7, min: 0.88, max: 1.14 });
/** Vertical shift of the anchor towards this face's pupils, canonical mm. Frames sit slightly below the pupils, hence the gain. */
export const eyeHeightTrait = () => new FaceTrait({ neutral: 0, gain: 0.75, min: -5, max: 6, tau: 1.2 });

/** Smooths screen position, log-depth and rotation separately, and the size factor. */
export class PoseSmoother {
  constructor() {
    const screen = { minCutoff: 1.3, beta: 0.025 }; // units: pixels of a 480-pixel-high frame
    this.x = new OneEuroFilter(screen);
    this.y = new OneEuroFilter(screen);
    this.depth = new OneEuroFilter({ minCutoff: 0.8, beta: 4 }); // units: ln(mm)
    this.rotation = new QuaternionFilter({ minCutoff: 1.2, beta: 2.5 });
    this.size = sizeTrait();
    this.eyeHeight = eyeHeightTrait();
    this.time = null;
  }

  reset() {
    [this.x, this.y, this.depth, this.rotation, this.size, this.eyeHeight].forEach(f => f.reset());
    this.time = null;
  }

  update(pose, time, width, height) {
    let dt = this.time === null ? 0 : time - this.time;
    if (dt > 0.5 || dt < 0) {
      this.reset();
      dt = 0;
    }
    this.time = time;
    const unit = 480 / height;
    const x = this.x.filter(pose.anchorPx.x * unit, dt) / unit;
    const y = this.y.filter(pose.anchorPx.y * unit, dt) / unit;
    const depth = Math.exp(this.depth.filter(Math.log(pose.depth), dt));
    const quaternion = this.rotation.filter(pose.quaternion, dt);
    const lift = this.eyeHeight.update(pose.eyeHeightSample, dt);
    const position = add(unproject(x, y, depth, width, height), mul(basisFromQuaternion(quaternion)[1], lift));
    return {
      position,
      quaternion,
      anchorPx: project(position, width, height),
      depth: -position[2],
      sizeFactor: this.size.update(pose.sizeSample, dt),
      eyeHeight: lift,
      euler: pose.euler
    };
  }
}

/* ------------------------------------------------------------------ multiple faces and presence */

export function faceBounds(landmarks, width, height) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of landmarks) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  const w = (x1 - x0) * width;
  const h = (y1 - y0) * height;
  return { cx: ((x0 + x1) / 2) * width, cy: ((y0 + y1) / 2) * height, size: Math.max(w, h), area: w * h };
}

/** Keeps following the same person; changes only if another face is clearly larger or the old one is gone. */
export class FaceSelector {
  constructor({ switchRatio = 1.35 } = {}) {
    this.switchRatio = switchRatio;
    this.reset();
  }

  reset() {
    this.previous = null;
  }

  select(faces, width, height) {
    if (!faces.length) return { index: -1, switched: false };
    const bounds = faces.map(f => faceBounds(f.landmarks, width, height));
    const largest = bounds.reduce((best, b, i) => (b.area > bounds[best].area ? i : best), 0);
    let index = largest;
    let switched = false;
    const prev = this.previous;
    if (prev) {
      const distance = b => Math.hypot(b.cx - prev.cx, b.cy - prev.cy);
      const nearest = bounds.reduce((best, b, i) => (distance(b) < distance(bounds[best]) ? i : best), 0);
      const same = distance(bounds[nearest]) < prev.size * 0.6;
      if (same && bounds[largest].area <= bounds[nearest].area * this.switchRatio) index = nearest;
      else switched = true;
    }
    this.previous = bounds[index];
    return { index, switched };
  }
}

/**
 * Turns per-frame detections into a smoothed pose and a debounced presence state
 * ('tracking' | 'no-face' | 'multi-face' | null while undecided).
 */
export class TrackingPipeline {
  constructor({ holdMs = 220, lostMs = 500, multiMs = 600, acquireFrames = 2 } = {}) {
    this.options = { holdMs, lostMs, multiMs, acquireFrames };
    this.selector = new FaceSelector();
    this.smoother = new PoseSmoother();
    this.reset();
  }

  reset() {
    this.selector.reset();
    this.smoother.reset();
    this.state = null;
    this.pose = null;
    this.raw = null;
    this.lastSeen = null;
    this.startedAt = null;
    this.hits = 0;
    this.multiSince = null;
    this.singleSince = null;
  }

  update(faces, timeMs, width, height) {
    const { holdMs, lostMs, multiMs, acquireFrames } = this.options;
    if (this.startedAt === null) this.startedAt = timeMs;
    const choice = this.selector.select(faces, width, height);
    const raw = choice.index >= 0 ? estimatePose(faces[choice.index], width, height) : null;

    if (raw) {
      if (choice.switched) this.smoother.reset();
      this.pose = this.smoother.update(raw, timeMs / 1000, width, height);
      this.raw = raw;
      this.lastSeen = timeMs;
      this.hits += 1;
    } else {
      this.hits = 0;
      // A single dropped detection keeps the last pose; a real loss clears all history.
      if (this.lastSeen === null || timeMs - this.lastSeen > holdMs) {
        this.pose = null;
        this.raw = null;
        this.smoother.reset();
        this.selector.reset();
      }
    }

    if (faces.length > 1) {
      this.singleSince = null;
      if (this.multiSince === null) this.multiSince = timeMs;
    } else {
      this.multiSince = null;
      if (this.singleSince === null) this.singleSince = timeMs;
    }

    if (raw) {
      if (this.multiSince !== null && timeMs - this.multiSince >= multiMs) this.state = 'multi-face';
      else if (this.hits >= acquireFrames) {
        if (this.state !== 'multi-face' || (this.singleSince !== null && timeMs - this.singleSince >= multiMs)) this.state = 'tracking';
      }
    } else if (timeMs - (this.lastSeen ?? this.startedAt) >= lostMs) {
      this.state = 'no-face';
    }
    return { pose: this.pose, state: this.state, faces: faces.length };
  }
}
