import * as THREE from 'three';
import { valley } from './layout';
export const welcomeFocus = new THREE.Vector3(0, 0.88, 1.5);
/** From straight overhead down to a low view of the summit. */
export const welcomeCameraLimits = {
  minDistance: 4,
  maxDistance: 43,
  minPolarAngle: 0,
  maxPolarAngle: Math.PI * 0.72,
};
// OrbitControls clamps each sight line to maxDistance, preserving its angle.
export const welcomeViews: Record<
  string,
  [THREE.Vector3Tuple, THREE.Vector3Tuple]
> = {
  '0': [
    [9, -8, 71],
    [5, -15.6, 4],
  ], // panorama
  '2': [
    [6, -26, 58],
    [7, -13.6, 0],
  ], // valley
  '3': [
    [-20, 3, -49],
    [0, -10, 0],
  ], // north face
  '4': [
    [-54, -4, 39],
    [-6, -14, 6],
  ], // falls
  '5': [
    [-1, 46, 6],
    [-1, -11, 3],
  ], // overhead
};

const PAN_BOUNDS = 28;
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
  const dy =
    THREE.MathUtils.clamp(target.y + verticalInput * dt * 9, valley.floor, 10) -
    target.y;
  target.y += dy;
  camera.position.y += dy;
  if (!forwardInput && !rightInput) return dy !== 0;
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

  const length = Math.hypot(forwardInput, rightInput);
  const f = forwardInput / length;
  const r = rightInput / length;
  const distance = camera.position.distanceTo(target);
  const speed = THREE.MathUtils.clamp(distance * 0.48, 4.5, 16);

  panDelta
    .copy(panForward)
    .multiplyScalar(f * speed * dt)
    .addScaledVector(panRight, r * speed * dt);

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
  if (Math.abs(dx) < 1e-6 && Math.abs(dz) < 1e-6) return dy !== 0;
  target.x = nextX;
  target.z = nextZ;
  camera.position.x += dx;
  camera.position.z += dz;
  return true;
}

export function fitWelcomeCamera(
  camera: THREE.PerspectiveCamera,
  aspect: number,
  summit = true,
) {
  camera.aspect = aspect;
  // Inspection views need the full cliff in frame at the 43-unit orbit limit.
  camera.fov = THREE.MathUtils.radToDeg(
    2 *
      Math.atan(
        Math.tan(THREE.MathUtils.degToRad(summit ? 38 : 60) / 2) *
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
      0.088 - 0.048 * THREE.MathUtils.smoothstep(aspect, 1, 1.25),
      aspect,
      1,
    );
  else camera.clearViewOffset();
}

export function createWelcomeCamera(aspect = 1) {
  const camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 260);
  camera.position.set(10.8, 9.4, 31.4).lerp(welcomeFocus, 0.12);
  camera.lookAt(welcomeFocus);
  fitWelcomeCamera(camera, aspect);
  camera.updateMatrixWorld();
  return camera;
}
