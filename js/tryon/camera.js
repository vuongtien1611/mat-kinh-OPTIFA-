/** Camera access for the virtual try-on: video only, never audio, nothing recorded or sent anywhere. */

export class TryOnError extends Error {
  constructor(code, message, cause) {
    super(message || code);
    this.name = 'TryOnError';
    this.code = code;
    if (cause) this.cause = cause;
  }
}

const ERROR_NAMES = {
  NotAllowedError: 'denied',
  PermissionDeniedError: 'denied',
  SecurityError: 'denied',
  NotFoundError: 'notfound',
  DevicesNotFoundError: 'notfound',
  OverconstrainedError: 'notfound',
  ConstraintNotSatisfiedError: 'notfound',
  NotReadableError: 'busy',
  TrackStartError: 'busy',
  SourceUnavailableError: 'busy',
  AbortError: 'busy',
  NotSupportedError: 'unsupported',
  TypeError: 'unsupported'
};

export function classifyCameraError(error) {
  if (error instanceof TryOnError) return error.code;
  return ERROR_NAMES[error?.name] || 'unknown';
}

export function checkCameraSupport(scope = globalThis) {
  if (scope.isSecureContext === false) throw new TryOnError('insecure');
  if (!scope.navigator?.mediaDevices?.getUserMedia) throw new TryOnError('unsupported');
}

export function isWeakDevice(nav = globalThis.navigator) {
  const cores = nav?.hardwareConcurrency || 8;
  const memory = nav?.deviceMemory || 8;
  return cores <= 4 || memory <= 2;
}

export function cameraConstraints(lowResolution) {
  return {
    audio: false,
    video: {
      facingMode: { ideal: 'user' },
      width: { ideal: lowResolution ? 640 : 1280 },
      height: { ideal: lowResolution ? 480 : 720 },
      frameRate: { ideal: 30, max: 30 }
    }
  };
}

export function stopStream(stream) {
  stream?.getTracks().forEach(track => track.stop());
}

async function requestStream(lowResolution) {
  checkCameraSupport();
  const media = navigator.mediaDevices;
  try {
    return await media.getUserMedia(cameraConstraints(lowResolution));
  } catch (error) {
    if (error?.name === 'OverconstrainedError') {
      try {
        return await media.getUserMedia({ audio: false, video: true });
      } catch (second) {
        throw new TryOnError(classifyCameraError(second), second?.message, second);
      }
    }
    throw new TryOnError(classifyCameraError(error), error?.message, error);
  }
}

/** Owns at most one camera stream on one <video>. stop() also cancels a start that is still pending. */
export class Camera {
  constructor(video, { onEnded } = {}) {
    this.video = video;
    this.onEnded = onEnded;
    this.stream = null;
    this.token = 0;
    this.handleEnded = () => {
      if (!this.stream) return;
      this.stop();
      this.onEnded?.();
    };
  }

  /** @returns {Promise<boolean>} false when stop() was called while starting. */
  async start({ lowResolution = false, timeoutMs = 12000 } = {}) {
    this.stop();
    const token = this.token;
    let stream;
    try {
      stream = await requestStream(lowResolution);
    } catch (error) {
      if (token !== this.token) return false;
      throw error;
    }
    if (token !== this.token) {
      stopStream(stream); // permission was granted after the user already left
      return false;
    }
    this.stream = stream;
    stream.getVideoTracks().forEach(track => track.addEventListener('ended', this.handleEnded));

    const video = this.video;
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.srcObject = stream;

    let playError = null;
    const play = () => video.play()?.catch(error => { playError = error; });
    play();
    const deadline = Date.now() + timeoutMs;
    while (!(video.videoWidth > 0 && video.readyState >= 2 && !video.paused)) {
      await new Promise(resolve => setTimeout(resolve, 50));
      if (token !== this.token) return false;
      if (Date.now() > deadline) {
        this.stop();
        throw new TryOnError('busy', 'Camera không trả về hình ảnh.', playError);
      }
      if (video.paused && video.readyState >= 1) play();
    }
    return true;
  }

  /** Lowers the resolution of the running stream; failure is harmless. */
  async reduceResolution() {
    const track = this.stream?.getVideoTracks()[0];
    if (!track?.applyConstraints) return;
    try {
      await track.applyConstraints({ width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 } });
    } catch (_) { /* keep the current resolution */ }
  }

  stop() {
    this.token += 1;
    const stream = this.stream;
    this.stream = null;
    if (!stream) return;
    stream.getVideoTracks().forEach(track => track.removeEventListener('ended', this.handleEnded));
    stopStream(stream);
    if (this.video.srcObject === stream) {
      this.video.pause();
      this.video.srcObject = null;
    }
  }
}
