import type * as THREE from 'three';
import type { ToonBuilder, Tone } from './toon';
type Random = () => number;
export function sakura(
  b: ToonBuilder,
  random: Random,
  x: number,
  y: number,
  z: number,
  s: number,
) {
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    b.beam(
      [x, y + 0.25 * s, z],
      [x + Math.cos(a) * 0.45 * s, y - 0.02, z + Math.sin(a) * 0.45 * s],
      0.11 * s,
      'bark',
      0.05 * s,
    );
  }
  const knee: THREE.Vector3Tuple = [x + 0.18 * s, y + 0.9 * s, z + 0.05 * s];
  const crown: THREE.Vector3Tuple = [x - 0.05 * s, y + 1.65 * s, z - 0.05 * s];
  b.beam([x, y - 0.05, z], knee, 0.26 * s, 'bark', 0.19 * s, {}, 9);
  b.beam(knee, crown, 0.19 * s, 'bark', 0.13 * s, {}, 9);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + random() * 0.5;
    const reach = (0.9 + random() * 0.45) * s;
    b.beam(
      i % 2 ? crown : knee,
      [
        x + Math.cos(a) * reach,
        y + (2.0 + random() * 0.5) * s,
        z + Math.sin(a) * reach,
      ],
      0.09 * s,
      'bark',
      0.035 * s,
    );
  }
  // Billowing canopy: a dome of puffs, paler on top, deeper pink underneath.
  for (let i = 0; i < 30; i++) {
    const a = i * 2.39996 + random() * 0.3;
    const ring = (i + 0.5) / 30;
    const r = Math.sqrt(ring) * 1.45 * s;
    const level = 2.25 + random() * 0.25 + (1 - ring) * 0.75;
    // Stretch from the lowest buds, leaving the trunk and roots in place.
    const py = y + (level + (level - 1.95) / 3) * s;
    const tone: Tone =
      level > 2.75
        ? level > 2.98
          ? 'cherryWhite'
          : 'blossomLight'
        : random() < 0.3
          ? 'blossomDeep'
          : 'blossom';
    b.ball(
      (0.42 + random() * 0.22) * s,
      tone,
      x + Math.cos(a) * r,
      py,
      z + Math.sin(a) * r,
      [1.1, 1.08, 1.1],
      {},
      2,
    );
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + random();
    const r = 1.35 * s;
    b.ball(
      0.26 * s,
      'blossomDeep',
      x + Math.cos(a) * r,
      y + 1.95 * s,
      z + Math.sin(a) * r,
      [1, 1.25, 1],
      {},
      2,
    );
  }
}

export function cedar(
  b: ToonBuilder,
  x: number,
  y: number,
  z: number,
  s: number,
) {
  b.cylinder(0.14 * s, 0.1 * s, 1.0 * s, 'bark', x, y + 0.5 * s, z, 8);
  const tiers = [
    [0.95, 0.95, 1.05],
    [0.78, 0.9, 1.65],
    [0.6, 0.85, 2.2],
    [0.42, 0.75, 2.7],
    [0.24, 0.6, 3.12],
  ] as const;
  tiers.forEach(([r, h, at], i) =>
    b.cylinder(
      r * s,
      0.0,
      h * s,
      i % 2 ? 'pineLight' : 'pine',
      x,
      y + at * s,
      z,
      9,
      { rotation: [0, i * 0.5, 0] },
    ),
  );
}

/** Garden pine with flat cloud-pruned pads. */
export function pine(
  b: ToonBuilder,
  x: number,
  y: number,
  z: number,
  s: number,
) {
  const bend: THREE.Vector3Tuple = [x + 0.35 * s, y + 0.8 * s, z - 0.1 * s];
  const top: THREE.Vector3Tuple = [x + 0.05 * s, y + 1.65 * s, z];
  b.beam([x, y, z], bend, 0.16 * s, 'bark', 0.12 * s, {}, 8);
  b.beam(bend, top, 0.12 * s, 'bark', 0.08 * s, {}, 8);
  for (const [px, py, pz, r] of [
    [0.05, 1.85, 0, 0.62],
    [0.75, 1.25, -0.15, 0.55],
    [-0.55, 1.45, 0.2, 0.5],
    [0.2, 1.05, 0.55, 0.42],
  ] as const) {
    b.beam(
      py > 1.6 ? top : bend,
      [x + px * s, y + (py - 0.05) * s, z + pz * s],
      0.05 * s,
      'bark',
      0.03 * s,
    );
    b.ball(
      r * s,
      'pine',
      x + px * s,
      y + py * s,
      z + pz * s,
      [1.25, 0.42, 1.1],
    );
    b.ball(
      r * 0.75 * s,
      'pineLight',
      x + px * s,
      y + (py + 0.12) * s,
      z + pz * s,
      [1.2, 0.4, 1.05],
    );
  }
}
