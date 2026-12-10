/**
 * Ánh sáng và camera dùng chung cho trang xuất model và trang demo,
 * để ảnh đối chiếu giống đúng những gì người xem thấy.
 */

export const THREE_BASE = 'https://cdn.jsdelivr.net/npm/three@0.160.0';

export function setupStage(THREE, RoomEnvironment, renderer, scene) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment(renderer);
  scene.environment = pmrem.fromScene(room, 0.03).texture;
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(-120, 220, 260);
  const rim = new THREE.DirectionalLight(0xfff2da, 0.3);
  rim.position.set(240, 80, -180);
  scene.add(key, rim);
  return scene;
}

/** Đặt camera Three.js trùng với camera đã giải từ ảnh chụp (quy ước OpenCV). */
export function applyPhotoCamera(THREE, camera, solved, f, imageSize) {
  const [r0, r1, r2] = solved.R;
  const t = new THREE.Vector3(...solved.t);
  const x = new THREE.Vector3(...r0);
  const y = new THREE.Vector3(...r1).negate();
  const z = new THREE.Vector3(...r2).negate();
  // vị trí camera C = -Rᵀt
  const position = new THREE.Vector3(
    -(r0[0] * t.x + r1[0] * t.y + r2[0] * t.z),
    -(r0[1] * t.x + r1[1] * t.y + r2[1] * t.z),
    -(r0[2] * t.x + r1[2] * t.y + r2[2] * t.z)
  );
  camera.fov = (2 * Math.atan(imageSize / 2 / f) * 180) / Math.PI;
  camera.aspect = 1;
  camera.near = 10;
  camera.far = 5000;
  camera.position.copy(position);
  camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

/** Khoảng cách để hình cầu bao vừa khung nhìn */
export function fitDistance(camera, radius, margin = 1.05) {
  const vertical = (camera.fov * Math.PI) / 360;
  const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
  return (radius * margin) / Math.sin(Math.min(vertical, horizontal));
}
