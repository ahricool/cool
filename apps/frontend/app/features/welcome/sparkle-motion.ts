import * as THREE from 'three';

export type Gesture = 'laugh' | 'petal' | 'rest';
// 0.58 units/s at the original 1.675 steps/s.
export const walkSpeed = 0.58;
export const stepLength = walkSpeed / 1.675;
export const ankleHeight = 0.085;
const { smoothstep, lerp } = THREE.MathUtils;

// The wrist follows the shoulder, then relaxes before the arm drops.
export function gestureAt(gesture: Gesture, seconds: number, weight = 1) {
  const envelope = (delay: number) =>
    weight *
    smoothstep(seconds, 0.38 + delay, 1.03 + delay) *
    (1 - smoothstep(seconds, 2.18 - delay, 2.93 - delay));
  const reach = gesture === 'rest' ? 0 : envelope(0);
  const hand = gesture === 'rest' ? 0 : envelope(0.15);
  const beat = Math.sin((seconds - 1.1) * 9.4);
  return {
    laugh: gesture === 'laugh' ? reach : 0,
    petal: gesture === 'petal' ? reach : 0,
    chuckle: gesture === 'laugh' ? beat * hand : 0,
    palm: gesture === 'petal' ? hand : 0,
  };
}

// Cycle 0 is toe-off and 1 is heel strike. The unrolled footprint moves
// backwards at ground speed during stance, including both ends of the swing.
export function footPath(
  phase: number,
  walk: number,
  side: number,
  remaining = Infinity,
) {
  const cycle = THREE.MathUtils.euclideanModulo(phase / Math.PI + 0.5, 2);
  const swing = cycle < 1;
  const advance = smoothstep(cycle, 0, 1);
  const progress = 2 * advance - cycle - 0.5;
  const pass = swing ? Math.sin(Math.PI * cycle) ** 2 : 0;
  const restZ = -0.02 - side * 0.032;
  let x = lerp(0.078, 0.038 + 0.015 * pass, walk);
  let z = lerp(restZ, progress * stepLength + 0.006, walk);
  let yaw = lerp(0.055, -0.095 + 0.04 * pass, walk);

  // The distance still to go at heel strike is constant throughout a step.
  // Aim the last supporting shoe at its standing position while still in
  // the air, so it needn't shuffle backwards as the other foot catches up.
  const atContact = remaining + (cycle - 1) * stepLength;
  if (atContact > 0 && atContact < stepLength) {
    const settle =
      advance *
      smoothstep(atContact, 0, 0.09) *
      (1 - smoothstep(atContact, 0.215, stepLength));
    x = lerp(x, 0.078, settle);
    const travel = 2 * (1 - advance) * stepLength * walk;
    z = lerp(z, remaining + restZ - travel, settle);
    yaw = lerp(yaw, 0.055, settle);
  }
  yaw *= side;

  // Start raising the back heel before weight transfers. Roll onto the
  // front heel a little ahead of contact, then let the toes settle.
  const t = cycle > 1.5 ? cycle - 2 : cycle;
  const push = smoothstep(t, -0.2, 0.26) * (1 - smoothstep(t, 0.26, 0.69));
  const land = smoothstep(t, 0.53, 0.92) * (1 - smoothstep(t, 0.92, 1.16));
  const pitch = (0.3 * push - 0.09 * land) * walk;
  // Rotate about the toe or heel on the sole, keeping that point fixed
  // on the ground even when the shoe is turned slightly inwards.
  const pivot = pitch > 0 ? 0.122 : -0.036;
  const sin = Math.sin(pitch);
  const loss = 1 - Math.cos(pitch);
  const roll = ankleHeight * sin + pivot * loss;
  return {
    x: side * x + Math.sin(yaw) * roll,
    yaw,
    z: z + Math.cos(yaw) * roll,
    lift: pass * walk * 0.022 + pivot * sin - ankleHeight * loss,
    pitch,
  };
}

// Two-link inverse kinematics in figure space. The knee bends forwards;
// the ankle keeps its own orientation independent of hip roll and knee flex.
export function legSolver(
  hip: THREE.Vector3,
  knee: THREE.Vector3,
  ankle: THREE.Vector3,
) {
  const thigh = knee.clone().sub(hip),
    shin = ankle.clone().sub(knee);
  const a = thigh.length(),
    b = shin.length();
  thigh.normalize();
  shin.normalize();
  const inverse = new THREE.Quaternion();
  const down = new THREE.Vector3(),
    forward = new THREE.Vector3(),
    kneeOffset = new THREE.Vector3();
  const upper = new THREE.Quaternion(),
    lower = new THREE.Quaternion(),
    foot = new THREE.Quaternion();
  return (
    origin: THREE.Vector3,
    target: THREE.Vector3,
    pelvis: THREE.Quaternion,
    sole: THREE.Quaternion,
  ) => {
    down.subVectors(target, origin);
    const reach = THREE.MathUtils.clamp(
      down.length(),
      Math.abs(a - b) + 1e-5,
      a + b - 1e-5,
    );
    down.normalize();
    const along = (a * a - b * b + reach * reach) / (2 * reach);
    // Let the knee follow part of the toe turn without drawing the knees together.
    forward.set(0, 0, 1).applyQuaternion(sole);
    forward.y = 0;
    forward.x *= 0.4;
    forward.addScaledVector(down, -forward.dot(down)).normalize();
    kneeOffset
      .copy(down)
      .multiplyScalar(along)
      .addScaledVector(forward, Math.sqrt(Math.max(0, a * a - along * along)));
    lower.setFromUnitVectors(
      shin,
      down.multiplyScalar(reach).sub(kneeOffset).normalize(),
    );
    upper.setFromUnitVectors(thigh, kneeOffset.normalize());
    foot.copy(lower).invert().multiply(sole);
    lower.premultiply(inverse.copy(upper).invert());
    upper.premultiply(inverse.copy(pelvis).invert());
    return { upper, lower, foot };
  };
}
