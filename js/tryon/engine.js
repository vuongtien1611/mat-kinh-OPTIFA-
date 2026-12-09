/**
 * Virtual try-on engine: camera or photo -> face tracking -> glasses overlay.
 * The only engine module the UI imports. Heavy libraries load on first use.
 * It never styles or mirrors elements and never records or uploads anything.
 */

import { Camera, TryOnError, checkCameraSupport, isWeakDevice } from './camera.js';
import { getFaceTracker, resetFaceTracker } from './tracker.js';
import { PoseSmoother, FaceSelector, TrackingPipeline, estimatePose } from './pose.js';
import { createGlassesRenderer } from './renderer.js';

export const MESSAGES = {
  denied: 'OPTIFA cần quyền truy cập camera để bạn có thể trải nghiệm tính năng thử kính trực tuyến. Vui lòng cấp quyền camera trong trình duyệt để tiếp tục.',
  notfound: 'Không tìm thấy camera trên thiết bị này. Hãy kết nối camera hoặc chọn một ảnh khuôn mặt để thử kính.',
  busy: 'Camera đang được ứng dụng khác sử dụng hoặc không phản hồi. Hãy đóng ứng dụng đó rồi thử lại.',
  unsupported: 'Trình duyệt này không hỗ trợ thử kính trực tuyến. Hãy dùng phiên bản mới của Chrome, Edge, Safari hoặc Firefox.',
  insecure: 'Thử kính chỉ hoạt động trên kết nối bảo mật (HTTPS) hoặc localhost.',
  network: 'Không tải được dữ liệu thử kính. Hãy kiểm tra kết nối mạng rồi thử lại.',
  webgl: 'Thiết bị không hiển thị được đồ họa WebGL. Hãy tải lại trang hoặc dùng trình duyệt khác.',
  model: 'Không tải được mẫu kính của sản phẩm này.',
  'camera-lost': 'Mất kết nối camera. Hãy kiểm tra thiết bị rồi mở lại camera.',
  unknown: 'Đã xảy ra lỗi khi thử kính. Vui lòng thử lại.',
  'no-face': 'Đưa khuôn mặt vào giữa khung hình, đảm bảo đủ ánh sáng, không che mắt và đứng ở khoảng cách phù hợp.',
  'multi-face': 'Có nhiều khuôn mặt trong khung hình. Kính được đặt lên khuôn mặt chính (gần camera nhất).',
  slow: 'Thiết bị xử lý chậm, đã chuyển sang chế độ nhẹ hơn.'
};

const LIMITS = {
  high: { maxFps: 30, maxSide: 1280, shadows: true },
  low: { maxFps: 15, maxSide: 640, shadows: false }
};
const PHOTO_MAX_SIDE = 1280;

const asTryOnError = error => (error instanceof TryOnError ? error : new TryOnError('unknown', error?.message, error));
const fit = (width, height, maxSide) => {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
};

class TryOnSession {
  constructor({ video, canvas, resolveAsset, onStatus }) {
    this.video = video;
    this.canvas = canvas;
    this.resolveAsset = resolveAsset || (path => new URL(path, document.baseURI).href);
    this.onStatus = onStatus;

    this.closed = false;
    this.mode = 'idle';            // idle | starting | camera | photo-loading | photo
    this.generation = 0;           // bumps whenever the media source changes
    this.productRequest = 0;
    this.productLoading = false;
    this.pendingStart = null;
    this.renderer = null;
    this.rendererPromise = null;
    this.tracker = null;
    this.pipeline = new TrackingPipeline();
    this.camera = new Camera(video, { onEnded: () => this.handleCameraLost() });
    this.quality = 'high';
    this.frame = 0;
    this.busy = false;
    this.contextLost = false;
    this.lastStatus = '';
    this.faceState = null;
    this.pose = null;
    this.photo = null;
    this.faces = 0;
    this.slowReported = false;
    this.frameListener = null;     // chức năng đo đồng tử nhận từng khung hình đã nhận diện
    this.glassesHidden = false;
    this.resetStats();

    this.listeners = [
      [canvas, 'webglcontextlost', event => {
        event.preventDefault();
        this.contextLost = true;
        this.emit('error', 'webgl');
      }],
      [canvas, 'webglcontextrestored', () => {
        if (!this.contextLost) return;
        this.contextLost = false;
        this.renderer?.restore();
        this.redraw();
        this.restoreStatus();
      }],
      [document, 'visibilitychange', () => {
        if (document.hidden || this.mode !== 'camera') return;
        this.pipeline.smoother.reset();
        this.resetStats();
        if (this.video.paused) this.video.play()?.catch(() => {});
      }],
      [window, 'pagehide', () => {
        if (this.mode === 'camera' || this.mode === 'starting') this.handleCameraLost();
      }]
    ];
    this.listeners.forEach(([target, name, handler]) => target.addEventListener(name, handler));
  }

  /* ---------------------------------------------------------------- status */

  /** State events are sent only when they change; advisory ones leave the current state as it is. */
  emit(type, code, message, { advisory = false } = {}) {
    if (this.closed) return;
    const key = `${type}:${code || ''}`;
    if (!advisory) {
      if (key === this.lastStatus) return;
      this.lastStatus = key;
    }
    const event = { type };
    if (code) event.code = code;
    const text = message || MESSAGES[type === 'error' ? code : type];
    if (text) event.message = text;
    try {
      this.onStatus?.(event);
    } catch (error) {
      console.error('[try-on] onStatus', error);
    }
  }

  restoreStatus() {
    if (this.mode === 'camera') this.emit(this.faceState || 'camera-ready');
    else if (this.mode === 'photo') this.emit(this.photo.state);
  }

  /* ---------------------------------------------------------------- shared resources */

  ensureRenderer() {
    if (!this.rendererPromise) {
      this.rendererPromise = createGlassesRenderer(this.canvas, () => this.closed).then(renderer => {
        if (this.closed) {
          renderer?.dispose();
          return null;
        }
        this.renderer = renderer;
        renderer?.setShadows(LIMITS[this.quality].shadows);
        return renderer;
      }).catch(error => {
        this.rendererPromise = null;
        throw error;
      });
    }
    return this.rendererPromise;
  }

  async loadTracker(isStale, announce) {
    let stage = null;
    let visible = false;
    const show = () => { if (visible && stage && !isStale()) this.emit('loading', stage); };
    const promise = getFaceTracker(next => { stage = next; show(); });
    promise.catch(() => {});
    announce(() => { visible = true; show(); });
    const tracker = await promise;
    visible = false;
    this.tracker = tracker;
    return tracker;
  }

  redraw() {
    if (!this.renderer || this.contextLost) return;
    const pose = this.mode === 'camera' ? this.pose : this.mode === 'photo' ? this.photo.pose : null;
    this.renderer.render(this.glassesHidden ? null : pose);
  }

  setFrameListener(listener) {
    this.frameListener = typeof listener === 'function' ? listener : null;
  }

  setGlassesVisible(visible) {
    this.glassesHidden = !visible;
    this.redraw();
  }

  /* ---------------------------------------------------------------- camera */

  startCamera() {
    if (this.closed || this.mode === 'camera') return Promise.resolve();
    if (this.pendingStart) return this.pendingStart;
    const generation = ++this.generation;
    const pending = this.runStart(generation).finally(() => {
      if (this.pendingStart === pending) this.pendingStart = null;
    });
    this.pendingStart = pending;
    return pending;
  }

  async runStart(generation) {
    const isStale = () => this.closed || generation !== this.generation;
    this.stopLoop();
    this.mode = 'starting';
    this.photo = null;
    this.pose = null;
    this.faceState = null;
    this.faces = 0;
    this.pipeline.reset();
    this.redraw();
    try {
      this.emit('loading', 'camera');
      checkCameraSupport();
      const weak = isWeakDevice();
      let revealProgress = () => {};
      const tracker = this.loadTracker(isStale, reveal => { revealProgress = reveal; });
      const renderer = this.ensureRenderer();
      tracker.catch(() => {});
      renderer.catch(() => {});

      const live = await this.camera.start({ lowResolution: weak || this.quality === 'low' });
      if (!live || isStale()) return;
      this.emit('camera-ready');
      revealProgress();
      await Promise.all([tracker, renderer]);
      if (isStale()) return;

      this.mode = 'camera';
      this.startLoop(generation);
      if (this.productLoading) this.emit('loading', 'glasses');
      else this.emit('camera-ready');
    } catch (error) {
      if (isStale()) return;
      this.generation += 1; // silences progress reports of downloads still running for this attempt
      const failure = asTryOnError(error);
      this.camera.stop(); // a camera without tracking must not stay on
      this.mode = 'idle';
      console.warn('[try-on] không mở được camera', failure);
      this.emit('error', failure.code);
      throw failure;
    }
  }

  handleCameraLost() {
    if (this.closed) return;
    this.generation += 1;
    this.pendingStart = null;
    this.stopLoop();
    this.camera.stop();
    this.mode = 'idle';
    this.pose = null;
    this.faces = 0;
    this.pipeline.reset();
    this.redraw();
    this.emit('error', 'camera-lost');
  }

  /* ---------------------------------------------------------------- loop */

  resetStats() {
    this.lastRun = 0;
    this.lastVideoTime = -1;
    this.processed = [];
    this.samples = 0;
    this.cost = 0;
    this.statsSince = performance.now();
    this.failures = 0;
  }

  startLoop(generation) {
    this.stopLoop();
    this.resetStats();
    const tick = now => {
      if (this.closed || generation !== this.generation) return;
      this.frame = requestAnimationFrame(tick);
      const video = this.video;
      if (document.hidden || this.busy || this.contextLost) return;
      if (now - this.lastRun < 1000 / LIMITS[this.quality].maxFps - 4) return;
      if (video.readyState < 2 || !video.videoWidth || video.currentTime === this.lastVideoTime) return;
      this.lastRun = now;
      this.lastVideoTime = video.currentTime;
      this.busy = true;
      this.processFrame(generation)
        .catch(error => this.handleFrameError(error, generation))
        .finally(() => { this.busy = false; });
    };
    this.frame = requestAnimationFrame(tick);
  }

  stopLoop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  sizeCanvas(mediaWidth, mediaHeight, maxSide) {
    const [width, height] = fit(mediaWidth, mediaHeight, maxSide);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.pipeline.smoother.reset(); // pixel coordinates changed (rotation, resolution)
      this.pipeline.selector.reset();
    }
    this.renderer.setSize(width, height);
  }

  async processFrame(generation) {
    const started = performance.now();
    const faces = await this.tracker.detect(this.video, 'VIDEO');
    if (this.closed || generation !== this.generation || this.contextLost) return;
    const detectMs = performance.now() - started;
    this.sizeCanvas(this.video.videoWidth, this.video.videoHeight, LIMITS[this.quality].maxSide);
    const result = this.pipeline.update(faces, performance.now(), this.canvas.width, this.canvas.height);
    this.faces = result.faces;
    this.pose = result.pose;
    this.renderer.render(this.glassesHidden ? null : result.pose);
    this.failures = 0;
    if (result.state && result.state !== this.faceState) {
      this.faceState = result.state;
      this.emit(result.state);
    }
    this.measure(detectMs);
    if (!this.frameListener) return;
    try {
      this.frameListener({
        faces,
        width: this.video.videoWidth,
        height: this.video.videoHeight,
        time: performance.now(),
        frameId: this.lastVideoTime,
        video: this.video
      });
    } catch (error) {
      console.error('[try-on] frameListener', error); // lỗi giao diện không được làm tắt nhận diện
    }
  }

  async handleFrameError(error, generation) {
    if (this.closed || generation !== this.generation) return;
    this.failures += 1;
    console.warn('[try-on] lỗi xử lý khung hình', error);
    try {
      // Some GPUs create the delegate fine and only fail while running it.
      if (this.tracker.delegate === 'GPU') {
        await this.tracker.fallbackToCpu();
        return;
      }
      if (this.failures < 5) return;
    } catch (second) {
      console.warn('[try-on] không chuyển sang CPU được', second);
    }
    if (this.closed || generation !== this.generation) return;
    this.generation += 1;
    this.stopLoop();
    this.camera.stop();
    this.mode = 'idle';
    this.pose = null;
    this.redraw();
    await resetFaceTracker();
    this.emit('error', 'unknown');
  }

  measure(detectMs) {
    const now = performance.now();
    this.processed.push(now);
    while (now - this.processed[0] > 3000) this.processed.shift();
    this.samples += 1;
    if (this.samples <= 10) return; // warm-up: shader compilation
    this.cost = this.cost ? this.cost * 0.92 + detectMs * 0.08 : detectMs;
    if (this.quality === 'low' || this.samples < 40 || now - this.statsSince < 4000) return;
    if (this.frameListener) return; // đang đo đồng tử: hạ độ phân giải sẽ làm mống mắt còn quá ít pixel
    if (this.cost > 55 || (this.currentFps() < 12 && this.cost > 35)) this.useLowQuality();
  }

  currentFps() {
    const list = this.processed;
    if (this.mode !== 'camera' || list.length < 2) return 0;
    return ((list.length - 1) * 1000) / (list[list.length - 1] - list[0]);
  }

  useLowQuality() {
    this.quality = 'low';
    this.renderer?.setShadows(false);
    this.camera.reduceResolution();
    if (!this.slowReported) {
      this.slowReported = true;
      this.emit('slow', null, null, { advisory: true });
    }
  }

  /* ---------------------------------------------------------------- products */

  async setProduct(entry) {
    if (this.closed) return;
    const request = ++this.productRequest;
    const isStale = () => this.closed || request !== this.productRequest;
    if (!entry) {
      const wasLoading = this.productLoading;
      this.productLoading = false;
      this.renderer?.setAsset(null);
      this.redraw();
      if (wasLoading) this.restoreStatus();
      return;
    }
    this.productLoading = true;
    if (this.mode === 'camera' || this.mode === 'photo') this.emit('loading', 'glasses');
    try {
      const renderer = await this.ensureRenderer();
      if (!renderer || isStale()) return;
      const asset = await renderer.load(entry, this.resolveAsset);
      if (isStale()) {
        asset.dispose();
        return;
      }
      renderer.setAsset(asset, entry);
      this.productLoading = false;
      this.redraw();
      this.restoreStatus();
    } catch (error) {
      if (isStale()) return;
      const failure = asTryOnError(error);
      this.productLoading = false;
      this.renderer?.setAsset(null); // never leave another product's glasses under this name
      this.redraw();
      this.restoreStatus();
      console.warn('[try-on] không tải được mẫu kính', failure);
      // While the camera is still opening, a WebGL or network failure is reported once, by startCamera().
      if (!(this.mode === 'starting' && failure.code !== 'model')) this.emit('error', failure.code, null, { advisory: true });
      throw failure;
    }
  }

  /* ---------------------------------------------------------------- photo */

  async usePhoto(image) {
    if (this.closed) return;
    const generation = ++this.generation;
    const isStale = () => this.closed || generation !== this.generation;
    this.pendingStart = null;
    this.lastStatus = '';
    this.stopLoop();
    this.camera.stop();
    this.mode = 'photo-loading';
    this.photo = null;
    this.pose = null;
    this.faceState = null;
    this.faces = 0;
    this.redraw();
    try {
      const tracker = this.loadTracker(isStale, reveal => reveal());
      const rendererPromise = this.ensureRenderer();
      tracker.catch(() => {});
      rendererPromise.catch(() => {});
      await image.decode?.().catch(() => {});
      if (!image.naturalWidth) throw new TryOnError('unknown', 'Không đọc được ảnh đã chọn.');
      const [faceTracker, renderer] = await Promise.all([tracker, rendererPromise]);
      if (isStale() || !renderer) return;

      // Drawing first applies the photo's EXIF orientation and bounds memory use.
      const copy = document.createElement('canvas');
      [copy.width, copy.height] = fit(image.naturalWidth, image.naturalHeight, PHOTO_MAX_SIDE);
      copy.getContext('2d').drawImage(image, 0, 0, copy.width, copy.height);
      let faces;
      try {
        faces = await faceTracker.detect(copy, 'IMAGE');
      } catch (error) {
        if (faceTracker.delegate !== 'GPU') throw error;
        await faceTracker.fallbackToCpu();
        faces = await faceTracker.detect(copy, 'IMAGE');
      }
      if (isStale()) return;

      this.sizeCanvas(copy.width, copy.height, PHOTO_MAX_SIDE);
      const { width, height } = this.canvas;
      const choice = new FaceSelector().select(faces, width, height);
      const raw = choice.index >= 0 ? estimatePose(faces[choice.index], width, height) : null;
      const pose = raw ? new PoseSmoother().update(raw, 0, width, height) : null;
      this.photo = { image: copy, pose, raw, state: pose ? 'photo-ready' : 'no-face' };
      this.faces = faces.length;
      this.mode = 'photo';
      this.redraw();
      if (this.productLoading) this.emit('loading', 'glasses');
      else this.emit(this.photo.state);
      if (pose && faces.length > 1) this.emit('multi-face', null, null, { advisory: true });
    } catch (error) {
      if (isStale()) return;
      this.generation += 1;
      const failure = asTryOnError(error);
      this.mode = 'idle';
      console.warn('[try-on] không xử lý được ảnh', failure);
      this.emit('error', failure.code);
      throw failure;
    }
  }

  /* ---------------------------------------------------------------- capture, stop, info */

  /** Full media frame with the glasses; mirrored in camera mode, like the on-screen view. */
  async capture() {
    if (this.closed || (this.mode !== 'camera' && this.mode !== 'photo')) {
      throw new TryOnError('unknown', 'Chưa có hình để chụp.');
    }
    const camera = this.mode === 'camera';
    if (camera) this.sizeCanvas(this.video.videoWidth, this.video.videoHeight, LIMITS[this.quality].maxSide);
    const output = document.createElement('canvas');
    output.width = this.canvas.width;
    output.height = this.canvas.height;
    const context = output.getContext('2d');
    if (camera) {
      context.translate(output.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(camera ? this.video : this.photo.image, 0, 0, output.width, output.height);
    if (this.renderer && !this.contextLost) {
      this.redraw(); // the WebGL buffer is only readable right after drawing
      context.drawImage(this.canvas, 0, 0, output.width, output.height);
    }
    return new Promise((resolve, reject) => output.toBlob(
      blob => (blob ? resolve(blob) : reject(new TryOnError('unknown', 'Không tạo được ảnh.'))),
      'image/png'
    ));
  }

  stop() {
    if (this.closed) return;
    this.closed = true;
    this.generation += 1;
    this.productRequest += 1;
    this.pendingStart = null;
    this.stopLoop();
    this.listeners.forEach(([target, name, handler]) => target.removeEventListener(name, handler));
    this.listeners = [];
    this.camera.stop();
    this.renderer?.dispose();
    this.renderer = null;
    this.rendererPromise = null;
    this.tracker = null; // the shared instance stays loaded for the next session
    this.photo = null;
    this.pose = null;
    this.pipeline.reset();
    this.mode = 'idle';
    this.faces = 0;
    this.frameListener = null;
  }

  getInfo() {
    const pose = this.mode === 'photo' ? this.photo.pose : this.pose;
    const raw = this.mode === 'photo' ? this.photo.raw : this.pipeline.raw;
    return {
      running: this.mode === 'camera',
      fps: Math.round(this.currentFps() * 10) / 10,
      faces: this.faces,
      mirrored: this.mode === 'camera' || this.mode === 'starting',
      // diagnostics, not needed by the UI
      mode: this.mode,
      quality: this.quality,
      delegate: this.tracker?.delegate || null,
      detectMs: Math.round(this.cost),
      memory: this.renderer?.info() || null,
      pose: pose && raw ? { anchorPx: pose.anchorPx, depth: pose.depth, sizeFactor: pose.sizeFactor, eyeHeight: pose.eyeHeight, quaternion: pose.quaternion, position: pose.position, euler: raw.euler, residualPx: raw.residualPx, irisPx: raw.irisPx, faceWidthPx: raw.faceWidthPx, sizeSample: raw.sizeSample } : null
    };
  }
}

export async function createTryOnSession({ video, canvas, resolveAsset, onStatus } = {}) {
  if (!video || !canvas) throw new TryOnError('unknown', 'Thiếu phần tử video hoặc canvas.');
  const session = new TryOnSession({ video, canvas, resolveAsset, onStatus });
  return {
    startCamera: () => session.startCamera(),
    setProduct: entry => session.setProduct(entry),
    usePhoto: image => session.usePhoto(image),
    capture: () => session.capture(),
    setFrameListener: listener => session.setFrameListener(listener),
    setGlassesVisible: visible => session.setGlassesVisible(visible),
    stop: () => session.stop(),
    getInfo: () => session.getInfo()
  };
}
