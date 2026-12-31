import * as THREE from 'three';
import { gustAt } from './wind';

export type Gesture = 'laugh' | 'petal' | 'rest';
// 0.58 units/s at the original 1.675 steps/s.
export const walkSpeed = 0.58;
export const stepLength = walkSpeed / 1.675;
export const ankleHeight = 0.085;
const { smoothstep, smootherstep, lerp } = THREE.MathUtils;

// Close quickly, hold for roughly one 30 Hz frame, then reopen more slowly.
export function blinkAt(seconds: number) {
  return smoothstep(seconds, 0, 0.085) * (1 - smoothstep(seconds, 0.12, 0.27));
}

export function createBlink(random: () => number) {
  let elapsed = -1.2;
  let durationScale = 1;
  let second = false;
  return (dt: number) => {
    const previous = elapsed;
    elapsed += dt;
    if (previous < 0 && elapsed >= 0) durationScale = 0.94 + random() * 0.14;
    if (elapsed < 0.27 * durationScale) return blinkAt(elapsed / durationScale);
    // Leave an open interval even in a double blink. Never chain a third.
    second = !second && random() < 0.09;
    elapsed -= 0.27 * durationScale + (second ? 0.12 : 2.1 + random() * 3.3);
    return 0;
  };
}

// In the GLB's bind pose the lip corners are 0.14 units from centre
// and about 0.024 higher. Fade the correction into the cheeks.
export function relaxedMouthOffset(x: number, y: number, z: number) {
  const across = Math.min(1, Math.abs(x) / 0.14);
  const fade =
    (1 - smoothstep(Math.abs(x), 0.14, 0.29)) *
    (1 - smoothstep(Math.abs(y - 14.985), 0.032, 0.127)) *
    smoothstep(z, 0.55, 0.77);
  return (0.008 - 0.024 * across * across) * fade;
}

// Cumulative bend along the original PMX tail, in radians per axis.
// Keep the ribbon fixed. The model already hooks inward at the ends,
// so unwind some of that curl as the lower strands approach vertical.
export function tailDrop(s: number) {
  const middle = smoothstep(s, 0.17, 0.54) * (1 - smoothstep(s, 0.64, 1));
  return 0.39 * middle - 0.14 * smoothstep(s, 0.84, 1);
}

// Match the garden breeze, projected onto the character's local axes.
// Both locks drift with the wind; only the small opening motion is mirrored.
export function tailSway(
  pose: {
    time: number;
    x: number;
    z: number;
    yaw: number;
    walk: number;
    stride: number;
  },
  turnRate: number,
) {
  const { time, x, z, yaw, walk, stride } = pose;
  const phase = time - x * 0.12 - z * 0.18;
  const breeze = 0.39 * Math.sin(phase * 1.76) + 0.18 * Math.sin(phase * 2.73);
  const wind = 0.15 * breeze + 0.09 * gustAt(time, x, z);
  const direction = Math.atan2(0.084, 0.098) - yaw;
  return {
    trail:
      walk * (0.09 + 0.075 * Math.cos(stride * 2)) - wind * Math.cos(direction),
    drift: wind * Math.sin(direction) + walk * 0.075 * Math.sin(stride - 0.4),
    lift:
      walk * 0.04 * Math.abs(Math.sin(stride)) +
      0.028 * Math.sin(time * 2.1 - 0.65),
    twist: THREE.MathUtils.clamp(-turnRate * 0.12, -0.24, 0.24),
  };
}

// Offset the joints along a smooth reach. The fingers settle last, then
// relax before the elbow and shoulder return to rest.
export function gestureAt(gesture: Gesture, seconds: number, weight = 1) {
  const envelope = (delay: number) =>
    gesture === 'rest'
      ? 0
      : weight *
        smootherstep(seconds, 0.25 + delay, 1.15 + delay) *
        (1 - smootherstep(seconds, 2.02 - delay * 0.5, 3 - delay * 0.35));
  const reach = envelope(0);
  const hand = envelope(0.18);
  const smile =
    gesture === 'laugh'
      ? weight *
        smoothstep(seconds, 0.82, 1.28) *
        (1 - smoothstep(seconds, 1.84, 2.44))
      : 0;
  return {
    laugh: gesture === 'laugh' ? reach : 0,
    petal: gesture === 'petal' ? reach : 0,
    forearm: envelope(0.075),
    hand,
    smile,
    chuckle: smile * Math.sin((seconds - 1.1) * 9.4),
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
