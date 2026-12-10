/* Trang nghiệm thu nội bộ: xem model 3D sản phẩm ID 56 và đối chiếu với ảnh thật. */
import { setupStage, applyPhotoCamera, fitDistance, THREE_BASE } from '../tools/eyewear-studio/stage.js';

const MODEL_DIR = '../assets/models3d/rb3717v-54/';
const CDN = 'https://product.hstatic.net/200000689681/product/';
const PHOTOS = [
  { view: '0', label: 'Góc nghiêng', file: 'rayban__29__50bccd9a105b4a428ab921098300c051.png' },
  { view: null, label: 'Gập càng', file: '1_643b284cdd80406cb4d9b6cde83b476a.png' },
  { view: '2', label: 'Chính diện', file: '2_97f44042a7f045d586a19f8fbd312917.png' },
  { view: '3', label: 'Phía sau', file: '3_4d3f857930824ff5a56ea036fef00399.png' },
  { view: '4', label: 'Cạnh bên', file: '4_d385dda09696438192cb4817ef1e74a4.png' },
  { view: '5', label: 'Nghiêng còn lại', file: '5_b8ddcf3cb19642bfa2e2dd2c6b03b608.png' }
];
const COMPARISONS = [
  ['front', 'Chính diện'], ['angle45', 'Góc nghiêng'], ['side', 'Cạnh bên'], ['back', 'Phía sau'], ['angle45-other', 'Nghiêng còn lại']
];
/* [góc phương vị, góc ngẩng] tính bằng độ */
const VIEWS = { front: [0, 0], side: [90, 0], angle45: [45, 14], top: [0, 89.5], back: [180, 8], start: [30, 14] };

const $ = id => document.getElementById(id);
const stageBox = $('stage');
const status = $('status');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const getJson = async url => {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
};

/* ------------------------------------------------------------ ảnh sản phẩm */
let current = 2;
const photo = $('photo');
function showPhoto(index) {
  current = index;
  const item = PHOTOS[index];
  photo.src = CDN + item.file;
  photo.alt = `Ảnh sản phẩm ID 56 – ${item.label}`;
  $('match').disabled = !item.view;
  $('match-note').textContent = item.view ? '' : 'Ảnh gập càng không được giải góc chụp nên không đặt trùng được.';
  [...$('thumbs').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
}
PHOTOS.forEach((item, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.title = item.label;
  button.setAttribute('aria-label', item.label);
  button.innerHTML = `<img src="${CDN + item.file}" alt="" loading="lazy">`;
  button.addEventListener('click', () => {
    showPhoto(index);
    if (window.viewer?.matching) window.viewer.matchPhoto(item.view);
  });
  $('thumbs').append(button);
});
showPhoto(current);

/* ------------------------------------------------------------ ảnh đối chiếu */
function showComparison(slug) {
  $('compare-pair').src = `compare/compare-${slug}.jpg`;
  $('compare-overlay').src = `compare/overlay-${slug}.jpg`;
  [...$('compare-tabs').children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.slug === slug)));
}
COMPARISONS.forEach(([slug, label]) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.slug = slug;
  button.textContent = label;
  button.addEventListener('click', () => showComparison(slug));
  $('compare-tabs').append(button);
});
showComparison('front');

getJson('compare/metrics.json').then(metrics => {
  const number = v => String(v).replace('.', ',');
  $('metrics').innerHTML = COMPARISONS.map(([slug, label]) => {
    const m = metrics[slug]?.modelEdgeToPhoto;
    return m ? `<tr><th scope="row">${label}</th><td>${number(m.median)} px</td><td>${number(m.mean)} px</td><td>${number(m.p95)} px</td><td>${number(m.within3px)}%</td></tr>` : '';
  }).join('');
}).catch(() => { $('metrics').innerHTML = '<tr><td colspan="5">Chưa có số đo. Chạy compare.py.</td></tr>'; });

/* ------------------------------------------------------------ thông số */
const rows = (id, list) => {
  $(id).innerHTML = list.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('');
};
const mm = v => `${String(v).replace('.', ',')} mm`;

getJson(`${MODEL_DIR}meta.json`).then(meta => {
  const s = meta.sizeMm;
  rows('sizes', [
    ['Rộng tròng <em>(chưa xác nhận)</em>', mm(s.lensWidth)],
    ['Cầu kính <em>(chưa xác nhận)</em>', mm(s.bridge)],
    ['Dài càng <em>(chưa xác nhận)</em>', mm(s.temple)],
    ['Cao tròng <em>(ước lượng)</em>', mm(s.lensHeight)],
    ['Rộng mặt trước <em>(ước lượng)</em>', mm(s.frontWidth)]
  ]);
  const p = meta.parameters;
  rows('params', [
    ['Trạng thái', meta.status === 'draft' ? 'Bản nháp' : meta.status],
    ['Tam giác', meta.stats.triangles.toLocaleString('vi-VN')],
    ['Đỉnh', meta.stats.vertices.toLocaleString('vi-VN')],
    ['Dung lượng GLB', `${(meta.stats.bytes / 1024).toFixed(0)} KB`],
    ['Khoảng cách hai tâm tròng', mm(meta.measurements.lensCentreDistanceMm)],
    ['Viền (rộng × sâu)', `${mm(p.rim.widthMm)} × ${mm(p.rim.depthMm)}`],
    ['Bán kính cong mặt tròng', mm(p.front.curveRadiusMm)],
    ['Góc ôm mặt', `${String(p.front.wrapDeg).replace('.', ',')}°`],
    ['Đơn vị', '1 đơn vị = 1 mm']
  ]);
  $('notes').innerHTML = meta.notes.map(n => `<li>${n}</li>`).join('');
}).catch(error => rows('sizes', [['Lỗi đọc meta.json', error.message]]));

/* ------------------------------------------------------------ khung 3D */
async function startViewer() {
  const [THREE, { GLTFLoader }, { OrbitControls }, { RoomEnvironment }] = await Promise.all([
    import(`${THREE_BASE}/+esm`),
    import(`${THREE_BASE}/examples/jsm/loaders/GLTFLoader.js/+esm`),
    import(`${THREE_BASE}/examples/jsm/controls/OrbitControls.js/+esm`),
    import(`${THREE_BASE}/examples/jsm/environments/RoomEnvironment.js/+esm`)
  ]);
  const solved = await getJson('../tools/eyewear-studio/specs/rb3717v.cameras.json');

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Model 3D gọng kính. Kéo để xoay, cuộn hoặc chụm hai ngón để phóng to. Phím mũi tên để xoay.');
  canvas.tabIndex = 0;

  const scene = setupStage(THREE, RoomEnvironment, renderer, new THREE.Scene());
  const camera = new THREE.PerspectiveCamera(24, 1, 5, 4000);
  const model = (await new GLTFLoader().loadAsync(`${MODEL_DIR}model.glb`, event => {
    if (event.total) status.textContent = `Đang tải model… ${Math.round((event.loaded / event.total) * 100)}%`;
  })).scene;
  scene.add(model);

  const sphere = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
  stageBox.prepend(canvas);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(sphere.center);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.enablePan = false;
  controls.autoRotateSpeed = 2.4;

  let needsRender = true;
  let transition = null;
  let matching = null;
  let touched = false;
  const invalidate = () => { needsRender = true; };
  controls.addEventListener('change', invalidate);

  /* khoảng cách vừa khung, đổi theo tỉ lệ khung */
  const baseDistance = () => fitDistance(camera, sphere.radius, camera.aspect < 1 ? 1.0 : 0.84);
  const clampDistance = d => Math.min(controls.maxDistance, Math.max(controls.minDistance, d));

  const spherical = (azimuth, elevation, distance) => new THREE.Spherical(distance, Math.max(0.001, ((90 - elevation) * Math.PI) / 180), (azimuth * Math.PI) / 180);
  const place = s => {
    camera.position.setFromSpherical(s).add(controls.target);
    camera.lookAt(controls.target);
    invalidate();
  };
  const currentSpherical = () => new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));

  function goTo(azimuth, elevation, distance = baseDistance(), instant = reduceMotion) {
    leaveMatch(false);
    const from = currentSpherical();
    const to = spherical(azimuth, elevation, distance);
    // đi theo cung ngắn nhất
    while (to.theta - from.theta > Math.PI) to.theta -= Math.PI * 2;
    while (to.theta - from.theta < -Math.PI) to.theta += Math.PI * 2;
    if (instant) { transition = null; place(to); controls.update(); return; }
    transition = { from, to, start: performance.now(), duration: 520 };
  }

  function setAutoRotate(on) {
    if (on) leaveMatch(true);
    controls.autoRotate = on;
    $('auto').setAttribute('aria-pressed', String(on));
    invalidate();
  }

  /* ----- đặt trùng góc ảnh chụp ----- */
  const ghost = $('ghost');
  function applyMatch() {
    applyPhotoCamera(THREE, camera, solved.cameras[matching], solved.f, solved.imageSize);
    const aspect = stageBox.clientWidth / stageBox.clientHeight;
    const square = (camera.fov * Math.PI) / 180;
    camera.aspect = aspect;
    // ảnh vuông phải nằm trọn trong khung
    if (aspect < 1) camera.fov = (2 * Math.atan(Math.tan(square / 2) / aspect) * 180) / Math.PI;
    camera.updateProjectionMatrix();
    invalidate();
  }
  function matchPhoto(view) {
    if (!view) { leaveMatch(true); return; }
    setAutoRotate(false);
    transition = null;
    matching = view;
    ghost.src = CDN + PHOTOS.find(p => p.view === view).file;
    ghost.hidden = false;
    $('ghost-control').hidden = false;
    applyMatch();
  }
  function leaveMatch(keepPosition) {
    if (!matching) return;
    matching = null;
    ghost.hidden = true;
    $('ghost-control').hidden = true;
    camera.fov = 24;
    camera.updateProjectionMatrix();
    if (keepPosition) {
      const s = currentSpherical();
      s.radius = baseDistance();
      place(s);
      controls.update();
    }
  }

  function resize() {
    const width = stageBox.clientWidth;
    const height = stageBox.clientHeight;
    if (!width || !height) return;
    const before = camera.position.distanceTo(controls.target) / baseDistance();
    renderer.setSize(width, height, false);
    if (matching) { applyMatch(); return; }
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const base = baseDistance();
    controls.minDistance = base * 0.35;
    controls.maxDistance = base * 2.2;
    const s = currentSpherical();
    s.radius = clampDistance(base * (touched ? before : 1));
    place(s);
  }
  camera.aspect = stageBox.clientWidth / stageBox.clientHeight;
  camera.updateProjectionMatrix();
  controls.minDistance = baseDistance() * 0.35;
  controls.maxDistance = baseDistance() * 2.2;
  place(spherical(...VIEWS.start, baseDistance()));
  resize();
  new ResizeObserver(resize).observe(stageBox);

  /* ----- tương tác ----- */
  const userTakesOver = () => {
    touched = true;
    transition = null;
    leaveMatch(true);
  };
  // bắt trước OrbitControls để thoát chế độ trùng ảnh rồi mới xoay
  stageBox.addEventListener('pointerdown', e => { if (e.target === canvas) userTakesOver(); }, true);
  stageBox.addEventListener('wheel', e => { if (e.target === canvas) userTakesOver(); }, { capture: true, passive: true });

  const zoom = factor => {
    touched = true;
    leaveMatch(true);
    const s = currentSpherical();
    s.radius = clampDistance(s.radius * factor);
    transition = null;
    place(s);
    controls.update();
  };

  canvas.addEventListener('keydown', e => {
    const step = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key];
    if (step) {
      e.preventDefault();
      userTakesOver();
      const s = currentSpherical();
      s.theta += (step[0] * Math.PI) / 180;
      s.phi = Math.min(Math.PI - 0.01, Math.max(0.01, s.phi - (step[1] * Math.PI) / 180));
      place(s);
      controls.update();
    } else if (e.key === '+' || e.key === '=') zoom(0.85);
    else if (e.key === '-') zoom(1.18);
  });

  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
    setAutoRotate(false);
    goTo(...VIEWS[button.dataset.view]);
  }));
  $('auto').addEventListener('click', () => setAutoRotate(!controls.autoRotate));
  $('reset').addEventListener('click', () => {
    setAutoRotate(false);
    touched = false;
    goTo(...VIEWS.start);
  });
  $('zoom-in').addEventListener('click', () => zoom(0.82));
  $('zoom-out').addEventListener('click', () => zoom(1.22));
  $('match').addEventListener('click', () => {
    matchPhoto(PHOTOS[current].view);
    stageBox.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
  });
  $('ghost-opacity').addEventListener('input', e => { ghost.style.opacity = e.target.value / 100; });
  ghost.style.opacity = $('ghost-opacity').value / 100;

  /* ----- toàn màn hình (iPhone không có Fullscreen API: dùng lớp phủ CSS) ----- */
  const panel = $('viewer');
  const fullButton = $('fullscreen');
  const syncFull = () => {
    const on = document.fullscreenElement === panel || panel.classList.contains('is-expanded');
    fullButton.setAttribute('aria-pressed', String(on));
    fullButton.textContent = on ? 'Thoát toàn màn hình' : 'Toàn màn hình';
  };
  const expand = on => {
    panel.classList.toggle('is-expanded', on);
    document.body.classList.toggle('no-scroll', on);
    syncFull();
  };
  fullButton.addEventListener('click', async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (panel.classList.contains('is-expanded')) expand(false);
    else if (panel.requestFullscreen) await panel.requestFullscreen().catch(() => expand(true));
    else expand(true);
  });
  document.addEventListener('fullscreenchange', syncFull);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && panel.classList.contains('is-expanded')) expand(false); });

  /* ----- vòng vẽ: chỉ vẽ khi có thay đổi ----- */
  const fps = $('fps');
  let frames = 0;
  let fpsStart = 0;
  let lastDrawn = 0;
  renderer.setAnimationLoop(now => {
    if (transition) {
      const t = Math.min(1, (now - transition.start) / transition.duration);
      const k = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      const { from, to } = transition;
      place(new THREE.Spherical(
        from.radius + (to.radius - from.radius) * k,
        from.phi + (to.phi - from.phi) * k,
        from.theta + (to.theta - from.theta) * k
      ));
      if (t === 1) { transition = null; controls.update(); }
    } else if (!matching) {
      controls.update();
    }
    if (!needsRender) return;
    needsRender = false;
    renderer.render(scene, camera);

    // FPS chỉ có nghĩa khi đang chuyển động liên tục
    if (now - lastDrawn > 250) { frames = 0; fpsStart = now; }
    lastDrawn = now;
    frames += 1;
    if (now - fpsStart >= 1000) {
      const value = Math.round(((frames - 1) * 1000) / (now - fpsStart));
      fps.textContent = `${value} khung hình/giây khi xoay`;
      window.viewer.fps = value;
      frames = 1;
      fpsStart = now;
    }
  });

  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    status.hidden = false;
    status.textContent = 'Trình duyệt vừa thu hồi bộ nhớ đồ hoạ. Tải lại trang để xem tiếp.';
  });

  status.hidden = true;
  stageBox.classList.add('is-ready');
  document.querySelectorAll('.toolbar button').forEach(b => { b.disabled = false; });
  window.viewer = {
    ready: true,
    fps: 0,
    get matching() { return matching; },
    matchPhoto,
    state: () => {
      const s = currentSpherical();
      return {
        azimuth: (s.theta * 180) / Math.PI,
        elevation: 90 - (s.phi * 180) / Math.PI,
        distance: s.radius,
        autoRotate: controls.autoRotate,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles
      };
    },
    sample: () => {
      renderer.render(scene, camera);
      return canvas.toDataURL('image/png');
    }
  };
}

if (location.protocol === 'file:') {
  status.textContent = 'Trang này cần chạy qua máy chủ (ví dụ Live Server), không mở trực tiếp bằng file.';
} else {
  startViewer().catch(error => {
    console.error(error);
    status.textContent = 'Không hiển thị được model 3D trên trình duyệt này. Ảnh bên dưới là ảnh dựng sẵn.';
    stageBox.classList.add('is-failed');
  });
}
