/**
 * OPTIFA SMART PD SCANNER: giao diện đo đồng tử trong hộp thử kính. Camera và bộ nhận diện là
 * của hộp thử kính (engine.js); ở đây chỉ nhận từng khung hình đã nhận diện.
 * Kết quả chỉ nằm trong bộ nhớ của hộp đang mở: không lưu, không gửi đi đâu.
 */

import { checkCard, IRIS_SPREAD_MM } from './calibration.js';
import { measureFrame } from './estimator.js';
import { assess, createEyeSampler, MESSAGES, MotionMeter } from './quality.js';
import { createMapping, PdOverlay } from './overlay.js';
import { PdSession, STATES } from './session.js';
import { median, robustSpread } from './smoothing.js';

export const DISCLAIMER = 'Kết quả đo bằng camera chỉ mang tính tham khảo. Vui lòng đo tại cửa hàng OPTIFA hoặc cơ sở chuyên môn trước khi sử dụng thông số để cắt tròng kính.';

/** Lỗi của cả phép đo: nguyên nhân và cách xử lý cụ thể. */
const ERRORS = {
  'not-enough': ['Chưa thu đủ khung hình đạt chuẩn', 'Mắt hoặc đầu chưa ổn định đủ lâu để lấy mẫu.', 'Giữ đầu yên, mở to mắt, nhìn thẳng vào camera và đủ sáng rồi đo lại.'],
  unstable: ['Số đo giữa các khung hình chưa ổn định', 'Các khung hình cho số đo chênh nhau nhiều nên chưa thể đưa ra kết quả đáng tin.', 'Tăng ánh sáng, lau ống kính, ngồi cách camera khoảng một cánh tay và giữ đầu yên hơn.'],
  implausible: ['Số đo nằm ngoài khoảng của người thật', 'Phép đo bị nhiễu nên đã bị loại thay vì hiển thị số sai.', 'Tháo kính (nếu đang đeo), nhìn thẳng vào camera rồi đo lại.'],
  timeout: ['Chưa đạt điều kiện đo', 'Hệ thống đã chờ gần một phút nhưng chưa thu được đủ khung hình đạt chuẩn.', 'Xem các nguyên nhân thường gặp bên dưới và xử lý, hoặc dùng cách đo với thẻ chuẩn.'],
  camera: ['Camera đã dừng', 'Phép đo bị hủy vì camera dừng hoặc bị ngắt.', 'Mở lại camera rồi đo lại.']
};

/** Nguyên nhân từng khung hình bị loại: [mô tả, cách xử lý]. */
const CAUSES = {
  'no-face': ['Không thấy khuôn mặt', 'Ngồi trước camera, mặt nằm trong khung hình và đủ sáng.'],
  'multi-face': ['Có nhiều hơn một người', 'Chỉ để một người trong khung hình.'],
  'too-far': ['Mặt quá xa camera', 'Lại gần hơn (khoảng 35–60 cm) để mống mắt đủ lớn.'],
  'too-close': ['Mặt quá gần camera', 'Ra xa một chút để thấy trọn khuôn mặt.'],
  'eye-cut': ['Mắt sát hoặc ra ngoài mép khung hình', 'Dịch mặt vào trong khung hình.'],
  'side-edge': ['Mặt sát cạnh khung hình', 'Dịch mặt về gần giữa hơn.'],
  'off-centre': ['Mặt lệch khỏi giữa khung hình', 'Dịch mặt về gần giữa hơn.'],
  yaw: ['Đầu đang quay sang bên', 'Quay mặt thẳng về phía camera.'],
  pitch: ['Đang cúi hoặc ngẩng đầu', 'Nâng camera ngang tầm mắt, giữ mặt thẳng.'],
  roll: ['Đầu đang nghiêng', 'Giữ đầu thẳng.'],
  gaze: ['Mắt không nhìn vào camera', 'Nhìn thẳng vào ống kính camera.'],
  'eyes-closed': ['Mắt nhắm hoặc nheo', 'Mở to mắt, tránh chớp liên tục.'],
  'eyes-unclear': ['Chưa nhìn rõ hai mắt', 'Không che mắt, bỏ kính, tránh tóc mái và lóa sáng.'],
  dark: ['Thiếu ánh sáng', 'Quay mặt về phía nguồn sáng, bật thêm đèn.'],
  blur: ['Hình mắt bị mờ', 'Giữ yên, lau ống kính và tăng ánh sáng.'],
  moving: ['Đầu hoặc máy đang chuyển động', 'Giữ đầu yên, tựa tay hoặc đặt máy lên giá.'],
  'low-quality': ['Chất lượng hình chưa đạt', 'Giữ yên, đủ sáng, nhìn thẳng vào camera.'],
  stalled: ['Camera không gửi hình', 'Kiểm tra camera, tắt ứng dụng khác đang dùng camera.']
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

const CHECKLIST = [
  ['face', 'Khuôn mặt đã nhận diện', 'Chưa thấy khuôn mặt'],
  ['eyes', 'Hai mắt đã nhận diện', 'Chưa thấy rõ hai mắt'],
  ['distance', 'Khoảng cách phù hợp', 'Khoảng cách chưa phù hợp'],
  ['pose', 'Tư thế phù hợp', 'Tư thế chưa phù hợp'],
  ['steady', 'Giữ đầu ổn định', 'Đầu đang chuyển động']
];
const CHECK_ICON = { ok: 'circle-check', warn: 'triangle-exclamation', bad: 'circle-xmark', unknown: 'circle' };
const CHECK_STATE_TEXT = { ok: 'Đạt', warn: 'Nên chỉnh', bad: 'Chưa đạt', unknown: 'Đang kiểm tra' };

const CARD_STEPS = [
  ['placed', 'Đã đặt đủ 4 góc'],
  ['shape', 'Hình chữ nhật hợp lệ'],
  ['tilt', 'Thẻ không nghiêng'],
  ['place', 'Thẻ nằm trên trán, không che mắt']
];
const CORNER_NAMES = ['trên bên trái', 'trên bên phải', 'dưới bên phải', 'dưới bên trái'];

const RING = 2 * Math.PI * 52;
const icon = name => `<i class="fa-solid fa-${name}" aria-hidden="true"></i>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const EYES_SVG = `
  <svg class="pd-eyes" viewBox="0 0 220 70" aria-hidden="true" focusable="false">
    <path class="pd-eyes__lid" d="M12 36c14-20 46-20 60 0-14 20-46 20-60 0zM148 36c14-20 46-20 60 0-14 20-46 20-60 0z"/>
    <circle class="pd-eyes__iris" cx="42" cy="36" r="11"/><circle class="pd-eyes__iris" cx="178" cy="36" r="11"/>
    <circle class="pd-eyes__pupil" cx="42" cy="36" r="4.5"/><circle class="pd-eyes__pupil" cx="178" cy="36" r="4.5"/>
    <path class="pd-eyes__line" d="M54 36h112M60 31l-6 5 6 5M160 31l6 5-6 5"/>
    <text class="pd-eyes__text" x="110" y="26" text-anchor="middle">PD</text>
  </svg>`;

const CARD_SVG = `
  <svg class="pd-cardhelp" viewBox="0 0 160 120" aria-hidden="true" focusable="false">
    <ellipse class="pd-cardhelp__head" cx="80" cy="66" rx="42" ry="50"/>
    <rect class="pd-cardhelp__card" x="48" y="20" width="64" height="40" rx="5"/>
    <path class="pd-cardhelp__eye" d="M52 72c7-9 19-9 26 0-7 9-19 9-26 0zM82 72c7-9 19-9 26 0-7 9-19 9-26 0z"/>
    <path class="pd-cardhelp__arrow" d="M80 14v-4M72 10h16"/>
  </svg>`;

export function createPdUI({ stage, panel, onStartCamera, onStopCamera, onExit, announce }) {
  const debugOn = (() => {
    try { return new URLSearchParams(window.location.search).get('pdDebug') === '1'; } catch { return false; }
  })();

  const layer = document.createElement('div');
  layer.className = 'vto-pd-stage';
  layer.hidden = true;
  layer.innerHTML = `
    <canvas class="vto-pd-overlay" aria-hidden="true"></canvas>
    <div class="pd-chip" data-tone="idle" hidden><span class="pd-chip__dot" aria-hidden="true"></span><span class="pd-chip__text"></span></div>
    <div class="vto-pd-hint" hidden>
      <p class="vto-pd-hint__text"></p>
      <span class="vto-pd-bar" hidden><span></span></span>
    </div>
    <div class="vto-pd-mark" hidden></div>`;
  // Đặt trước các thẻ trạng thái để lớp báo lỗi camera vẫn nằm trên
  stage.insertBefore(layer, stage.querySelector('.vto-chips'));

  const canvas = layer.querySelector('canvas');
  const chip = layer.querySelector('.pd-chip');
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
  let failure = null;        // { code, blockers, frames }
  let video = null;
  let frozen = null;
  let corners = null;
  let watchdog = 0;
  let copied = 0;
  let spoken = '';
  let lastMeasure = null;
  let lastFaces = 0;
  const frameTimes = [];

  panel.innerHTML = `
    <div class="pd-head">
      <p class="pd-head__eyebrow">${icon('eye')} OPTIFA SMART PD SCANNER</p>
      <h2 class="pd-head__title">Đo khoảng cách đồng tử</h2>
    </div>
    <div class="vto-pd__methods" role="group" aria-label="Cách đo">
      <button type="button" data-pd="method-camera" aria-pressed="true">Đo nhanh</button>
      <button type="button" data-pd="method-card" aria-pressed="false">Đo với thẻ chuẩn</button>
    </div>
    <div class="vto-pd__body"></div>
    ${debugOn ? '<pre class="pd-debug" data-pd-debug aria-label="Thông tin gỡ lỗi (chỉ lập trình viên)"></pre>' : ''}`;
  const body = panel.querySelector('.vto-pd__body');
  const debugBox = panel.querySelector('[data-pd-debug]');

  panel.addEventListener('click', onClick, { signal: events.signal });
  mark.addEventListener('click', onClick, { signal: events.signal });
  window.addEventListener('resize', () => {
    if (!active) return;
    if (!mark.hidden) layoutMark();
  }, { signal: events.signal });
  window.addEventListener('orientationchange', () => {
    if (active && !mark.hidden) setTimeout(layoutMark, 250);
  }, { signal: events.signal });

  const say = text => {
    if (!text || text === spoken) return;
    spoken = text;
    announce?.(text);
  };
  const setText = (el, text) => {
    if (el && el.textContent !== text) el.textContent = text;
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
    if (current.state === STATES.ERROR) failure = { code: current.error, blockers: current.blockers, frames: current.stats.frames };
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
    lastFaces = faces.length;
    frameTimes.push(time);
    if (frameTimes.length > 30) frameTimes.shift();

    if (session?.active) {
      const moving = measure ? motion.update(measure, time) : (motion.reset(), null);
      // Kiểm tra vị trí trong toạ độ video và vùng đang nhìn thấy (đã tính object-fit), không dùng toạ độ CSS
      const assessment = assess({
        faces: faces.length,
        measure,
        view: mapping.visible(),
        eyes: measure ? sampler(video, measure) : null,
        motion: moving
      });
      session.push({ frameId, ...assessment, measure }, time);
    }
    if (session?.state === STATES.MARKING) {
      overlay.clear();
      return;
    }
    const shown = session?.view(time);
    const tone = !session?.active ? (result ? 'ready' : 'idle') : shown.reason || shown.paused ? 'adjust' : 'ready';
    overlay.draw({ measure, mapping, tone, time, label: result ? `PD ≈ ${result.pdMm} mm` : 'PD', guide: camera === 'live' && !result });
  }

  /* ---------------------------------------------------------------- vẽ trạng thái */

  function paintBody(key, html) {
    if (body.dataset.key === key) return false;
    const focused = body.contains(document.activeElement);
    body.dataset.key = key;
    body.innerHTML = html;
    if (focused) (body.querySelector('button') || panel.querySelector('button'))?.focus({ preventScroll: true });
    return true;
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
      <li>Nhìn thẳng vào camera và giữ đầu tương đối ổn định. Không cần căn mặt thật chính giữa.</li>
    </ul>`);

  function resultHTML() {
    const card = result.method === 'card';
    const error = Math.round((IRIS_SPREAD_MM / 11.7) * result.pdMm);
    const seconds = result.durationMs ? ` Hoàn tất sau khoảng ${Math.max(1, Math.round(result.durationMs / 1000))} giây.` : '';
    return `
      <div class="vto-pd__result pd-result">
        <div class="pd-result__top">
          <span class="pd-result__badge" aria-hidden="true">${icon('check')}</span>
          <h3 class="pd-result__title">Đo đồng tử thành công</h3>
        </div>
        <p class="vto-pd__value"><strong data-pd-value>${result.pdMm}</strong> <span>mm</span></p>
        <p class="pd-result__lead">Khoảng cách đồng tử (PD) ước tính của bạn, đo khi mắt nhìn vào camera.</p>
        ${EYES_SVG}
        <p class="vto-pd__warning">${icon('circle-info')} <span>${DISCLAIMER}</span></p>
        <div class="vto-pd__actions">
          <button type="button" class="btn btn--navy" data-pd="start">${icon('rotate-right')} Đo lại</button>
          <button type="button" class="btn btn--outline" data-pd="copy">${icon('copy')} <span>Sao chép kết quả</span></button>
          <button type="button" class="btn btn--yellow vto-pd__wide" data-pd="exit">${icon('glasses')} Tiếp tục thử kính</button>
        </div>
        <dl class="vto-pd__facts">
          <div><dt>Phương pháp đo</dt><dd>${card ? 'Camera có hiệu chuẩn bằng thẻ' : 'Camera (theo cỡ mống mắt trung bình)'}</dd></div>
          <div><dt>Độ ổn định giữa các khung hình</dt><dd>${result.stability === 'high' ? 'Tốt' : 'Khá'} (không phải độ chính xác)</dd></div>
        </dl>
        <p class="vto-pd__note">${card
    ? 'Sai số còn phụ thuộc cách đặt thẻ và bốn góc đã đánh dấu.'
    : `Cỡ mống mắt mỗi người khác nhau nên số này có thể lệch khoảng ${error} mm hoặc hơn.`} PD khi nhìn xa thường lớn hơn khi nhìn gần vài mm.${seconds}</p>
      </div>`;
  }

  function errorHTML() {
    const [title, cause, fix] = ERRORS[failure.code] || ERRORS['not-enough'];
    const total = failure.frames || 0;
    const items = (failure.blockers || []).filter(b => CAUSES[b.reason]).map(b => {
      const share = total ? Math.round((b.count / total) * 100) : 0;
      const [what, how] = CAUSES[b.reason];
      return `<li><strong>${esc(what)}</strong>${share ? ` <span class="pd-fail__share">(${share}% số khung hình)</span>` : ''}<br>${esc(how)}</li>`;
    }).join('');
    return `
      <div class="pd-fail">
        <div class="pd-fail__top"><span class="pd-fail__badge" aria-hidden="true">${icon('triangle-exclamation')}</span>
          <h3 class="pd-fail__title">${esc(title)}</h3></div>
        <p class="vto-pd__error"><strong>Nguyên nhân:</strong> ${esc(cause)}<br><strong>Cách xử lý:</strong> ${esc(fix)}</p>
        ${items ? `<p class="pd-fail__label">Nguyên nhân thường gặp nhất trong lần đo này</p><ol class="pd-fail__list">${items}</ol>` : ''}
        <div class="vto-pd__actions">
          <button type="button" class="btn btn--navy" data-pd="${camera === 'live' ? 'start' : 'camera-on'}">${icon('rotate-right')} ${camera === 'live' ? 'Thử lại' : 'Mở lại camera'}</button>
          ${method === 'camera' ? `<button type="button" class="btn btn--outline" data-pd="method-card">${icon('credit-card')} Đo với thẻ chuẩn</button>` : ''}
          <button type="button" class="vto-pd__link" data-pd="exit">Về thử kính</button>
        </div>
      </div>`;
  }

  function runningHTML() {
    const card = method === 'card';
    return `
      <div class="pd-scan" data-phase="search">
        <div class="pd-ring" role="progressbar" aria-label="Tiến trình đo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
            <circle class="pd-ring__track" cx="60" cy="60" r="52"/>
            <circle class="pd-ring__bar" cx="60" cy="60" r="52" stroke-dasharray="${RING.toFixed(2)}" stroke-dashoffset="${RING.toFixed(2)}" transform="rotate(-90 60 60)"/>
          </svg>
          <span class="pd-ring__label"><strong data-pd-percent>0</strong><small>%</small></span>
        </div>
        <div class="pd-scan__text">
          <p class="pd-scan__title" data-pd-title></p>
          <p class="pd-scan__sub" data-pd-status></p>
        </div>
      </div>
      ${card ? `<div class="pd-cardhelp-wrap">${CARD_SVG}<p>Dùng thẻ trắng hoặc thẻ cỡ thẻ ATM <strong>không có thông tin cá nhân</strong>. Không dùng thẻ ngân hàng hay căn cước. Áp thẻ phẳng lên trán, ngay trên lông mày, không che mắt. Sau khi chụp, kéo 4 điểm vào 4 góc thẻ.</p></div>` : ''}
      <ul class="pd-checks" aria-label="Điều kiện đo">
        ${CHECKLIST.map(([key, label]) => `
          <li class="pd-check" data-check="${key}" data-state="unknown">
            <i class="fa-solid fa-circle" aria-hidden="true"></i>
            <span class="pd-check__text"><span class="pd-check__label">${label}</span><span class="pd-check__why" hidden></span></span>
            <span class="visually-hidden pd-check__state">Đang kiểm tra</span>
          </li>`).join('')}
      </ul>
      <div class="pd-slow" hidden>
        <p>${icon('lightbulb')} <span>Vẫn chưa đo được? Thử đổi tư thế hoặc ánh sáng, hoặc dùng cách đo với thẻ chuẩn.</span></p>
        <div class="vto-pd__actions">
          <button type="button" class="btn btn--outline" data-pd="start">${icon('rotate-right')} Thử lại</button>
          ${card ? '' : `<button type="button" class="btn btn--outline" data-pd="method-card">${icon('credit-card')} Đo với thẻ chuẩn</button>`}
        </div>
      </div>
      <div class="vto-pd__actions pd-run-actions">
        <button type="button" class="btn btn--outline" data-pd="cancel">Hủy đo</button>
        <button type="button" class="vto-pd__link" data-pd="camera-off">${icon('video-slash')} Tắt camera</button>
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
      paintBody(`error-${failure.code}-${(failure.blockers || []).map(b => b.reason).join('+')}-${camera}-${method}`, errorHTML());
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
    if (running && session.state !== STATES.MARKING) {
      paintBody(`run-${method}`, runningHTML());
      return;
    }
    if (running) {
      paintBody(`mark-${method}`, `
        <p class="vto-pd__status" data-pd-status></p>
        <ul class="pd-checks pd-checks--card" aria-label="Kiểm tra thẻ">
          ${CARD_STEPS.map(([key, label]) => `
            <li class="pd-check" data-step="${key}" data-state="unknown">
              <i class="fa-solid fa-circle" aria-hidden="true"></i>
              <span class="pd-check__text"><span class="pd-check__label">${label}</span><span class="pd-check__why" hidden></span></span>
            </li>`).join('')}
        </ul>
        <div class="vto-pd__actions"><button type="button" class="btn btn--outline" data-pd="cancel">Hủy đo</button></div>`);
      return;
    }
    paintBody(`ready-${method}`, `
      <p class="vto-pd__status" data-pd-status></p>
      ${tips()}
      <div class="vto-pd__actions">
        <button type="button" class="btn btn--navy" data-pd="start">${icon('ruler-horizontal')} Bắt đầu đo</button>
        <button type="button" class="vto-pd__link" data-pd="camera-off">${icon('video-slash')} Tắt camera</button>
      </div>`);
  }

  /** Chữ hiển thị theo trạng thái thật của phiên đo. */
  function phaseInfo(view) {
    const card = method === 'card';
    const faceOk = view.checks?.face === 'ok';
    const reasonText = view.reason ? MESSAGES[view.reason] : '';
    switch (view.state) {
      case STATES.ALIGNING:
        if (!faceOk) {
          const sub = view.reason === 'multi-face' ? MESSAGES['multi-face'] : 'Vui lòng nhìn thẳng về camera.';
          return { phase: 'search', chip: 'Đang nhận diện', tone: 'idle', title: 'Đang nhận diện khuôn mặt', sub, hint: view.reason === 'multi-face' ? sub : 'Đưa khuôn mặt vào khung hình và nhìn thẳng về camera.' };
        }
        if (view.reason) return { phase: 'search', chip: 'Đã thấy khuôn mặt', tone: 'idle', title: 'Đã thấy khuôn mặt', sub: reasonText, hint: reasonText };
        return { phase: 'search', chip: 'Đã nhận diện', tone: 'ready', title: 'Đã nhận diện', sub: 'Giữ nguyên tư thế, sắp bắt đầu đo.', hint: 'Giữ nguyên tư thế…' };
      case STATES.MEASURING: {
        const title = card ? 'Đang chụp ảnh hiệu chuẩn…' : 'Đang đo khoảng cách đồng tử...';
        const sub = view.tip ? MESSAGES[view.tip] : view.settling ? 'Đang chốt số đo ổn định…' : 'Giữ nguyên tư thế trong giây lát.';
        return { phase: 'measure', chip: 'Đang đo', tone: 'ready', title, sub, hint: view.tip ? MESSAGES[view.tip] : title };
      }
      case STATES.PAUSED: {
        const sub = `${reasonText || 'Đang chờ điều kiện phù hợp.'} Sẽ tự tiếp tục.`;
        return { phase: 'pause', chip: 'Tạm dừng', tone: 'pause', title: 'Tạm dừng đo', sub, hint: reasonText || 'Tạm dừng, đang chờ điều kiện phù hợp.' };
      }
      case STATES.PROCESSING:
        return { phase: 'measure', chip: 'Đang xử lý', tone: 'ready', title: 'Đang xử lý…', sub: '', hint: 'Đang xử lý…' };
      case STATES.MARKING:
        return { phase: 'mark', chip: 'Đánh dấu thẻ', tone: 'idle', title: '', sub: 'Kéo 4 điểm vào đúng 4 góc thẻ.', hint: '' };
      default:
        return null;
    }
  }

  function paintRun(view, info) {
    const scan = body.querySelector('.pd-scan');
    if (!scan) return;
    scan.dataset.phase = info.phase;
    const percent = Math.round(view.progress * 100);
    const ring = body.querySelector('.pd-ring');
    if (ring.getAttribute('aria-valuenow') !== String(percent)) {
      ring.setAttribute('aria-valuenow', String(percent));
      setText(body.querySelector('[data-pd-percent]'), String(percent));
      body.querySelector('.pd-ring__bar').setAttribute('stroke-dashoffset', (RING * (1 - view.progress)).toFixed(2));
    }
    setText(body.querySelector('[data-pd-title]'), info.title);
    setText(body.querySelector('[data-pd-status]'), info.sub);

    const checks = view.checks || {};
    const worst = (a, b) => ['bad', 'warn', 'unknown', 'ok'].find(s => s === a || s === b) || 'unknown';
    CHECKLIST.forEach(([key, label, badText]) => {
      const item = body.querySelector(`[data-check="${key}"]`);
      if (!item) return;
      let state = checks[key] || 'unknown';
      if (key === 'eyes') state = worst(state, checks.light || 'unknown');
      // Sau khi mất mặt, các mục khác chưa kiểm tra được thì để "đang kiểm tra" chứ không giả vờ đạt
      if (checks.face && checks.face !== 'ok' && key !== 'face') state = 'unknown';
      if (item.dataset.state !== state) {
        item.dataset.state = state;
        item.querySelector('i').className = `fa-solid fa-${CHECK_ICON[state]}`;
        setText(item.querySelector('.pd-check__state'), CHECK_STATE_TEXT[state]);
      }
      // Mục chưa đạt thì đổi nhãn sang câu phủ định, tránh vừa ghi "đã nhận diện" vừa báo lỗi
      setText(item.querySelector('.pd-check__label'), state === 'bad' ? badText : label);
      const why = item.querySelector('.pd-check__why');
      const code = view.reason || view.tip;
      const mine = code && isCheckOf(key, code);
      const text = state === 'bad' || state === 'warn' ? (mine ? MESSAGES[code] : '') : '';
      why.hidden = !text;
      setText(why, text);
    });

    const slow = body.querySelector('.pd-slow');
    if (slow) slow.hidden = !view.slow;
  }

  // Một mục checklist chỉ hiện lời hướng dẫn khi lý do hiện tại thuộc đúng nhóm của nó
  const GROUPS = {
    face: ['no-face', 'multi-face', 'stalled'],
    eyes: ['eye-cut', 'eyes-closed', 'eyes-unclear', 'dark', 'blur', 'low-quality'],
    distance: ['too-far', 'too-close', 'closer', 'off-centre', 'side-edge'],
    pose: ['yaw', 'pitch', 'roll', 'gaze'],
    steady: ['moving']
  };
  function isCheckOf(key, reason) {
    return GROUPS[key]?.includes(reason);
  }

  function paint() {
    if (!active) return;
    paintPanel();

    const now = performance.now();
    const view = session?.view(now);
    const state = view?.state;
    const info = view ? phaseInfo(view) : null;
    let text = info?.hint || '';
    if (state === STATES.COMPLETED || (!session?.active && result)) text = 'Đo hoàn tất.';
    else if (failure) text = 'Không thể đo.';
    else if (camera === 'live' && !session) text = 'Bấm “Bắt đầu đo” khi sẵn sàng.';

    if (info && session?.active) paintRun(view, info);
    if (state === STATES.MARKING) setText(body.querySelector('[data-pd-status]'), info.sub);
    if (!info && camera === 'live') setText(body.querySelector('[data-pd-status]'), text);

    // Trên khung camera: trạng thái ở góc trên, hướng dẫn ở đáy
    const running = Boolean(session?.active);
    const showChip = camera === 'live' && (running || result);
    chip.hidden = !showChip || state === STATES.MARKING;
    const chipText = result && !running ? 'Hoàn tất' : info?.chip || '';
    chip.dataset.tone = result && !running ? 'done' : info?.tone || 'idle';
    setText(chip.querySelector('.pd-chip__text'), chipText);

    hint.hidden = camera !== 'live' || state === STATES.MARKING || !text;
    hint.dataset.tone = running ? (view.reason || view.paused ? 'adjust' : 'ready') : result ? 'ready' : 'idle';
    setText(hint.querySelector('.vto-pd-hint__text'), text);
    const measuring = state === STATES.MEASURING || state === STATES.PAUSED;
    const bar = hint.querySelector('.vto-pd-bar');
    bar.hidden = !measuring;
    bar.firstElementChild.style.width = `${Math.round((measuring ? view.progress : 0) * 100)}%`;

    say(result && !running ? `Đo hoàn tất. PD ước tính ${result.pdMm} milimét.` : info ? (info.phase === 'pause' ? info.sub : info.title || info.sub) : text);
  }

  /* ---------------------------------------------------------------- gỡ lỗi (chỉ lập trình viên) */

  function paintDebug() {
    if (!debugBox) return;
    const s = session;
    const fps = frameTimes.length > 3 ? ((frameTimes.length - 1) * 1000) / (frameTimes[frameTimes.length - 1] - frameTimes[0]) : 0;
    const m = lastMeasure;
    const f = n => (Number.isFinite(n) ? n.toFixed(1) : '–');
    const pdList = s?.samples.map(x => x.pdMm) || [];
    const reasons = s ? Object.entries(s.stats.byReason).sort((a, b) => b[1] - a[1]).slice(0, 6) : [];
    const lines = [
      `FPS ${f(fps)}   khuôn mặt ${lastFaces}   trạng thái ${s?.state || '–'}   thời gian ${s?.active ? f((performance.now() - s.alignAt) / 1000) : '–'} s`,
      m ? `tâm mống mắt P (${f(m.right.x)}, ${f(m.right.y)})  T (${f(m.left.x)}, ${f(m.left.y)})  px` : 'tâm mống mắt –',
      m ? `mống mắt P ${f(m.irisRightPx)} / T ${f(m.irisLeftPx)} px   cách nhau ${f(m.sepPx)} px (đã bù ${f(m.sepCorrectedPx)})` : 'mống mắt –',
      m ? `yaw ${f(m.euler.yaw)}  pitch ${f(m.euler.pitch)}  roll ${f(m.euler.roll)}  gaze ${f(m.gaze * 100)}%  mở mắt ${f(m.openRight * 100)}/${f(m.openLeft * 100)}%` : 'tư thế –',
      m ? `PD khung hiện tại ${f(m.pdMm)} mm` : 'PD khung hiện tại –',
      s ? `mẫu trong cửa sổ ${s.samples.length}/${s.needed}   đạt ${s.stats.accepted}   bị loại ${s.stats.rejected} (điểm thấp ${s.stats.lowScore})   tạm dừng ${s.pauses}   bỏ mẫu cũ ${s.resets}` : '',
      pdList.length > 2 ? `PD mẫu: trung vị ${f(median(pdList))}  dao động ${f(robustSpread(pdList))} mm  mười hai mẫu cuối ${pdList.slice(-12).map(v => v.toFixed(1)).join(' ')}` : 'PD mẫu –',
      s?.latest ? `tổng hợp: ${s.latest.ok ? 'đạt' : s.latest.reason} PD ${f(s.latest.pdMm)} giữ ${s.latest.kept}/${s.latest.total} sai số chuẩn ${f(s.latest.stdErr)} lệch ${f(s.latest.drift)} mm` : 'tổng hợp –',
      reasons.length ? `lý do loại: ${reasons.map(([k, v]) => `${k} ${v}`).join(', ')}` : 'lý do loại –',
      result ? `kết quả ${result.pdMm} mm, ${result.method}, ${result.frames} mẫu, ${f((result.durationMs || 0) / 1000)} s` : ''
    ].filter(Boolean);
    debugBox.textContent = lines.join('\n');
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
    paintCardChecks();
    mark.querySelector('.vto-pd-handle').focus({ preventScroll: true });
  }

  /** Kiểm tra trực tiếp khi kéo: dùng đúng hàm của phép đo, không đoán. */
  function paintCardChecks() {
    if (!corners || !session?.card) return;
    const moved = corners.filter(c => c.moved).length;
    const check = moved === 4 ? checkCard(corners.map(({ x, y }) => ({ x, y })), session.card.eyes) : null;
    const reason = check && !check.ok ? check.reason : null;
    const states = {
      placed: moved === 4 ? 'ok' : 'bad',
      shape: moved < 4 ? 'unknown' : ['corners', 'shape', 'small', 'aspect'].includes(reason) ? 'bad' : 'ok',
      tilt: moved < 4 ? 'unknown' : reason === 'tilted' ? 'bad' : ['corners', 'shape', 'small'].includes(reason) ? 'unknown' : 'ok',
      place: moved < 4 ? 'unknown' : ['covers-eyes', 'position'].includes(reason) ? 'bad' : ['corners', 'shape', 'small', 'tilted', 'aspect'].includes(reason) ? 'unknown' : 'ok'
    };
    const why = { placed: `Còn ${4 - moved} góc chưa chỉnh.`, shape: CARD_ERRORS[reason] || '', tilt: CARD_ERRORS.tilted, place: CARD_ERRORS[reason] || '' };
    body.querySelectorAll('[data-step]').forEach(item => {
      const key = item.dataset.step;
      const state = states[key];
      if (item.dataset.state !== state) {
        item.dataset.state = state;
        item.querySelector('i').className = `fa-solid fa-${CHECK_ICON[state]}`;
      }
      const el = item.querySelector('.pd-check__why');
      el.hidden = state !== 'bad';
      setText(el, state === 'bad' ? why[key] : '');
    });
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
    paintCardChecks();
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
    restarts: session?.resets || 0,
    pauses: session?.pauses || 0,
    stats: session ? { ...session.stats, byReason: { ...session.stats.byReason } } : null,
    view: session ? session.view(performance.now()) : null,
    method,
    camera,
    result,
    failure,
    measure: lastMeasure,
    points: overlay.points || null,
    frame: overlay.frame || null,
    card: session?.card || null,
    corners: corners ? corners.map(c => ({ ...c })) : null
  });

  return {
    activate() {
      if (active) return;
      active = true;
      layer.hidden = false;
      failure = null;
      spoken = '';
      watchdog = setInterval(() => {
        if (session?.active) {
          const now = performance.now();
          session.tick(now);
          if (session.reason === 'stalled') overlay.clear();
          paint();
        }
        paintDebug();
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
      chip.hidden = true;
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
        if (interrupted && next === 'error') failure = { code: 'camera', blockers: [], frames: 0 };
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

