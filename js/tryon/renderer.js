/**
 * Three.js overlay: draws only the glasses (transparent background) with a camera
 * that matches the MediaPipe face geometry camera. Scene units are canonical mm.
 */

import { TryOnError } from './camera.js';
import { download, loadModule } from './tracker.js';
import { ANCHOR, CAMERA_FOV_DEG } from './pose.js';

const THREE_VERSION = '0.160.0';
// The "+esm" build is the exact module GLTFLoader imports, so there is only one Three.js instance.
const THREE_URL = `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/+esm`;
const GLTF_URL = `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/examples/jsm/loaders/GLTFLoader.js/+esm`;

const HEAD_HALF_WIDTH = 72;    // occluder half width at eye level
const WRAP_MM = 7;             // how far the ends of a flat 2D front are bent back
const TEXTURE_MAX_WIDTH = 1024;

/* Head cross-sections in canonical mm: [y, halfWidth, frontZ, backZ]. */
const HEAD_RINGS = [
  [118, 6, -12, -48], [104, 46, 18, -105], [82, 66, 40, -128], [57, 72, 49, -138],
  [40, 72, 46, -138], [26, 72, 44, -136], [4, 73, 45, -128], [-30, 68, 49, -104],
  [-60, 56, 47, -80], [-92, 30, 40, -45], [-106, 5, 24, 0]
];
const HEAD_MID_Z = -30;

/* Nose wedge: [y, halfWidthAtBase, ridgeZ]. It stays inside the bridge gap of a frame. */
const NOSE_RINGS = [[19, 7, 52], [10, 9, 63], [0, 12, 69], [-9, 14, 73], [-17, 13, 58]];
const NOSE_BASE_Z = 38;

/* Where the ears are: temple tips and ear hooks disappear behind these pads. */
const EAR = { x: 78, y: 8, z: -49, radius: [8, 28, 17] };

/* Contexts released by dispose(), so that the same canvas can be used again. */
const releasedContexts = new WeakMap();

const nextEvent = (target, name, timeoutMs) => new Promise(resolve => {
  const done = () => { target.removeEventListener(name, done); clearTimeout(timer); resolve(); };
  const timer = setTimeout(done, timeoutMs);
  target.addEventListener(name, done);
});

async function reviveContext(canvas) {
  const released = releasedContexts.get(canvas);
  if (!released) return;
  releasedContexts.delete(canvas);
  await released.lost;
  const restored = nextEvent(canvas, 'webglcontextrestored', 1000);
  try { released.extension.restoreContext(); } catch (_) { return; }
  await restored;
}

function buildLoft(THREE, rings, segments, pointAt) {
  const positions = [];
  const indices = [];
  rings.forEach(ring => {
    for (let i = 0; i < segments; i += 1) positions.push(...pointAt(ring, i / segments));
  });
  const centre = r => {
    const ring = positions.slice(r * segments * 3, (r + 1) * segments * 3);
    const sum = [0, 0, 0];
    ring.forEach((v, i) => { sum[i % 3] += v / segments; });
    positions.push(...sum);
    return positions.length / 3 - 1;
  };
  const top = centre(0);
  const bottom = centre(rings.length - 1);
  for (let i = 0; i < segments; i += 1) {
    const j = (i + 1) % segments;
    for (let r = 0; r < rings.length - 1; r += 1) {
      const a = r * segments + i;
      const b = r * segments + j;
      const c = a + segments;
      const d = b + segments;
      indices.push(a, c, b, b, c, d);
    }
    const last = (rings.length - 1) * segments;
    indices.push(top, i, j, bottom, last + j, last + i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}

function buildHeadGeometry(THREE) {
  const power = 2 / 2.4; // superellipse exponent
  const shape = v => Math.sign(v) * Math.abs(v) ** power;
  return buildLoft(THREE, HEAD_RINGS, 48, ([y, half, front, back], t) => {
    const angle = t * Math.PI * 2;
    const s = Math.sin(angle);
    return [half * shape(Math.cos(angle)), y, HEAD_MID_Z + shape(s) * (s >= 0 ? front - HEAD_MID_Z : HEAD_MID_Z - back)];
  });
}

function buildNoseGeometry(THREE) {
  const section = [[-1, 0], [0, 1], [1, 0], [0, -0.5]];
  return buildLoft(THREE, NOSE_RINGS, 4, ([y, half, ridge], t) => {
    const [sx, sz] = section[Math.round(t * 4)];
    return [sx * half, y, NOSE_BASE_Z + sz * (ridge - NOSE_BASE_Z)];
  });
}

const makeCanvas = (width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
};

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    const timer = setTimeout(() => { image.src = ''; reject(new Error('quá thời gian chờ')); }, 30000);
    image.onload = () => { clearTimeout(timer); resolve(image); };
    image.onerror = () => { clearTimeout(timer); reject(new Error('không đọc được ảnh')); };
    image.src = url;
  });
}

const positive = (...values) => values.every(v => Number.isFinite(v) && v > 0);

function validate2d(entry) {
  const box = entry.frameBox;
  if (!entry.image || !box || !entry.anchor || !positive(entry.frameWidthMm, box.width, box.height)
    || !Number.isFinite(box.x + box.y + entry.anchor.x + entry.anchor.y)) {
    throw new TryOnError('model', 'Dữ liệu thử kính của sản phẩm này chưa đầy đủ.');
  }
}

/** Height (image row) at which the temples leave the left and right edge of the front. */
function findHingeRow(context, width, height, left, right) {
  const strip = Math.max(2, Math.round((right - left) * 0.035));
  let sum = 0;
  let count = 0;
  for (const x of [left, right - strip]) {
    const from = Math.max(0, Math.min(width - strip, Math.round(x)));
    const data = context.getImageData(from, 0, strip, height).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 128) {
        sum += Math.floor((i >> 2) / strip);
        count += 1;
      }
    }
  }
  return count ? sum / count : null;
}

function makeShadowCanvas(source) {
  const small = makeCanvas(96, (96 * source.height) / source.width);
  small.getContext('2d').drawImage(source, 0, 0, small.width, small.height);
  const shadow = makeCanvas(256, (256 * source.height) / source.width);
  const context = shadow.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(small, 0, 0, shadow.width, shadow.height); // down then up = cheap blur that works everywhere
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = '#000';
  context.fillRect(0, 0, shadow.width, shadow.height);
  return shadow;
}

function disposeTree(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    object.skeleton?.dispose();
    [].concat(object.material || []).forEach(material => {
      materials.add(material);
      Object.values(material).forEach(value => { if (value?.isTexture) textures.add(value); });
    });
  });
  textures.forEach(texture => { texture.source?.data?.close?.(); texture.dispose(); });
  materials.forEach(material => material.dispose());
  geometries.forEach(geometry => geometry.dispose());
}

function applyCalibration(THREE, group, entry) {
  const offset = entry.offsetMm || {};
  const rotation = entry.rotationDeg || {};
  const rad = THREE.MathUtils.degToRad;
  group.position.set(offset.x || 0, offset.y || 0, offset.z || 0);
  group.rotation.set(rad(rotation.x || 0), rad(rotation.y || 0), rad(rotation.z || 0));
}

/* ------------------------------------------------------------------ 2D product: flat cut-out of the front photo */

async function build2d(THREE, entry, url) {
  validate2d(entry);
  const image = await loadImage(url);
  const naturalW = image.naturalWidth;
  const naturalH = image.naturalHeight;
  // config measurements refer to imageWidth x imageHeight; tolerate a re-exported PNG of another size
  const ratioX = naturalW / (entry.imageWidth || naturalW);
  const ratioY = naturalH / (entry.imageHeight || naturalH);
  const box = { x: entry.frameBox.x * ratioX, y: entry.frameBox.y * ratioY, width: entry.frameBox.width * ratioX, height: entry.frameBox.height * ratioY };
  const anchor = { x: entry.anchor.x * ratioX, y: entry.anchor.y * ratioY };
  const mmPerPx = entry.frameWidthMm / box.width;

  // Only the frame front is drawn: arms hanging below it in the photo would look like a flat sticker.
  const padX = box.width * 0.03;
  const padY = box.height * 0.08;
  const x0 = Math.max(0, Math.floor(box.x - padX));
  const y0 = Math.max(0, Math.floor(box.y - padY));
  const x1 = Math.min(naturalW, Math.ceil(box.x + box.width + padX));
  const y1 = Math.min(naturalH, Math.ceil(box.y + box.height + padY));
  if (x1 - x0 < 8 || y1 - y0 < 4) throw new TryOnError('model', 'Khung kính khai báo nằm ngoài ảnh sản phẩm.');

  const scale = Math.min(1, TEXTURE_MAX_WIDTH / (x1 - x0));
  const crop = makeCanvas((x1 - x0) * scale, (y1 - y0) * scale);
  const context = crop.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, x0, y0, x1 - x0, y1 - y0, 0, 0, crop.width, crop.height);
  const hingeRow = findHingeRow(context, crop.width, crop.height, (box.x - x0) * scale, (box.x + box.width - x0) * scale);

  const left = (x0 - anchor.x) * mmPerPx;
  const right = (x1 - anchor.x) * mmPerPx;
  const top = (anchor.y - y0) * mmPerPx;
  const bottom = (anchor.y - y1) * mmPerPx;
  const frameLeft = (box.x - anchor.x) * mmPerPx;
  const frameRight = (box.x + box.width - anchor.x) * mmPerPx;
  const half = entry.frameWidthMm / 2;
  const bend = x => -WRAP_MM * Math.min(1.15, (x / half) ** 2);

  const geometry = new THREE.PlaneGeometry(right - left, top - bottom, 48, 1);
  geometry.translate((left + right) / 2, (top + bottom) / 2, 0);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) position.setZ(i, bend(position.getX(i)));

  const material = source => {
    const texture = new THREE.CanvasTexture(source);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.premultiplyAlpha = true; // avoids dark fringes around the transparent cut-out
    texture.anisotropy = 4;
    return new THREE.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor
    });
  };

  const group = new THREE.Group();
  const front = new THREE.Mesh(geometry, material(crop));
  front.renderOrder = 3;
  const shadow = new THREE.Mesh(geometry, material(makeShadowCanvas(crop)));
  shadow.material.opacity = 0.2;
  shadow.position.set(0, -2.5, -4.5);
  shadow.renderOrder = 1;
  group.add(shadow, front);

  /*
   * Plain thin temple hints, coloured from the entry. They are NOT the product's
   * real temples; they only keep a turned head from showing a front that floats.
   */
  const hingeY = hingeRow === null ? 4 : Math.min(18, Math.max(-8, (anchor.y - (y0 + hingeRow / scale)) * mmPerPx));
  const colour = new THREE.Color(/^#[0-9a-f]{6}$/i.test(entry.frameColor) ? entry.frameColor : '#333333');
  for (const [side, edge] of [[-1, -frameLeft], [1, frameRight]]) {
    // [|x|, y, z, halfHeight, alpha]
    const path = [
      [edge - 2, hingeY, bend(edge) - 0.8, 1.6, 0.72],
      [Math.max(edge + 1.5, 70), hingeY, -28, 1.5, 0.7],
      [Math.max(edge + 4.5, 76), hingeY - 1.5, -58, 1.4, 0.5],
      [Math.max(edge + 5.5, 78), hingeY - 5, -84, 1.2, 0]
    ];
    const vertices = [];
    const colours = [];
    const indices = [];
    path.forEach(([x, y, z, h, alpha], i) => {
      vertices.push(side * x, y + h, z, side * x, y - h, z);
      colours.push(colour.r, colour.g, colour.b, alpha, colour.r, colour.g, colour.b, alpha);
      if (i) {
        const a = (i - 1) * 2;
        indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    });
    const ribbon = new THREE.BufferGeometry();
    ribbon.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    ribbon.setAttribute('color', new THREE.Float32BufferAttribute(colours, 4));
    ribbon.setIndex(indices);
    const temple = new THREE.Mesh(ribbon, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false
    }));
    temple.renderOrder = 2;
    group.add(temple);
  }

  const root = new THREE.Group();
  applyCalibration(THREE, group, entry);
  root.add(group);
  return { mode: '2d', object: root, shadow, halfWidthMm: half, dispose: () => disposeTree(root) };
}

/* ------------------------------------------------------------------ 3D product: GLB / glTF */

let gltfLoaderModule = null;

async function build3d(THREE, entry, url) {
  if (!entry.modelUrl) throw new TryOnError('model', 'Sản phẩm chưa khai báo mô hình 3D.');
  gltfLoaderModule ||= await loadModule(GLTF_URL);
  const data = await download(url, { code: 'model' });
  let gltf;
  try {
    gltf = await new gltfLoaderModule.GLTFLoader().parseAsync(data, url.slice(0, url.lastIndexOf('/') + 1));
  } catch (error) {
    throw new TryOnError('model', `Không đọc được mô hình 3D: ${error.message}`, error);
  }
  const scene = gltf.scene;
  const bounds = new THREE.Box3().setFromObject(scene);
  const width = bounds.max.x - bounds.min.x;
  if (!(width >= 60 && width <= 260)) {
    disposeTree(scene);
    throw new TryOnError('model', `Mô hình 3D rộng ${width.toFixed(3)} đơn vị; quy ước là milimét (60–260).`);
  }
  scene.traverse(object => {
    [].concat(object.material || []).forEach(material => {
      // Transmission needs something behind the lens inside the scene; the face is a video element outside it.
      if (material.transmission > 0) {
        material.opacity = Math.max(0.12, 1 - material.transmission * 0.85) * material.opacity;
        material.transmission = 0;
        material.transparent = true;
        material.depthWrite = false;
        material.needsUpdate = true;
      }
    });
  });
  const group = new THREE.Group();
  group.add(scene);
  applyCalibration(THREE, group, entry);
  const root = new THREE.Group();
  root.add(group);
  return { mode: '3d', object: root, shadow: null, halfWidthMm: (entry.frameWidthMm || width) / 2, dispose: () => disposeTree(root) };
}

/** Soft studio-like reflections so that metal and glass do not render black. */
function buildEnvironment(THREE, renderer) {
  const room = new THREE.Scene();
  const box = new THREE.BoxGeometry(10, 10, 10);
  const walls = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: 0x6b6f76, side: THREE.BackSide }));
  room.add(walls);
  const panel = new THREE.PlaneGeometry(4, 3);
  const light = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5, 5), side: THREE.DoubleSide });
  for (const [x, y, z] of [[-3, 3, 3], [3.5, 1, 2], [0, 4.5, -1]]) {
    const mesh = new THREE.Mesh(panel, light);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(room, 0.04);
  generator.dispose();
  disposeTree(room);
  return target;
}

/* ------------------------------------------------------------------ renderer */

export async function createGlassesRenderer(canvas, isCancelled = () => false) {
  const THREE = await loadModule(THREE_URL);
  if (isCancelled()) return null;
  await reviveContext(canvas);
  if (isCancelled()) return null; // never touch a canvas that may already belong to a newer session
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });
  } catch (error) {
    throw new TryOnError('webgl', 'Thiết bị không khởi tạo được đồ họa WebGL.', error);
  }
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, canvas.width / canvas.height || 4 / 3, 10, 100000);

  const head = new THREE.Group();      // origin: the anchor between the lens centres
  head.visible = false;
  scene.add(head);

  // Depth-only head: whatever is behind it (the far temple, mostly) is not drawn.
  const occluderMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const addOccluder = geometry => {
    const mesh = new THREE.Mesh(geometry, occluderMaterial);
    mesh.position.set(-ANCHOR[0], -ANCHOR[1], -ANCHOR[2]);
    mesh.renderOrder = -10;
    head.add(mesh);
    return mesh;
  };
  const skull = addOccluder(buildHeadGeometry(THREE));
  const nose = addOccluder(buildNoseGeometry(THREE));
  const earGeometry = new THREE.SphereGeometry(1, 16, 12).scale(...EAR.radius).translate(0, EAR.y, EAR.z);
  const ears = [-1, 1].map(side => {
    const mesh = addOccluder(earGeometry);
    mesh.position.x += side * EAR.x;
    return mesh;
  });
  const occluderGeometries = [skull.geometry, nose.geometry, earGeometry];
  const slot = new THREE.Group();
  head.add(slot);

  let asset = null;
  let environment = null;
  let lights = null;
  let shadows = true;
  let entryScale = 1;
  let disposed = false;

  const ensureLights = () => {
    if (!lights) {
      lights = new THREE.Group();
      const sun = new THREE.DirectionalLight(0xffffff, 1.4);
      sun.position.set(200, 320, 400);
      lights.add(new THREE.HemisphereLight(0xffffff, 0x454a58, 0.9), sun);
      scene.add(lights);
    }
    if (!environment) {
      environment = buildEnvironment(THREE, renderer);
      scene.environment = environment.texture;
    }
  };

  const draw = () => { if (!disposed) renderer.render(scene, camera); };

  return {
    /** Loads the assets of an entry without showing them, so a late arrival can simply be dropped. */
    async load(entry, resolveAsset) {
      try {
        if (entry.mode === '3d') return await build3d(THREE, entry, resolveAsset(entry.modelUrl || ''));
        const product = await build2d(THREE, entry, resolveAsset(entry.image || ''));
        return product;
      } catch (error) {
        if (error instanceof TryOnError) throw error;
        throw new TryOnError('model', `Không tải được hình kính: ${error.message}`, error);
      }
    },

    setAsset(next, entry) {
      if (asset) {
        slot.remove(asset.object);
        asset.dispose();
      }
      asset = next;
      if (!asset || disposed) return;
      if (asset.mode === '3d') ensureLights();
      if (asset.shadow) asset.shadow.visible = shadows;
      entryScale = Number(entry?.scale) > 0 ? Number(entry.scale) : 1;
      slot.add(asset.object);
    },

    setSize(width, height) {
      if (canvas.width === width && canvas.height === height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },

    /** @param pose smoothed pose from pose.js, or null to show nothing */
    render(pose) {
      head.visible = Boolean(pose && asset);
      if (head.visible) {
        const k = pose.sizeFactor || 1;
        head.position.fromArray(pose.position);
        head.quaternion.fromArray(pose.quaternion);
        slot.scale.setScalar(k * entryScale);
        // Keep the occluding head just inside the temples of this frame.
        const widthScale = Math.min(1.02, Math.max(0.84, (k * entryScale * asset.halfWidthMm - 2.5) / HEAD_HALF_WIDTH));
        skull.scale.x = widthScale;
        ears.forEach((mesh, i) => { mesh.position.x = (i ? 1 : -1) * EAR.x * widthScale; });
      }
      draw();
    },

    setShadows(enabled) {
      shadows = enabled;
      if (asset?.shadow) asset.shadow.visible = enabled;
    },

    /** Render targets do not survive a lost context. */
    restore() {
      if (!environment) return;
      environment.dispose();
      environment = buildEnvironment(THREE, renderer);
      scene.environment = environment.texture;
    },

    info() {
      return { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, triangles: renderer.info.render.triangles };
    },

    dispose() {
      if (disposed) return;
      this.setAsset(null);
      disposed = true;
      occluderGeometries.forEach(geometry => geometry.dispose());
      occluderMaterial.dispose();
      lights?.traverse(object => object.dispose?.());
      scene.environment = null;
      environment?.dispose();
      const context = renderer.getContext();
      const extension = context.getExtension('WEBGL_lose_context');
      renderer.dispose();
      if (extension && !context.isContextLost()) {
        const lost = nextEvent(canvas, 'webglcontextlost', 500);
        canvas.addEventListener('webglcontextlost', event => event.preventDefault(), { once: true });
        releasedContexts.set(canvas, { extension, lost });
        extension.loseContext(); // frees the GPU context now instead of waiting for garbage collection
      }
    }
  };
}
