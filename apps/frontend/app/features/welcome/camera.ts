import * as THREE from 'three';
import { hokora, valley } from './layout';
export const welcomeFocus = new THREE.Vector3(0, 0.88, 1.5);
/** From straight overhead down to a low view of the summit. */
export const welcomeCameraLimits = {
  minDistance: 0.75,
  maxDistance: (43 * 2) / 3,
  minPolarAngle: 0,
  maxPolarAngle: Math.PI * 0.72,
};
// OrbitControls clamps each sight line to maxDistance, preserving its angle.
export const welcomeViews: Record<
  string,
  [THREE.Vector3Tuple, THREE.Vector3Tuple, WelcomeFraming]
> = {
  '0': [[9, -8, 71], [5, -15.6, 10.6], 'panorama'], // panorama
  '2': [[6, -26, 58], [7, -13.6, 0], 'panorama'], // valley
  '3': [[-20, 3, -49], [0, -7.5, 0], 'panorama'], // north face
  '4': [[-54, -4, 39], [-6, -14, 6], 'panorama'], // falls
  '5': [[-1, 46, 6], [-1, 0, -2.5], 'inspection'], // overhead
  '6': [
    [
      hokora.x + 2.65 * Math.sin(hokora.yaw),
      hokora.y + 0.55,
      hokora.z + 2.65 * Math.cos(hokora.yaw),
    ],
    [hokora.x, hokora.y + 0.38, hokora.z],
    'shrine',
  ],
};

const PAN_BOUNDS = 42;
const panForward = new THREE.Vector3();
const panRight = new THREE.Vector3();
const panDelta = new THREE.Vector3();

/**
 * Translates both camera and orbit target across the horizontal plane along the
 * camera's current heading so WASD moves through the scene without twisting the
 * orbit pivot.
 */
export function panWelcomeCamera(
  camera: THREE.PerspectiveCamera,
  target: THREE.Vector3,
  forwardInput: number,
  rightInput: number,
  dt: number,
  verticalInput = 0,
): boolean {
  if (dt <= 0) return false;
  // At arm's length a single step should only shift a small part of the view.
  const distance = camera.position.distanceTo(target);
  const speed = THREE.MathUtils.clamp(distance * 0.48, 0.36, 16);
  const dy =
    THREE.MathUtils.clamp(
      target.y + verticalInput * dt * Math.min(9, speed),
      valley.floor,
      10,
    ) - target.y;
  target.y += dy;
  camera.position.y += dy;
  if (!forwardInput && !rightInput) return dy !== 0;
  const step = (speed * dt) / Math.hypot(forwardInput, rightInput);
  return (
    translateHorizontal(
      camera,
      target,
      forwardInput * step,
      rightInput * step,
    ) || dy !== 0
  );
}

/** Drag the ground with the fingers, using the view height at the orbit target. */
export function dragWelcomeCamera(
  camera: THREE.PerspectiveCamera,
  target: THREE.Vector3,
  dx: number,
  dy: number,
  height: number,
) {
  if (height <= 0) return false;
  const unitsPerPixel =
    (2 *
      camera.position.distanceTo(target) *
      Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / 2)) /
    height;
  return translateHorizontal(
    camera,
    target,
    dy * unitsPerPixel,
    -dx * unitsPerPixel,
  );
}

function translateHorizontal(
  camera: THREE.PerspectiveCamera,
  target: THREE.Vector3,
  forward: number,
  right: number,
) {
  panForward.subVectors(target, camera.position);
  panForward.y = 0;
  if (panForward.lengthSq() < 1e-6) {
    // Straight overhead: camera local +Y points toward the top of the screen.
    panForward.set(0, 1, 0).applyQuaternion(camera.quaternion);
    panForward.y = 0;
  }
  if (panForward.lengthSq() < 1e-6) panForward.set(0, 0, -1);
  panForward.normalize();
  // Right-handed XZ perpendicular: forward × +Y = (-fz, 0, fx).
  panRight.set(-panForward.z, 0, panForward.x);

  panDelta
    .copy(panForward)
    .multiplyScalar(forward)
    .addScaledVector(panRight, right);

  const nextX = THREE.MathUtils.clamp(
    target.x + panDelta.x,
    -PAN_BOUNDS,
    PAN_BOUNDS,
  );
  const nextZ = THREE.MathUtils.clamp(
    target.z + panDelta.z,
    -PAN_BOUNDS,
    PAN_BOUNDS,
  );
  const dx = nextX - target.x;
  const dz = nextZ - target.z;
  if (Math.abs(dx) < 1e-6 && Math.abs(dz) < 1e-6) return false;
  target.x = nextX;
  target.z = nextZ;
  camera.position.x += dx;
  camera.position.z += dz;
  return true;
}

export type WelcomeFraming = 'summit' | 'panorama' | 'inspection' | 'shrine';

export function fitWelcomeCamera(
  camera: THREE.PerspectiveCamera,
  aspect: number,
  framing: WelcomeFraming = 'summit',
) {
  camera.aspect = aspect;
  const summit = framing === 'summit';
  // Wide views keep the summit in frame even when looking across the valley.
  const fov = framing === 'panorama' ? 88 : framing === 'inspection' ? 60 : 38;
  camera.fov = THREE.MathUtils.radToDeg(
    2 *
      Math.atan(
        Math.tan(THREE.MathUtils.degToRad(fov) / 2) *
          Math.max(1, (summit ? 1.25 : 1.17) / aspect),
      ),
  );
  // Give the tall cherry headroom on wide screens. Keep the horizontal
  // shift proportional to the viewport width on narrow phones.
  if (summit)
    camera.setViewOffset(
      aspect,
      1,
      -0.02 * aspect * Math.max(0, 1 - aspect),
      THREE.MathUtils.clamp(0.36 - 0.315 * aspect, -0.033, 0.088),
      aspect,
      1,
    );
  else camera.clearViewOffset();
}

export function createWelcomeCamera(aspect = 1) {
  const camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 260);
  camera.position
    .set(10.8, 9.4, 31.4)
    .sub(welcomeFocus)
    .setLength(welcomeCameraLimits.maxDistance)
    .add(welcomeFocus);
  camera.lookAt(welcomeFocus);
  fitWelcomeCamera(camera, aspect);
  camera.updateMatrixWorld();
  return camera;
}
