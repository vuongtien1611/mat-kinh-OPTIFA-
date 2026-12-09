/**
 * OPTIFA - TRY-ON UI (js/tryon/app.js)
 * Hộp thử kính: camera hoặc ảnh của người dùng, thông tin sản phẩm, đổi mẫu, chụp ảnh.
 * Nhận diện khuôn mặt và vẽ kính do engine.js đảm nhiệm; cấu hình sản phẩm ở config.js.
 * Chế độ "Đo đồng tử (PD)" nằm ở pd/ và chỉ được nạp khi người dùng bấm vào.
 */

const BADGES = {
  '2d': 'Chế độ 2D: ảnh kính bám theo khuôn mặt, chưa phải mô hình 3D',
  '3d': 'Mô hình 3D'
};

const PRIVACY = 'Hình ảnh chỉ xử lý trên thiết bị của bạn: không ghi âm, không tải lên.';

const LOADING = {
  library: 'Đang tải công cụ thử kính…',
  model: 'Đang tải bộ nhận diện khuôn mặt…',
  camera: 'Đang mở camera…'
};

const ERRORS = {
  denied: ['Chưa có quyền dùng camera', 'OPTIFA cần quyền truy cập camera để bạn có thể trải nghiệm tính năng thử kính trực tuyến. Vui lòng cấp quyền camera trong trình duyệt để tiếp tục.'],
  notfound: ['Không tìm thấy camera', 'Thiết bị chưa có camera hoặc camera chưa được kết nối. Hãy kiểm tra rồi thử lại, hoặc dùng ảnh của bạn.'],
  busy: ['Camera đang bận', 'Camera đang được ứng dụng khác sử dụng. Hãy đóng ứng dụng đó (Zoom, Meet, máy ảnh…) rồi thử lại.'],
  unsupported: ['Trình duyệt chưa hỗ trợ', 'Trình duyệt này chưa đủ tính năng để thử kính trực tuyến. Hãy dùng Chrome, Edge, Safari hoặc Firefox bản mới.'],
  insecure: ['Kết nối chưa an toàn', 'Camera chỉ hoạt động qua HTTPS hoặc http://localhost. Hãy mở website bằng Live Server hoặc qua HTTPS.'],
  network: ['Lỗi kết nối mạng', 'Không tải được dữ liệu thử kính. Hãy kiểm tra kết nối mạng rồi thử lại.'],
  webgl: ['Không khởi tạo được đồ họa', 'Thiết bị hoặc trình duyệt không dùng được WebGL. Hãy bật tăng tốc phần cứng hoặc thử trình duyệt khác.'],
  model: ['Không tải được dữ liệu', 'Không tải được mô hình cần cho thử kính. Hãy thử lại sau ít phút.'],
  'camera-lost': ['Mất kết nối camera', 'Camera vừa bị ngắt. Hãy kiểm tra thiết bị rồi thử lại.'],
  unknown: ['Chưa mở được thử kính', 'Đã xảy ra lỗi khi chạy thử kính. Hãy thử lại.']
};

// Những lỗi mà dùng ảnh có sẵn vẫn là một lối đi
const PHOTO_FALLBACK = ['denied', 'notfound', 'busy', 'insecure', 'unsupported', 'camera-lost', 'unknown'];
// Lỗi chỉ thuộc về camera: bỏ qua khi người dùng đã chuyển sang ảnh
const CAMERA_ONLY = ['denied', 'notfound', 'busy', 'insecure', 'camera-lost'];

const GUIDANCE = [
  'Đưa khuôn mặt vào giữa khung hình',
  'Đảm bảo đủ ánh sáng',
  'Không che mắt',
  'Đứng ở khoảng cách phù hợp'
];

const icon = name => `<i class="fa-solid fa-${name}" aria-hidden="true"></i>`;
const esc = value => MV.esc(value);

function loadStyle(root, query, name) {
  if (document.querySelector(`link[data-vto-css="${name}"]`)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `${root}css/${name}.css${query}`;
    link.dataset.vtoCss = name;
    link.onload = () => resolve();
    link.onerror = () => {
      link.remove();
      reject(new Error(`Không tải được css/${name}.css`));
    };
    document.head.appendChild(link);
  });
}

export async function load({ root, query = '' }) {
  const [config, engine] = await Promise.all([
    import(`./config.js${query}`),
    import(`./engine.js${query}`),
    loadStyle(root, query, 'tryon'),
    loadStyle(root, query, 'pd-measurement')
  ]);
  return createApp(root, config, engine, query);
}

function createApp(root, config, engine, query) {
  let view = null;
  let clearTimer = null;

  const resolveAsset = path => new URL(path, root).href;
  const entryFor = id => config.getTryOn(id) || null;
  const supportedProducts = () => Object.keys(config.TRYON_PRODUCTS)
    .map(Number)
    .filter(entryFor)
    .map(id => ProductManager.find(id))
    .filter(Boolean);

  /* ---------------------------------------------------------------- Mở / đóng */
  function open(productId, { opener } = {}) {
    const product = ProductManager.find(productId);
    if (!product) {
      Cart.showToast('Không tìm thấy sản phẩm để thử.', 'error');
      return;
    }
    if (view) {
      setMode(view, 'tryon');
      select(view, product);
      return;
    }

    const overlay = document.getElementById('tryOnModal');
    const content = document.getElementById('tryOnContent');
    if (!overlay || !content) return;
    const container = overlay.querySelector('.modal-container');

    clearTimeout(clearTimer);
    overlay.classList.add('vto-modal');
    container.classList.remove('modal-container--medium');
    container.classList.add('modal-container--tryon');
    container.scrollTop = 0;

    // Mẫu cùng loại với sản phẩm đang xem đứng trước
    const list = supportedProducts()
      .sort((a, b) => (b.category === product.category) - (a.category === product.category));
    content.innerHTML = template(list);

    const $ = selector => content.querySelector(selector);
    const v = {
      overlay, container, content, opener, list,
      stage: $('.vto-stage'), media: $('.vto-media'), chips: $('.vto-chips'), sheet: $('.vto-sheet'),
      cover: $('.vto-cover'), guideShape: $('.vto-guide'), live: $('[data-vto-live]'), file: $('[data-vto-file]'),
      product: null, entry: null,
      phase: 'idle',        // idle | starting | live | photo | off | error
      source: 'camera',     // camera | photo
      error: null, loading: null, face: null, slow: false, waiting: false,
      ready: false,         // engine đã sẵn sàng nhận diện
      pending: false,       // đang tải ảnh / mô hình kính
      glassError: null, note: '', guide: true,
      session: null, sessionPromise: null, token: 0, run: 0, glassSeq: 0,
      video: null, canvas: null, photo: null, photoUrl: null,
      mode: 'tryon',        // tryon | pd (đo đồng tử)
      pd: null, returnToPhoto: false,
      timers: {}, events: new AbortController()
    };
    view = v;

    const options = { signal: v.events.signal };
    content.addEventListener('click', event => onClick(v, event), options);
    v.file.addEventListener('change', () => {
      const file = v.file.files?.[0];
      v.file.value = '';
      if (file) choosePhoto(v, file);
    }, options);
    overlay.addEventListener('modaltoggle', event => { if (!event.detail.open) close(); }, options);
    document.addEventListener('keydown', event => trapFocus(v, event), options);
    window.addEventListener('pagehide', () => close(), options);

    mountMedia(v);
    ProductManager.setModal('tryOnModal', true);
    select(v, product);
    // Chờ hộp thoại hiện ra rồi mới đưa tiêu điểm vào
    v.timers.focus = setTimeout(() => {
      if (view === v && !v.container.contains(document.activeElement)) closeButton(v)?.focus({ preventScroll: true });
    }, 60);
  }

  function close() {
    const v = view;
    if (!v) return;
    view = null;
    v.events.abort();
    Object.values(v.timers).forEach(clearTimeout);
    v.pd?.destroy();
    v.pd = null;
    disposeSession(v);
    if (v.photoUrl) URL.revokeObjectURL(v.photoUrl);
    if (v.overlay.classList.contains('active')) ProductManager.setModal('tryOnModal', false);
    if (v.opener?.isConnected && v.opener !== document.body) v.opener.focus({ preventScroll: true });
    // Giữ nội dung trong lúc hộp thoại mờ đi rồi mới dọn
    clearTimer = setTimeout(() => { v.content.innerHTML = ''; }, 320);
  }

  const closeButton = v => v.container.querySelector('.btn-close-modal');

  function trapFocus(v, event) {
    if (event.key !== 'Tab' || view !== v) return;
    const items = [...v.container.querySelectorAll('button:not([disabled]), a[href], input:not([tabindex="-1"])')]
      .filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const inside = v.container.contains(document.activeElement);
    if (event.shiftKey && (!inside || document.activeElement === first)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ---------------------------------------------------------------- Khung dựng sẵn */
  function template(list) {
    return `
      <div class="vto">
        <div class="vto-stage" data-source="camera" data-mirrored="true">
          <div class="vto-media"></div>
          <svg class="vto-guide" viewBox="0 0 200 260" preserveAspectRatio="xMidYMid meet" aria-hidden="true" hidden>
            <ellipse cx="100" cy="130" rx="74" ry="104"/>
            <path d="M48 108h30M122 108h30"/>
          </svg>
          <div class="vto-chips"></div>
          <div class="vto-sheet" hidden></div>
          <div class="vto-cover" hidden></div>
          <div class="vto-flash" aria-hidden="true"></div>
        </div>

        <div class="vto-panel">
          <div class="vto-modes" role="group" aria-label="Chọn chế độ">
            <button type="button" class="vto-mode" data-vto="mode-tryon" aria-pressed="true">${icon('glasses')} <span>Thử kính</span></button>
            <button type="button" class="vto-mode" data-vto="mode-pd" aria-pressed="false">${icon('ruler-horizontal')} <span>Đo đồng tử (PD)</span></button>
          </div>
          <div class="vto-pd" hidden></div>
          <p class="vto-badge" data-vto-badge></p>
          <div class="vto-info">
            <h2 class="vto-name" data-vto-name></h2>
            <p class="vto-sku">SKU: <strong data-vto-sku></strong></p>
            <p class="vto-price"><strong data-vto-price></strong> <s data-vto-old></s></p>
            <p class="vto-color">Màu: <strong data-vto-colorname></strong></p>
          </div>
          <div class="vto-colors" role="group" aria-label="Chọn màu"></div>
          <div class="vto-picker"${list.length ? '' : ' hidden'}>
            <p class="vto-picker__title" id="vtoPickerTitle">Đổi mẫu kính (${list.length})</p>
            <ul class="vto-strip" aria-labelledby="vtoPickerTitle">
              ${list.map(p => `
                <li>
                  <button type="button" class="vto-item" data-vto-product="${p.id}" aria-pressed="false" aria-label="${esc(p.title)}, ${esc(p.price_formatted)}" title="${esc(p.title)}">
                    <img src="${esc(MV.asset(p.image_local))}" alt="" loading="lazy" decoding="async" width="480" height="480">
                    <span>${esc(p.price_formatted)}</span>
                  </button>
                </li>`).join('')}
            </ul>
          </div>
          <div class="vto-tools" role="group" aria-label="Công cụ thử kính">
            <button type="button" class="vto-tool" data-vto="capture">${icon('camera')}<span>Chụp ảnh</span></button>
            <button type="button" class="vto-tool" data-vto="guide" aria-pressed="true">${icon('expand')}<span>Khung mặt</span></button>
            <button type="button" class="vto-tool" data-vto="photo">${icon('image')}<span>Dùng ảnh của bạn</span></button>
            <button type="button" class="vto-tool" data-vto="power">${icon('video-slash')}<span>Tắt camera</span></button>
          </div>
          <div class="vto-buy">
            <button type="button" class="btn btn--navy vto-cart" data-vto="cart">${icon('bag-shopping')} <span>Thêm vào giỏ</span></button>
            <a class="btn btn--outline vto-detail" data-vto="detail">Xem chi tiết</a>
          </div>
          <p class="vto-privacy">${icon('shield-halved')} ${PRIVACY}</p>
        </div>

        <input type="file" accept="image/*" class="visually-hidden" tabindex="-1" aria-hidden="true" data-vto-file>
        <p class="visually-hidden" role="status" aria-live="polite" data-vto-live></p>
      </div>`;
  }

  /* ---------------------------------------------------------------- Sản phẩm */
  function select(v, product) {
    v.product = product;
    v.entry = entryFor(product.id);
    v.glassError = null;
    v.pending = false;
    v.glassSeq += 1;
    renderInfo(v);

    if (!v.entry) {
      // Không có ảnh phù hợp: bỏ kính cũ, không vẽ kính sai
      v.session?.setProduct(null)?.catch(() => {});
    } else if (v.phase === 'idle') {
      startCamera(v);
      return;
    } else if (v.session) {
      applyProduct(v);
      return;
    }
    render(v);
  }

  function renderInfo(v) {
    const p = v.product;
    const $ = selector => v.content.querySelector(selector);
    $('[data-vto-name]').textContent = p.title;
    $('[data-vto-sku]').textContent = p.sku;
    $('[data-vto-price]').textContent = p.price_formatted;
    $('[data-vto-price]').classList.toggle('is-sale', Boolean(p.old_price_formatted));
    $('[data-vto-old]').textContent = p.old_price_formatted || '';
    $('[data-vto-colorname]').textContent = p.color || 'Tiêu chuẩn';

    const badge = $('[data-vto-badge]');
    const mode = v.entry ? v.entry.mode : 'none';
    badge.dataset.mode = mode;
    badge.textContent = BADGES[mode] || 'Mẫu này chưa hỗ trợ thử kính';

    const detail = $('[data-vto="detail"]');
    detail.href = ProductManager.detailLink(p);
    detail.dataset.view = p.id;

    const family = ProductManager.siblings(p);
    const colors = $('.vto-colors');
    colors.hidden = family.length < 2;
    const key = family.map(s => s.id).join(',');
    if (colors.dataset.key !== key) {
      colors.dataset.key = key;
      colors.innerHTML = family.map(s => {
        const label = `Màu ${s.color || 'Tiêu chuẩn'} (${s.sku})${entryFor(s.id) ? '' : ', chưa thử được'}`;
        return `
          <button type="button" class="vto-swatch${entryFor(s.id) ? '' : ' is-unavailable'}" data-vto-product="${s.id}" aria-label="${esc(label)}" title="${esc(label)}">
            <span style="--swatch:${ProductManager.swatchColor(s.color)}"></span>
          </button>`;
      }).join('');
    }

    v.content.querySelectorAll('[data-vto-product]').forEach(button => {
      button.setAttribute('aria-pressed', String(Number(button.dataset.vtoProduct) === p.id));
    });

    // Cuộn riêng dải mẫu / dải màu tới mục đang chọn, không cuộn cả trang
    [$('.vto-strip'), colors].forEach(scroller => {
      const item = scroller?.querySelector('[aria-pressed="true"]');
      if (!item) return;
      const box = scroller.getBoundingClientRect();
      const at = item.getBoundingClientRect();
      if (at.left < box.left || at.right > box.right) scroller.scrollLeft += at.left - box.left - (box.width - at.width) / 2;
      if (at.top < box.top || at.bottom > box.bottom) scroller.scrollTop += at.top - box.top - 4;
    });

    resetCartButton(v);
  }

  function suggestions(v) {
    const p = v.product;
    const score = s => (s.category === p.category ? 4 : 0) + (s.brand === p.brand ? 2 : 0) + (s.shape === p.shape ? 1 : 0);
    return v.list.filter(s => s.id !== p.id).sort((a, b) => score(b) - score(a)).slice(0, 4);
  }

  function unsupportedHTML(v) {
    const reason = config.TRYON_UNSUPPORTED?.[v.product.id] || 'Sản phẩm này chưa có hình ảnh phù hợp để ướm lên khuôn mặt.';
    const others = suggestions(v);
    return `
      <p class="vto-title">Mẫu này chưa hỗ trợ thử kính trực tuyến</p>
      <p>${esc(reason)}</p>
      ${others.length ? `
        <p class="vto-sub">Bạn có thể thử các mẫu sau:</p>
        <ul class="vto-suggest">
          ${others.map(s => `
            <li><button type="button" data-vto-product="${s.id}">
              <img src="${esc(MV.asset(s.image_local))}" alt="" width="48" height="48">
              <span>${esc(s.title)}</span>
            </button></li>`).join('')}
        </ul>` : '<p class="vto-sub">Hiện chưa có mẫu nào khác để thử.</p>'}`;
  }

  /* ---------------------------------------------------------------- Phiên engine */
  function mountMedia(v) {
    v.media.innerHTML = `
      <video class="vto-video" playsinline muted autoplay aria-label="Hình ảnh từ camera"></video>
      <img class="vto-photo" alt="Ảnh bạn đã chọn" hidden>
      <canvas class="vto-canvas" aria-hidden="true"></canvas>`;
    v.video = v.media.querySelector('video');
    v.video.muted = true;
    v.photo = v.media.querySelector('img');
    v.canvas = v.media.querySelector('canvas');
  }

  function showMedia(v, source) {
    v.source = source;
    v.stage.dataset.source = source;
    v.stage.dataset.mirrored = String(source === 'camera');
    v.video.hidden = source === 'photo';
    v.photo.hidden = source !== 'photo';
  }

  function ensureSession(v) {
    if (v.session) return Promise.resolve(v.session);
    if (v.sessionPromise) return v.sessionPromise;
    const token = ++v.token;
    mountMedia(v);
    showMedia(v, v.source);
    const current = () => view === v && token === v.token;
    v.sessionPromise = Promise.resolve(engine.createTryOnSession({
      video: v.video,
      canvas: v.canvas,
      resolveAsset,
      onStatus: status => { if (current()) onStatus(v, status); }
    })).then(session => {
      // Hộp đã đóng trong lúc khởi tạo: dừng ngay
      if (!current()) {
        session?.stop();
        return null;
      }
      v.session = session;
      if (v.mode === 'pd') attachPd(v);
      return session;
    }).finally(() => {
      if (token === v.token) v.sessionPromise = null;
    });
    return v.sessionPromise;
  }

  function disposeSession(v) {
    v.token += 1;
    v.sessionPromise = null;
    const session = v.session;
    v.session = null;
    v.ready = false;
    try {
      session?.stop();
    } catch (error) {
      console.warn('Không dừng được phiên thử kính:', error);
    }
    // Lớp bảo vệ thứ hai: không để track nào còn chạy
    const video = v.video;
    video?.srcObject?.getTracks?.().forEach(track => track.stop());
    if (video) video.srcObject = null;
  }

  function resetState(v) {
    v.error = null;
    v.face = null;
    v.slow = false;
    v.waiting = false;
    v.ready = false;
    v.note = '';
    v.glassError = null;
    v.pending = false;
    clearTimeout(v.timers.waiting);
  }

  async function startCamera(v) {
    // Luôn bắt đầu bằng phiên mới: canvas và camera sạch
    disposeSession(v);
    resetState(v);
    const run = ++v.run;
    const alive = () => view === v && run === v.run;
    v.phase = 'starting';
    v.source = 'camera';
    v.loading = 'library';
    v.timers.waiting = setTimeout(() => {
      if (!alive()) return;
      v.waiting = true;
      render(v);
    }, 15000);
    render(v);

    try {
      const session = await ensureSession(v);
      if (!session || !alive()) return;
      showMedia(v, 'camera');
      const started = session.startCamera();
      if (v.entry) applyProduct(v);
      await started;
      if (!alive()) return;
      if (v.phase === 'starting') v.phase = 'live';
      v.ready = true;
      v.loading = null;
      syncMirror(v);
      render(v);
    } catch (error) {
      if (alive()) fail(v, error?.code, error);
    }
  }

  async function choosePhoto(v, file) {
    if (!file.type.startsWith('image/')) {
      flashNote(v, 'Vui lòng chọn một tệp ảnh.');
      return;
    }
    const url = URL.createObjectURL(file);
    const probe = new Image();
    probe.src = url;
    try {
      await probe.decode();
    } catch {
      URL.revokeObjectURL(url);
      if (view === v) flashNote(v, 'Không đọc được ảnh này. Hãy chọn ảnh JPG hoặc PNG khác.');
      return;
    }
    if (view !== v) {
      URL.revokeObjectURL(url);
      return;
    }
    if (v.photoUrl) URL.revokeObjectURL(v.photoUrl);
    v.photoUrl = url;
    runPhoto(v);
  }

  async function runPhoto(v) {
    if (v.phase === 'error') disposeSession(v);
    resetState(v);
    const run = ++v.run;
    const alive = () => view === v && run === v.run;
    v.phase = 'photo';
    v.source = 'photo';
    v.loading = null;
    render(v);

    try {
      const ready = ensureSession(v);
      showMedia(v, 'photo');
      v.photo.src = v.photoUrl;
      const session = await ready;
      if (!session || !alive()) return;
      await v.photo.decode();
      if (!alive()) return;
      const analysed = session.usePhoto(v.photo);
      if (v.entry) applyProduct(v);
      await analysed;
      if (!alive()) return;
      v.ready = true;
      v.loading = null;
      render(v);
    } catch (error) {
      if (alive()) fail(v, error?.code, error);
    }
  }

  function applyProduct(v) {
    const session = v.session;
    if (!session) {
      render(v);
      return;
    }
    const entry = v.entry;
    const seq = ++v.glassSeq;
    v.pending = Boolean(entry);
    v.glassError = null;
    const current = () => view === v && seq === v.glassSeq && session === v.session;
    session.setProduct(entry).then(() => {
      if (!current()) return;
      v.pending = false;
      render(v);
    }).catch(error => {
      if (!current()) return;
      console.warn('Không tải được kính:', error);
      v.pending = false;
      v.glassError = error?.code || (entry?.mode === '3d' ? 'model' : 'network');
      render(v);
    });
    render(v);
  }

  function syncMirror(v) {
    if (v.source !== 'camera') return;
    v.stage.dataset.mirrored = String(v.session?.getInfo?.().mirrored !== false);
  }

  function onStatus(v, status) {
    switch (status.type) {
      case 'loading':
        // Việc tải kính được theo dõi qua lời hứa của setProduct
        if (status.code !== 'glasses') v.loading = status.code;
        break;
      case 'camera-ready':
        if (v.source !== 'camera') return;
        v.phase = 'live';
        v.error = null;
        v.waiting = false;
        clearTimeout(v.timers.waiting);
        syncMirror(v);
        break;
      case 'tracking':
      case 'no-face':
      case 'multi-face':
        v.face = status.type;
        v.ready = true;
        v.loading = null;
        break;
      case 'photo-ready':
        if (v.source !== 'photo') return;
        v.phase = 'photo';
        v.ready = true;
        v.loading = null;
        if (v.face !== 'multi-face') v.face = 'tracking';
        break;
      case 'slow':
        v.slow = true;
        clearTimeout(v.timers.slow);
        v.timers.slow = setTimeout(() => {
          v.slow = false;
          if (view === v) render(v);
        }, 8000);
        break;
      case 'error': {
        const code = status.code || 'unknown';
        if (v.source === 'photo' && CAMERA_ONLY.includes(code)) return;
        if (code === 'network' || code === 'model') {
          // Đang tải kính: lời hứa của setProduct / startCamera cho biết chính xác phần nào hỏng
          if (v.pending) return;
          // Đang nhận diện bình thường: chỉ hỏng phần kính, camera vẫn chạy
          if (v.ready) {
            v.glassError = code;
            break;
          }
        }
        fail(v, code, status.message);
        return;
      }
      default:
        return;
    }
    render(v);
  }

  function fail(v, code, detail) {
    if (detail) console.warn('Thử kính gặp lỗi:', code || 'unknown', detail.message || detail);
    v.run += 1;
    v.glassSeq += 1;
    resetState(v);
    v.phase = 'error';
    v.loading = null;
    v.error = ERRORS[code] ? code : 'unknown';
    render(v);
    // Có lỗi thì tắt hẳn camera; "Thử lại" sẽ mở phiên mới
    queueMicrotask(() => { if (view === v && v.phase === 'error') disposeSession(v); });
  }

  function stopCamera(v) {
    v.run += 1;
    v.glassSeq += 1;
    disposeSession(v);
    resetState(v);
    v.phase = 'off';
    v.loading = null;
    mountMedia(v);
    showMedia(v, 'camera');
    render(v);
  }

  /* ---------------------------------------------------------------- Đo đồng tử */
  function attachPd(v) {
    v.session?.setGlassesVisible(false);
    v.session?.setFrameListener(data => v.pd?.frame(data));
  }

  const pdCamera = v => {
    if (v.phase === 'error') return 'error';
    if (v.source !== 'camera') return 'off';
    if (v.phase === 'starting' || (v.phase === 'live' && !v.ready)) return 'starting';
    return v.phase === 'live' ? 'live' : 'off';
  };

  async function setMode(v, mode) {
    if (v.mode === mode) return;
    v.mode = mode;
    const frame = v.content.querySelector('.vto');
    frame.classList.toggle('is-pd', mode === 'pd');
    v.content.querySelector('.vto-pd').hidden = mode !== 'pd';
    v.content.querySelectorAll('.vto-mode').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.vto === `mode-${mode}`));
    });

    if (mode === 'tryon') {
      v.pd?.deactivate();
      v.session?.setFrameListener(null);
      v.session?.setGlassesVisible(true);
      // Trước khi đo đang thử trên ảnh thì trở lại đúng ảnh đó (và tắt camera)
      if (v.returnToPhoto && v.source === 'camera' && v.photoUrl) runPhoto(v);
      else render(v);
      v.returnToPhoto = false;
      return;
    }

    v.returnToPhoto = v.source === 'photo' && Boolean(v.photoUrl);
    render(v);
    if (!v.pd) {
      let module;
      try {
        module = await import(`./pd/ui.js${query}`);
      } catch (error) {
        console.warn('Không tải được chức năng đo đồng tử:', error);
        if (view !== v) return;
        setMode(v, 'tryon');
        flashNote(v, 'Chưa tải được chức năng đo đồng tử. Hãy kiểm tra mạng rồi thử lại.');
        return;
      }
      if (view !== v || v.pd) return;
      v.pd = module.createPdUI({
        stage: v.stage,
        panel: v.content.querySelector('.vto-pd'),
        onStartCamera: () => startCamera(v),
        onStopCamera: () => stopCamera(v),
        onExit: () => {
          setMode(v, 'tryon');
          v.content.querySelector('[data-vto="mode-tryon"]').focus({ preventScroll: true });
        },
        announce: text => { if (view === v) v.live.textContent = text; }
      });
    }
    if (view !== v || v.mode !== 'pd') return;
    attachPd(v);
    v.pd.setCamera(pdCamera(v));
    v.pd.activate();
  }

  /* ---------------------------------------------------------------- Thao tác */
  function onClick(v, event) {
    const pick = event.target.closest('[data-vto-product]');
    if (pick) {
      const product = ProductManager.find(pick.dataset.vtoProduct);
      if (product && product.id !== v.product.id) select(v, product);
      return;
    }
    const control = event.target.closest('[data-vto]');
    if (!control || control.disabled) return;

    switch (control.dataset.vto) {
      case 'mode-tryon':
        setMode(v, 'tryon');
        break;
      case 'mode-pd':
        setMode(v, 'pd');
        break;
      case 'start':
        startCamera(v);
        break;
      case 'retry':
        if (v.source === 'photo' && v.photoUrl) runPhoto(v);
        else startCamera(v);
        break;
      case 'retry-glasses':
        applyProduct(v);
        break;
      case 'power':
        if (v.phase === 'live' || v.phase === 'starting') stopCamera(v);
        else startCamera(v);
        break;
      case 'photo':
        v.file.click();
        break;
      case 'guide':
        v.guide = !v.guide;
        render(v);
        break;
      case 'capture':
        capture(v);
        break;
      case 'cart':
        addToCart(v);
        break;
      case 'dismiss-slow':
        v.slow = false;
        render(v);
        break;
      case 'close':
        close();
        break;
      case 'detail': {
        const onSamePage = document.body.dataset.page === 'product-detail'
          && Number(new URLSearchParams(window.location.search).get('id')) === v.product.id;
        if (onSamePage) event.preventDefault();
        // Tắt camera trước khi rời trang
        close();
        break;
      }
      default:
    }
  }

  function flashNote(v, text) {
    v.note = text;
    clearTimeout(v.timers.note);
    v.timers.note = setTimeout(() => {
      v.note = '';
      if (view === v) render(v);
    }, 4000);
    render(v);
  }

  async function capture(v) {
    if (!v.session) return;
    try {
      const blob = await v.session.capture();
      if (view !== v) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `optifa-thu-kinh-${v.product.sku.replace(/[^\w-]+/g, '-')}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      v.stage.classList.remove('is-flash');
      void v.stage.offsetWidth;
      v.stage.classList.add('is-flash');
      flashNote(v, 'Đã lưu ảnh vào máy của bạn.');
    } catch (error) {
      console.warn('Không chụp được ảnh:', error);
      if (view === v) flashNote(v, 'Chưa chụp được ảnh. Hãy thử lại.');
    }
  }

  function resetCartButton(v) {
    clearTimeout(v.timers.cart);
    const button = v.content.querySelector('.vto-cart');
    button.classList.remove('is-done');
    button.querySelector('i').className = 'fa-solid fa-bag-shopping';
    button.querySelector('span').textContent = 'Thêm vào giỏ';
  }

  function addToCart(v) {
    // Báo ngay trên nút thay cho thông báo nổi để không che khuôn mặt
    Cart.addItem(v.product, 1, null, { silent: true });
    const button = v.content.querySelector('.vto-cart');
    button.classList.add('is-done');
    button.querySelector('i').className = 'fa-solid fa-check';
    button.querySelector('span').textContent = 'Đã thêm vào giỏ';
    v.live.textContent = `Đã thêm ${v.product.title} vào giỏ hàng.`;
    clearTimeout(v.timers.cart);
    v.timers.cart = setTimeout(() => { if (view === v) resetCartButton(v); }, 2200);
  }

  /* ---------------------------------------------------------------- Vẽ trạng thái */
  // Chỉ dựng lại khi nội dung đổi để không mất tiêu điểm bàn phím
  function paint(v, element, key, html) {
    if (element.dataset.key === key) return;
    const focused = element.contains(document.activeElement);
    element.dataset.key = key;
    element.innerHTML = html;
    element.hidden = !key;
    if (focused) (element.querySelector('button') || closeButton(v))?.focus({ preventScroll: true });
  }

  function coverContent(v) {
    if (v.phase === 'starting') {
      const code = LOADING[v.loading] ? v.loading : 'library';
      return [`loading-${code}-${v.waiting}`, `
        <div class="vto-card">
          <span class="vto-spinner" aria-hidden="true"></span>
          <p class="vto-title">${LOADING[code]}</p>
          ${code === 'camera' ? '<p>Nếu trình duyệt hỏi, hãy chọn “Cho phép”.</p>' : '<p>Lần đầu có thể mất vài giây.</p>'}
          ${v.waiting ? `<p>Mạng hoặc thiết bị đang chậm. Bạn có thể chờ thêm hoặc thử lại.</p>
          <div class="vto-card__actions"><button type="button" class="btn btn--yellow" data-vto="retry">Thử lại</button></div>` : ''}
          <p class="vto-fine">${PRIVACY}</p>
        </div>`, LOADING[code]];
    }
    if (v.phase === 'error') {
      const [title, message] = ERRORS[v.error];
      const photo = v.entry && (v.source === 'photo' || PHOTO_FALLBACK.includes(v.error));
      return [`error-${v.error}-${v.source}-${Boolean(v.entry)}`, `
        <div class="vto-card">
          <span class="vto-icon">${icon(v.error === 'network' ? 'wifi' : 'triangle-exclamation')}</span>
          <p class="vto-title">${title}</p>
          <p>${message}</p>
          <div class="vto-card__actions">
            <button type="button" class="btn btn--yellow" data-vto="retry">${icon('rotate-right')} Thử lại</button>
            ${photo ? `<button type="button" class="btn vto-ghost" data-vto="photo">${icon('image')} ${v.source === 'photo' ? 'Chọn ảnh khác' : 'Dùng ảnh của bạn'}</button>` : ''}
            ${v.source === 'photo' ? `<button type="button" class="btn vto-ghost" data-vto="start">${icon('video')} Dùng camera</button>` : ''}
          </div>
        </div>`, `${title}. ${message}`];
    }
    if (v.phase === 'off') {
      return [`off-${Boolean(v.entry)}-${v.product.id}`, v.entry ? `
        <div class="vto-card">
          <span class="vto-icon">${icon('video-slash')}</span>
          <p class="vto-title">Camera đã tắt</p>
          <p>Mở lại camera hoặc chọn một ảnh chụp chính diện để tiếp tục thử kính.</p>
          <div class="vto-card__actions">
            <button type="button" class="btn btn--yellow" data-vto="start">${icon('video')} Mở lại camera</button>
            <button type="button" class="btn vto-ghost" data-vto="photo">${icon('image')} Dùng ảnh của bạn</button>
            <button type="button" class="btn vto-ghost" data-vto="close">Đóng</button>
          </div>
        </div>` : `<div class="vto-card">${unsupportedHTML(v)}</div>`,
      v.entry ? 'Camera đã tắt.' : 'Mẫu này chưa hỗ trợ thử kính trực tuyến.'];
    }
    if (v.phase === 'idle' && !v.entry) {
      return [`unsupported-${v.product.id}`, `<div class="vto-card">${unsupportedHTML(v)}</div>`, 'Mẫu này chưa hỗ trợ thử kính trực tuyến.'];
    }
    return ['', '', ''];
  }

  function sheetContent(v) {
    if (v.phase !== 'live' && v.phase !== 'photo') return ['', '', ''];
    if (!v.entry) return [`unsupported-${v.product.id}`, unsupportedHTML(v), 'Mẫu này chưa hỗ trợ thử kính trực tuyến.'];
    if (v.face !== 'no-face') return ['', '', ''];
    if (v.source === 'photo') {
      const text = 'Không tìm thấy khuôn mặt trong ảnh. Hãy chọn ảnh chụp chính diện, rõ mặt, đủ sáng.';
      return ['noface-photo', `
        <p class="vto-title">Chưa nhận ra khuôn mặt</p>
        <p>${text}</p>
        <div class="vto-card__actions"><button type="button" class="btn btn--yellow" data-vto="photo">${icon('image')} Chọn ảnh khác</button></div>`, text];
    }
    return ['noface', `
      <p class="vto-title">Chưa thấy khuôn mặt</p>
      <ul class="vto-tips">${GUIDANCE.map(tip => `<li>${icon('circle-check')} ${tip}</li>`).join('')}</ul>`,
    `Chưa thấy khuôn mặt. ${GUIDANCE.join('. ')}.`];
  }

  function chipList(v) {
    const chips = [];
    if (v.phase === 'live' || v.phase === 'photo') {
      if (v.source === 'photo') chips.push({ id: 'photo', text: 'Đang thử trên ảnh của bạn' });
      if (!v.ready && v.face === null) {
        chips.push({ id: 'prepare', busy: true, text: LOADING[v.loading] || (v.source === 'photo' ? 'Đang phân tích ảnh…' : 'Đang chuẩn bị nhận diện…') });
      } else if (v.entry && v.pending) {
        chips.push({ id: 'glasses', busy: true, text: 'Đang tải gọng kính…' });
      } else if (v.entry && v.phase === 'live' && v.face === null) {
        chips.push({ id: 'search', busy: true, text: 'Đang tìm khuôn mặt…' });
      }
      // Cảnh báo quan trọng đứng trước
      const warnings = [];
      if (v.entry && v.glassError) {
        warnings.push({
          id: `glass-${v.glassError}`, warn: true, action: ['retry-glasses', 'Thử lại'],
          text: v.entry.mode === '3d' ? 'Chưa tải được mô hình kính này.' : 'Chưa tải được ảnh kính này.'
        });
      }
      if (v.face === 'multi-face') warnings.push({ id: 'multi', warn: true, text: 'Có nhiều khuôn mặt: nên để một người trong khung hình.' });
      if (v.slow) warnings.push({ id: 'slow', warn: true, action: ['dismiss-slow', 'Đã hiểu'], text: 'Thiết bị xử lý hơi chậm, kính có thể bị trễ.' });
      chips.unshift(...warnings);
    }
    if (v.note) chips.unshift({ id: `note-${v.note}`, text: v.note });
    // Tối đa hai thẻ cùng lúc để không che khuôn mặt
    return chips.slice(0, 2);
  }

  // Đo đồng tử chỉ làm trên camera trực tiếp, không phụ thuộc mẫu kính đang chọn
  function pdCoverContent(v) {
    if (v.phase === 'starting' || v.phase === 'error') return coverContent({ ...v, entry: null });
    if (v.phase === 'live') return ['', '', ''];
    return ['pd-camera', `
      <div class="vto-card">
        <span class="vto-icon">${icon('video')}</span>
        <p class="vto-title">Đo đồng tử cần camera trực tiếp</p>
        <p>Mở camera để đo khoảng cách giữa hai đồng tử. Hình ảnh chỉ xử lý trên thiết bị của bạn.</p>
        <div class="vto-card__actions">
          <button type="button" class="btn btn--yellow" data-vto="start">${icon('video')} Mở camera</button>
        </div>
      </div>`, 'Đo đồng tử cần camera trực tiếp.'];
  }

  function render(v) {
    if (view !== v) return;
    const pd = v.mode === 'pd';
    const [coverKey, coverHTML, coverSay] = pd ? pdCoverContent(v) : coverContent(v);
    const [sheetKey, sheetHTML, sheetSay] = pd ? ['', '', ''] : sheetContent(v);
    // Khi đo, hướng dẫn khuôn mặt và tình trạng kính do phần đo tự lo
    const chips = chipList(v).filter(c => !pd || ['prepare', 'slow'].includes(c.id) || c.id.startsWith('note-'));

    paint(v, v.cover, coverKey, coverHTML);
    paint(v, v.sheet, sheetKey, sheetHTML);
    paint(v, v.chips, chips.map(c => c.id + c.text).join('|'), chips.map(c => `
      <div class="vto-chip${c.warn ? ' is-warn' : ''}">
        ${c.busy ? '<span class="vto-spinner vto-spinner--small" aria-hidden="true"></span>' : ''}
        <span>${esc(c.text)}</span>
        ${c.action ? `<button type="button" data-vto="${c.action[0]}">${c.action[1]}</button>` : ''}
      </div>`).join(''));

    v.stage.dataset.phase = v.phase;
    v.stage.dataset.face = v.face || '';
    v.guideShape.toggleAttribute('hidden', !(!pd && v.guide && v.phase === 'live' && v.source === 'camera' && v.entry));

    const running = v.phase === 'live' || v.phase === 'photo';
    const tool = name => v.content.querySelector(`.vto-tool[data-vto="${name}"]`);
    tool('capture').disabled = !(running && v.entry && v.ready && !v.pending && !v.glassError);
    tool('guide').disabled = v.source === 'photo' || !v.entry;
    tool('guide').setAttribute('aria-pressed', String(v.guide));
    tool('photo').disabled = !v.entry;

    const power = tool('power');
    const on = v.phase === 'live' || v.phase === 'starting';
    power.disabled = !on && !v.entry;
    if (power.dataset.on !== String(on)) {
      power.dataset.on = String(on);
      power.querySelector('i').className = `fa-solid ${on ? 'fa-video-slash' : 'fa-video'}`;
      power.querySelector('span').textContent = on ? 'Tắt camera' : 'Mở camera';
    }

    const spoken = coverSay || sheetSay || chips.map(c => c.text).join(' ')
      || (pd || v.face !== 'tracking' || !v.entry ? '' : v.source === 'photo' ? 'Đã đặt kính lên ảnh của bạn.' : 'Đã nhận diện khuôn mặt. Kính đang bám theo.');
    if (v.spoken !== spoken) {
      v.spoken = spoken;
      if (spoken || !pd) v.live.textContent = spoken;
    }
    v.pd?.setCamera(pdCamera(v));
  }

  return { open, close };
}
