/** One shared MediaPipe Face Landmarker, loaded only when the user first opens the try-on. */

import { TryOnError } from './camera.js';

const VISION_VERSION = '0.10.14';
export const URLS = {
  vision: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VISION_VERSION}/vision_bundle.mjs`,
  wasm: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VISION_VERSION}/wasm`,
  model: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
};

export async function download(url, { timeoutMs = 60000, code = 'network' } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.arrayBuffer();
  } catch (error) {
    throw new TryOnError(code, `Không tải được ${url}: ${error.message}`, error);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * import() with a fetch first: browsers may remember a failed dynamic import for
 * the whole page life, which would make "retry" useless after a network drop.
 */
export async function loadModule(url) {
  await download(url);
  try {
    return await import(url);
  } catch (error) {
    throw new TryOnError('network', `Không nạp được thư viện ${url}`, error);
  }
}

/** True when WebGL is emulated on the processor; the "GPU" delegate is then far slower than the CPU one. */
function hasSoftwareGl() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return false;
  const details = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(details ? details.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|software|basic render/i.test(name);
}

/** MediaPipe prints plain "INFO: ..." lines through console.error; log those as debug so real errors stay visible. */
async function quietInfo(task) {
  const original = console.error;
  console.error = (...args) => {
    if (typeof args[0] === 'string' && args[0].startsWith('INFO:')) console.debug(...args);
    else original.apply(console, args);
  };
  try {
    return await task();
  } finally {
    console.error = original;
  }
}

class FaceTracker {
  constructor(vision, fileset, model) {
    this.vision = vision;
    this.fileset = fileset;
    this.model = model;
    this.landmarker = null;
    this.delegate = null;
    this.mode = 'VIDEO';
    this.lastTimestamp = 0;
    this.queue = Promise.resolve();
  }

  /** All landmarker operations run one after another (mode switches are asynchronous). */
  run(task) {
    const result = this.queue.then(task);
    this.queue = result.catch(() => {});
    return result;
  }

  async create(delegate) {
    this.landmarker = await quietInfo(() => this.vision.FaceLandmarker.createFromOptions(this.fileset, {
      baseOptions: { modelAssetBuffer: new Uint8Array(this.model.slice(0)), delegate },
      runningMode: this.mode,
      numFaces: 2,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: true,
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5
    }));
    this.delegate = delegate;
    this.warmedUp = false;
  }

  async init() {
    let failure;
    for (const delegate of hasSoftwareGl() ? ['CPU', 'GPU'] : ['GPU', 'CPU']) {
      try {
        await this.create(delegate);
        return;
      } catch (error) {
        failure = error;
        console.warn(`[try-on] FaceLandmarker ${delegate} không khởi tạo được`, error);
      }
    }
    throw new TryOnError('unsupported', 'Trình duyệt này không chạy được bộ nhận diện khuôn mặt.', failure);
  }

  fallbackToCpu() {
    return this.run(async () => {
      if (this.delegate === 'CPU' && this.landmarker) return;
      this.close();
      await this.create('CPU');
    });
  }

  /**
   * @param {HTMLVideoElement|HTMLImageElement|HTMLCanvasElement} source
   * @param {'VIDEO'|'IMAGE'} mode
   * @returns {Promise<Array<{landmarks: Array, matrix: ArrayLike<number>}>>}
   */
  detect(source, mode) {
    return this.run(async () => {
      if (!this.landmarker) throw new TryOnError('unknown', 'Bộ nhận diện đã đóng.');
      if (this.mode !== mode) {
        await this.landmarker.setOptions({ runningMode: mode });
        this.mode = mode;
      }
      const infer = () => {
        if (mode !== 'VIDEO') return this.landmarker.detect(source);
        // Timestamps must keep increasing for the whole life of the shared instance.
        this.lastTimestamp = Math.max(performance.now(), this.lastTimestamp + 1);
        return this.landmarker.detectForVideo(source, this.lastTimestamp);
      };
      // The delegate announces itself on the first inference only.
      const result = this.warmedUp ? infer() : await quietInfo(infer);
      this.warmedUp = true;
      return (result.faceLandmarks || []).map((landmarks, i) => ({
        landmarks,
        matrix: result.facialTransformationMatrixes?.[i]?.data
      }));
    });
  }

  close() {
    try { this.landmarker?.close(); } catch (_) { /* already broken */ }
    this.landmarker = null;
  }
}

let shared = null;
let ready = false;
let stage = 'library';
const listeners = new Set();
const report = next => { stage = next; listeners.forEach(fn => fn(next)); };

async function build() {
  if (typeof WebAssembly !== 'object') throw new TryOnError('unsupported', 'Trình duyệt không hỗ trợ WebAssembly.');
  report('library');
  const vision = await loadModule(URLS.vision);
  const fileset = await vision.FilesetResolver.forVisionTasks(URLS.wasm);
  await Promise.all([download(fileset.wasmLoaderPath), download(fileset.wasmBinaryPath)]);
  report('model');
  const model = await download(URLS.model, { timeoutMs: 120000 });
  const tracker = new FaceTracker(vision, fileset, model);
  await tracker.init();
  ready = true;
  return tracker;
}

/**
 * Returns the shared tracker, creating it on first use. A failed load is
 * forgotten, so calling again retries.
 * @param {(stage: 'library'|'model') => void} [onStage] called only while still loading
 */
export async function getFaceTracker(onStage) {
  if (!shared) {
    stage = 'library';
    shared = build().catch(error => {
      shared = null;
      throw error instanceof TryOnError ? error : new TryOnError('unknown', error?.message, error);
    });
  }
  if (onStage && !ready) {
    listeners.add(onStage);
    onStage(stage);
  }
  try {
    return await shared;
  } finally {
    listeners.delete(onStage);
  }
}

/** Throws away a broken instance so the next getFaceTracker() builds a new one. */
export async function resetFaceTracker() {
  const current = shared;
  shared = null;
  ready = false;
  try { (await current)?.close(); } catch (_) { /* nothing to close */ }
}
