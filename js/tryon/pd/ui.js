/**
 * Điều phối giao diện đo đồng tử trong hộp thử kính. Camera và bộ nhận diện là của hộp
 * thử kính (engine.js); ở đây chỉ nhận từng khung hình đã nhận diện.
 * Kết quả chỉ nằm trong bộ nhớ của hộp đang mở: không lưu, không gửi đi đâu.
 */

import { IRIS_SPREAD_MM } from './calibration.js';
import { measureFrame } from './estimator.js';
import { createEyeSampler, judge, MESSAGES, MotionMeter } from './quality.js';
import { createMapping, PdOverlay } from './overlay.js';
import { PdSession, STATES } from './session.js';

export const DISCLAIMER = 'Kết quả đo bằng camera chỉ mang tính tham khảo. Vui lòng đo tại cửa hàng OPTIFA hoặc cơ sở chuyên môn trước khi sử dụng thông số để cắt tròng kính.';

const ERRORS = {
  'not-enough': 'Chưa gom đủ khung hình đạt điều kiện. Giữ đầu yên, mở mắt, đủ sáng rồi đo lại.',
  unstable: 'Các khung hình cho số đo chênh nhau quá nhiều nên không đưa ra kết quả. Giữ đầu yên hơn, tăng ánh sáng rồi đo lại.',
  implausible: 'Số đo nằm ngoài khoảng của người thật nên đã bị loại. Tháo kính (nếu đang đeo) rồi đo lại.',
  timeout: 'Chưa đạt được điều kiện đo.',
  camera: 'Camera đã dừng nên phép đo bị hủy.'
};

const CARD_ERRORS = {
  corners: 'Chưa đủ bốn góc.',
  shape: 'Bốn điểm chưa tạo thành hình chữ nhật. Kéo lại cho đúng bốn góc thẻ.',
  small: 'Thẻ quá nhỏ trong ảnh. Ngồi gần camera hơn rồi chụp lại.',
  tilted: 'Thẻ đang nghiêng. Kiểm tra bốn góc, hoặc áp thẻ phẳng lên trán rồi chụp lại.',
  aspect: 'Bốn góc không khớp tỷ lệ thẻ chuẩn. Kiểm tra lại các góc, giữ thẻ song song với mặt.',
  'covers-eyes': 'Thẻ đang che mắt. Chụp lại với thẻ đặt trên trán.',
  position: 'Thẻ phải nằm trên trán, phía trên hai mắt. Kiểm tra các góc hoặc chụp lại.',
  mismatch: 'Không xác định được tỷ lệ đáng tin cậy: số đo theo thẻ chênh quá xa ước tính theo mống mắt. Kiểm tra bốn góc, áp thẻ sát trán rồi hiệu chuẩn lại.',
  state: 'Hãy chụp lại.'
};

const CORNER_NAMES = ['trên bên trái', 'trên bên phải', 'dưới bên phải', 'dưới bên trái'];
const icon = name => `<i class="fa-solid fa-${name}" aria-hidden="true"></i>`;

export function createPdUI({ stage, panel, onStartCamera, onStopCamera, onExit, announce }) {
  const layer = document.createElement('div');
  layer.className = 'vto-pd-stage';
  layer.hidden = true;
  layer.innerHTML = `
    <canvas class="vto-pd-overlay" aria-hidden="true"></canvas>
    <div class="vto-pd-hint" hidden>
      <span class="vto-pd-hint__count" aria-hidden="true" hidden></span>
      <p class="vto-pd-hint__text"></p>
      <span class="vto-pd-bar" hidden><span></span></span>
    </div>
    <div class="vto-pd-mark" hidden></div>`;
  // Đặt trước các thẻ trạng thái để lớp báo lỗi camera vẫn nằm trên
  stage.insertBefore(layer, stage.querySelector('.vto-chips'));

  const canvas = layer.querySelector('canvas');
  const hint = layer.querySelector('.vto-pd-hint');
  const mark = layer.querySelector('.vto-pd-mark');
  const overlay = new PdOverlay(canvas);
  const sampler = createEyeSampler();
  const motion = new MotionMeter();
  const events = new AbortController();

  let session = null;
  let method = 'camera';
  let camera = 'off';        // live | starting | off | error
  let active = false;
  let wanted = false;        // đã muốn đo, đang chờ camera
  let result = null;
  let failure = null;        // { code, blocker }
  let video = null;
  let frozen = null;
  let corners = null;
  let watchdog = 0;
  let copied = 0;
  let spoken = '';
  let lastMeasure = null;

  panel.innerHTML = `
    <div class="vto-pd__methods" role="group" aria-label="Cách đo">
      <button type="button" data-pd="method-camera" aria-pressed="true">Đo nhanh</button>
      <button type="button" data-pd="method-card" aria-pressed="false">Đo với thẻ chuẩn</button>
    </div>
    <div class="vto-pd__body"></div>`;
  const body = panel.querySelector('.vto-pd__body');

  panel.addEventListener('click', onClick, { signal: events.signal });
  mark.addEventListener('click', onClick, { signal: events.signal });
  window.addEventListener('resize', () => {
    if (!active) return;
    if (!mark.hidden) layoutMark();
  }, { signal: events.signal });

  const say = text => {
    if (!text || text === spoken) return;
    spoken = text;
    announce?.(text);
  };

  /* ---------------------------------------------------------------- phiên đo */

  function start() {
    stopSession();
    result = null;
    failure = null;
    if (camera !== 'live') {
      wanted = true;
      paint();
      return;
    }
    wanted = false;
    motion.reset();
    session = new PdSession({ method, onChange: changed });
    session.start(performance.now());
  }

  function stopSession() {
    const current = session;
    session = null;
    current?.cancel();
    dropFrozen();
  }

  function changed(current) {
    if (current !== session) return;
    if (current.state === STATES.COMPLETED) result = current.result;
    if (current.state === STATES.ERROR) failure = { code: current.error, blocker: current.blocker };
    if (current.state === STATES.MARKING && !frozen) openMark();
    paint();
  }

  function dropFrozen() {
    if (frozen) frozen.width = frozen.height = 0;
    frozen = null;
    corners = null;
    mark.hidden = true;
    mark.innerHTML = '';
  }

  /* ---------------------------------------------------------------- khung hình */

  function mappingFor(width, height) {
    return createMapping({
      mediaWidth: width,
      mediaHeight: height,
      viewWidth: stage.clientWidth,
      viewHeight: stage.clientHeight,
      fit: video ? getComputedStyle(video).objectFit : 'cover',
      mirrored: stage.dataset.mirrored === 'true'
    });
  }

  function frame(data) {
    if (!active) return;
    video = data.video;
    const { faces, width, height, time, frameId } = data;
    const measure = faces.length === 1 ? measureFrame(faces[0], width, height) : null;
    const mapping = mappingFor(width, height);
    lastMeasure = measure;

    if (session?.active) {
      const moving = measure ? motion.update(measure, time) : (motion.reset(), null);
      const reason = faces.length > 1 ? 'multi-face' : judge({
        faces: faces.length,
        measure,
        view: mapping.visible(),
        eyes: measure ? sampler(video, measure) : null,
        motion: moving
      });
      session.push({ frameId, reason, measure }, time);
    }
    if (session?.state === STATES.MARKING) {
      overlay.clear();
      return;
    }
    const shown = session?.view(time);
    const tone = !session?.active ? 'idle' : shown.reason ? 'adjust' : 'ready';
    overlay.draw({ measure, mapping, tone, label: result ? `PD ≈ ${result.pdMm} mm` : 'PD' });
  }

  /* ---------------------------------------------------------------- vẽ trạng thái */

  function paintBody(key, html) {
    if (body.dataset.key === key) return;
    const focused = body.contains(document.activeElement);
    body.dataset.key = key;
    body.innerHTML = html;
    if (focused) (body.querySelector('button') || panel.querySelector('button'))?.focus({ preventScroll: true });
  }

  const tips = () => (method === 'card' ? `
    <ul class="vto-pd__tips">
      <li>Dùng thẻ cỡ thẻ ATM <strong>không có thông tin cá nhân</strong> (thẻ thành viên, thẻ trắng). Không dùng thẻ ngân hàng hay căn cước.</li>
      <li>Tháo kính đang đeo, áp thẻ phẳng lên trán ngay trên lông mày, không che mắt.</li>
      <li>Sau khi chụp, kéo 4 điểm vào đúng 4 góc thẻ.</li>
    </ul>` : `
    <ul class="vto-pd__tips">
      <li>Nếu đang đeo kính, vui lòng tháo ra.</li>
      <li>Ngồi cách camera khoảng một cánh tay gập (35–60 cm), mặt ngang tầm camera, đủ sáng.</li>
      <li>Nhìn thẳng vào camera và giữ yên vài giây.</li>
    </ul>`);

  function resultHTML() {
    const card = result.method === 'card';
    const error = Math.round((IRIS_SPREAD_MM / 11.7) * result.pdMm);
    return `
      <div class="vto-pd__result">
        <p class="vto-pd__heading">Kết quả đo đồng tử</p>
        <p class="vto-pd__value"><strong data-pd-value>${result.pdMm}</strong> mm</p>
        <p>Khoảng cách đồng tử (PD) ước tính, đo khi mắt nhìn vào camera.</p>
        <dl class="vto-pd__facts">
          <div><dt>Phương pháp đo</dt><dd>${card ? 'Camera có hiệu chuẩn bằng thẻ' : 'Camera (theo cỡ mống mắt trung bình)'}</dd></div>
          <div><dt>Độ ổn định giữa các khung hình</dt><dd>${result.stability === 'high' ? 'Tốt' : 'Khá'} (không phải độ chính xác)</dd></div>
        </dl>
        <p class="vto-pd__note">${card
    ? 'Sai số còn phụ thuộc cách đặt thẻ và bốn góc đã đánh dấu.'
    : `Cỡ mống mắt mỗi người khác nhau nên số này có thể lệch khoảng ${error} mm hoặc hơn.`} PD khi nhìn xa thường lớn hơn khi nhìn gần vài mm.</p>
        <p class="vto-pd__warning">${icon('circle-info')} <span>${DISCLAIMER}</span></p>
        <div class="vto-pd__actions">
          <button type="button" class="btn btn--navy" data-pd="start">${icon('rotate-right')} Đo lại</button>
          <button type="button" class="btn btn--outline" data-pd="copy">${icon('copy')} <span>Sao chép kết quả</span></button>
          <button type="button" class="btn btn--yellow vto-pd__wide" data-pd="exit">${icon('glasses')} Tiếp tục thử kính</button>
        </div>
      </div>`;
  }

  function paintPanel() {
    panel.querySelectorAll('[data-pd^="method-"]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.pd === `method-${method}`));
      button.disabled = camera === 'starting';
    });

    if (result) {
      paintBody(`result-${result.pdMm}-${result.method}-${result.stability}`, resultHTML());
      return;
    }
    if (failure) {
      const detail = failure.code === 'timeout' && MESSAGES[failure.blocker] ? ` Vướng nhiều nhất: “${MESSAGES[failure.blocker]}”` : '';
      paintBody(`error-${failure.code}-${failure.blocker}-${camera}`, `
        <p class="vto-pd__heading">Chưa đo được</p>
        <p class="vto-pd__error">${ERRORS[failure.code] || ERRORS['not-enough']}${detail}</p>
        ${tips()}
        <div class="vto-pd__actions">
          <button type="button" class="btn btn--navy" data-pd="${camera === 'live' ? 'start' : 'camera-on'}">${icon('rotate-right')} ${camera === 'live' ? 'Đo lại' : 'Mở lại camera'}</button>
          <button type="button" class="btn btn--outline" data-pd="exit">Về thử kính</button>
        </div>`);
      return;
    }
    if (camera !== 'live') {
      paintBody(`camera-${camera}-${method}`, `
        <p class="vto-pd__status" data-pd-status>${camera === 'starting' ? 'Đang mở camera…' : 'Đo đồng tử cần camera trực tiếp.'}</p>
        ${tips()}
        <div class="vto-pd__actions">
          ${camera === 'starting' ? '' : `<button type="button" class="btn btn--navy" data-pd="camera-on">${icon('video')} Mở camera để đo</button>`}
          <button type="button" class="btn btn--outline" data-pd="exit">Về thử kính</button>
        </div>`);
      return;
    }
    const running = session && (session.active || session.state === STATES.MARKING);
    paintBody(`${running ? 'run' : 'ready'}-${method}`, `
      <p class="vto-pd__status" data-pd-status></p>
      ${running ? '<span class="vto-pd-bar" data-pd-bar><span></span></span>' : ''}
      ${tips()}
      <div class="vto-pd__actions">
        ${running
    ? '<button type="button" class="btn btn--outline" data-pd="cancel">Hủy đo</button>'
    : `<button type="button" class="btn btn--navy" data-pd="start">${icon('ruler-horizontal')} Bắt đầu đo</button>`}
        <button type="button" class="vto-pd__link" data-pd="camera-off">${icon('video-slash')} Tắt camera</button>
      </div>`);
  }

  function paint() {
    if (!active) return;
    paintPanel();

    const view = session?.view(performance.now());
    const state = view?.state;
    let text = '';
    if (state === STATES.ALIGNING) text = view.reason ? MESSAGES[view.reason] : 'Tốt, giữ nguyên tư thế…';
    else if (state === STATES.COUNTDOWN) text = view.reason ? MESSAGES[view.reason] : 'Chuẩn bị đo, nhìn vào camera';
    else if (state === STATES.MEASURING) text = view.reason ? MESSAGES[view.reason] : method === 'card' ? 'Giữ thẻ và đầu yên…' : 'Đang đo khoảng cách đồng tử...';
    else if (state === STATES.PROCESSING) text = 'Đang xử lý…';
    else if (state === STATES.MARKING) text = 'Kéo 4 điểm vào đúng 4 góc thẻ.';
    else if (result) text = 'Đo hoàn tất.';
    else if (failure) text = 'Chưa đo được.';
    else if (camera === 'live') text = 'Bấm “Bắt đầu đo” khi sẵn sàng.';

    const status = body.querySelector('[data-pd-status]');
    if (status && camera === 'live') status.textContent = text;
    const running = Boolean(session?.active);
    hint.hidden = camera !== 'live' || state === STATES.MARKING || !text;
    hint.dataset.tone = running ? (view.reason ? 'adjust' : 'ready') : 'idle';
    hint.querySelector('.vto-pd-hint__text').textContent = text;
    const count = hint.querySelector('.vto-pd-hint__count');
    count.hidden = state !== STATES.COUNTDOWN;
    count.textContent = view?.count || '';
    const measuring = state === STATES.MEASURING;
    [hint.querySelector('.vto-pd-bar'), body.querySelector('[data-pd-bar]')].forEach(bar => {
      if (!bar) return;
      bar.hidden = !measuring;
      bar.firstElementChild.style.width = `${Math.round((measuring ? view.progress : 0) * 100)}%`;
    });

    say(state === STATES.COUNTDOWN && !view.reason ? `Chuẩn bị đo sau ${view.count}` : result ? `Đo hoàn tất. PD ước tính ${result.pdMm} milimét.` : text);
  }

  /* ---------------------------------------------------------------- đánh dấu thẻ */

  function openMark() {
    if (!video?.videoWidth) return;
    frozen = document.createElement('canvas');
    frozen.width = video.videoWidth;
    frozen.height = video.videoHeight;
    frozen.getContext('2d').drawImage(video, 0, 0);

    // Vị trí đặt sẵn không suy ra từ số đo mắt; người dùng phải tự kéo đủ cả 4 góc
    const mapping = mappingFor(frozen.width, frozen.height);
    const { eyes } = session.card;
    const middle = mapping.toView({ x: (eyes.right.x + eyes.left.x) / 2, y: (eyes.right.y + eyes.left.y) / 2 });
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    const halfW = Math.min(150, w * 0.3);
    const halfH = halfW * 0.5;
    const cy = Math.max(halfH + 12, middle.y - h * 0.2);
    corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => ({
      ...mapping.toMedia({ x: w / 2 + sx * halfW, y: cy + sy * halfH }),
      moved: false
    }));

    mark.innerHTML = `
      <canvas class="vto-pd-mark__image" aria-label="Ảnh vừa chụp để đánh dấu thẻ"></canvas>
      ${corners.map((_, i) => `<button type="button" class="vto-pd-handle" data-corner="${i}" aria-label="Góc thẻ ${CORNER_NAMES[i]}. Kéo hoặc dùng phím mũi tên"><span></span></button>`).join('')}
      <canvas class="vto-pd-loupe" width="132" height="132" aria-hidden="true" hidden></canvas>
      <div class="vto-pd-mark__bar">
        <p data-mark-message>Kéo cả 4 điểm vào đúng 4 góc thẻ.</p>
        <button type="button" class="btn vto-ghost" data-pd="start">Chụp lại</button>
        <button type="button" class="btn btn--yellow" data-pd="card-done" disabled>Xong</button>
      </div>`;
    mark.hidden = false;
    mark.querySelectorAll('.vto-pd-handle').forEach(bindHandle);
    layoutMark();
    mark.querySelector('.vto-pd-handle').focus({ preventScroll: true });
  }

  function layoutMark() {
    if (!frozen || mark.hidden) return;
    const image = mark.querySelector('.vto-pd-mark__image');
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    image.width = Math.round(width * ratio);
    image.height = Math.round(height * ratio);
    const g = image.getContext('2d');
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    const mapping = mappingFor(frozen.width, frozen.height);
    const mirrored = stage.dataset.mirrored === 'true';
    const origin = mapping.toView({ x: 0, y: 0 });
    g.save();
    g.translate(origin.x, origin.y);
    g.scale(mirrored ? -mapping.scale : mapping.scale, mapping.scale);
    g.drawImage(frozen, 0, 0);
    g.restore();

    const points = corners.map(c => mapping.toView(c));
    g.beginPath();
    // Nối các điểm theo vòng để người dùng thấy hình đang đánh dấu
    points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
    g.strokeStyle = '#E1AB31';
    g.lineWidth = 1.5;
    g.stroke();
    mark.querySelectorAll('.vto-pd-handle').forEach((handle, i) => {
      handle.style.left = `${points[i].x}px`;
      handle.style.top = `${points[i].y}px`;
      handle.classList.toggle('is-moved', corners[i].moved);
    });
  }

  function loupe(index) {
    const glass = mark.querySelector('.vto-pd-loupe');
    if (index === null) {
      glass.hidden = true;
      return;
    }
    const mapping = mappingFor(frozen.width, frozen.height);
    const at = mapping.toView(corners[index]);
    const mirrored = stage.dataset.mirrored === 'true';
    const g = glass.getContext('2d');
    const zoom = mapping.scale * 3.5;
    g.save();
    g.clearRect(0, 0, glass.width, glass.height);
    g.translate(glass.width / 2, glass.height / 2);
    g.scale(mirrored ? -zoom : zoom, zoom);
    g.drawImage(frozen, -corners[index].x, -corners[index].y);
    g.restore();
    g.strokeStyle = '#E1AB31';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(glass.width / 2, 0);
    g.lineTo(glass.width / 2, glass.height);
    g.moveTo(0, glass.height / 2);
    g.lineTo(glass.width, glass.height / 2);
    g.stroke();
    glass.dataset.side = at.x < stage.clientWidth / 2 ? 'right' : 'left';
    glass.hidden = false;
  }

  function moveCorner(index, x, y) {
    const point = corners[index];
    point.x = Math.min(frozen.width, Math.max(0, x));
    point.y = Math.min(frozen.height, Math.max(0, y));
    point.moved = true;
    layoutMark();
    loupe(index);
    mark.querySelector('[data-pd="card-done"]').disabled = !corners.every(c => c.moved);
    mark.querySelector('[data-mark-message]').textContent = corners.every(c => c.moved)
      ? 'Kiểm tra lại 4 góc rồi bấm Xong.'
      : `Còn ${corners.filter(c => !c.moved).length} góc chưa chỉnh.`;
  }

  function bindHandle(handle) {
    const index = Number(handle.dataset.corner);
    let drag = null;
    handle.addEventListener('pointerdown', event => {
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      handle.focus({ preventScroll: true });
      // Kéo theo độ dời, nên ngón tay không cần che đúng góc
      drag = { x: event.clientX, y: event.clientY, from: { ...corners[index] } };
      loupe(index);
    });
    handle.addEventListener('pointermove', event => {
      if (!drag) return;
      const mapping = mappingFor(frozen.width, frozen.height);
      const sign = stage.dataset.mirrored === 'true' ? -1 : 1;
      moveCorner(index, drag.from.x + (sign * (event.clientX - drag.x)) / mapping.scale, drag.from.y + (event.clientY - drag.y) / mapping.scale);
    });
    const end = () => {
      drag = null;
      loupe(null);
    };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
    handle.addEventListener('blur', end);
    handle.addEventListener('keydown', event => {
      const step = event.shiftKey ? 10 : 1;
      const sign = stage.dataset.mirrored === 'true' ? -1 : 1;
      const delta = { ArrowLeft: [-sign, 0], ArrowRight: [sign, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!delta) return;
      event.preventDefault();
      moveCorner(index, corners[index].x + delta[0] * step, corners[index].y + delta[1] * step);
    });
  }

  function submitCard() {
    if (!session || !corners) return;
    const problem = session.submitCard(corners.map(({ x, y }) => ({ x, y })), performance.now());
    if (problem) {
      const message = mark.querySelector('[data-mark-message]');
      message.textContent = CARD_ERRORS[problem] || CARD_ERRORS.state;
      say(message.textContent);
      return;
    }
    dropFrozen();
    paint();
  }

  /* ---------------------------------------------------------------- thao tác */

  async function copy(button) {
    const text = `PD ước tính: ${result.pdMm} mm (đo bằng camera, chỉ để tham khảo, cần đo lại tại cơ sở chuyên môn trước khi cắt tròng).`;
    let done = false;
    try {
      await navigator.clipboard.writeText(text);
      done = true;
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.className = 'visually-hidden';
      panel.appendChild(area);
      area.select();
      done = document.execCommand('copy');
      area.remove();
    }
    const label = button.querySelector('span');
    if (!label?.isConnected) return;
    label.textContent = done ? 'Đã sao chép' : 'Chưa sao chép được';
    say(label.textContent);
    clearTimeout(copied);
    copied = setTimeout(() => { label.textContent = 'Sao chép kết quả'; }, 2500);
  }

  function onClick(event) {
    const control = event.target.closest('[data-pd]');
    if (!control || control.disabled) return;
    switch (control.dataset.pd) {
      case 'method-camera':
      case 'method-card': {
        const next = control.dataset.pd === 'method-card' ? 'card' : 'camera';
        if (next === method && (session?.active || result)) return;
        method = next;
        start();
        break;
      }
      case 'start':
        start();
        break;
      case 'cancel':
        stopSession();
        overlay.clear();
        paint();
        break;
      case 'camera-on':
        wanted = true;
        failure = null;
        onStartCamera();
        break;
      case 'camera-off':
        wanted = false;
        stopSession();
        onStopCamera();
        break;
      case 'copy':
        copy(control);
        break;
      case 'card-done':
        submitCard();
        break;
      case 'exit':
        onExit();
        break;
      default:
    }
  }

  /* ---------------------------------------------------------------- vòng đời */

  // Chỉ để kiểm thử và gỡ lỗi: trạng thái hiện tại, không lưu đi đâu
  layer.pdDebug = () => ({
    state: session?.state || null,
    reason: session?.reason || null,
    valid: session?.samples.length || 0,
    restarts: session?.restarts || 0,
    method,
    camera,
    result,
    failure,
    measure: lastMeasure,
    points: overlay.points || null,
    card: session?.card || null
  });

  return {
    activate() {
      if (active) return;
      active = true;
      layer.hidden = false;
      failure = null;
      spoken = '';
      watchdog = setInterval(() => {
        if (!session?.active) return;
        const now = performance.now();
        session.tick(now);
        if (session.reason === 'stalled') overlay.clear();
        paint();
      }, 250);
      // Đã có kết quả trong lần mở hộp này thì hiện lại, chưa có thì đo luôn
      if (result) paint();
      else start();
    },

    deactivate() {
      if (!active) return;
      stopSession();
      active = false;
      wanted = false;
      failure = null;
      clearInterval(watchdog);
      clearTimeout(copied);
      overlay.clear();
      layer.hidden = true;
      hint.hidden = true;
    },

    /** @param {'live'|'starting'|'off'|'error'} next */
    setCamera(next) {
      if (next === camera) return;
      const previous = camera;
      camera = next;
      if (!active) return;
      if (next !== 'live') {
        const interrupted = previous === 'live' && (session?.active || session?.state === STATES.MARKING);
        stopSession();
        overlay.clear();
        lastMeasure = null;
        video = null;
        if (interrupted && next === 'error') failure = { code: 'camera' };
        else if (next === 'starting') failure = null;
      } else if (wanted && !result) {
        start();
        return;
      }
      paint();
    },

    frame,

    destroy() {
      this.deactivate();
      events.abort();
      result = null;
      lastMeasure = null;
      layer.remove();
      panel.innerHTML = '';
    }
  };
}
