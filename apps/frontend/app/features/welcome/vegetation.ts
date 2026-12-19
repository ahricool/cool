import * as THREE from 'three';
import { seeded, type ToonBuilder } from './toon';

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

// One upturned shoot. Needles fan out from the wood and narrow to a point.
// Give the two sides a shared light direction to avoid flickering dark specks.
function pineShoot() {
  const points: number[] = [];
  const normals: number[] = [];
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4;
    const dx = Math.cos(a),
      dz = Math.sin(a);
    const reach = 0.38 + 0.62 * (i / 14);
    const tip = [dx * reach + 0.23, 1.12 - 0.87 * reach, dz * reach];
    const l = [-dz * 0.19, 0, dx * 0.19];
    const r = [dz * 0.19, 0, -dx * 0.19];
    points.push(...l, ...tip, ...r, ...r, ...tip, ...l);
    const normal = new THREE.Vector3(dx * 0.68, 1, dz * 0.68).normalize();
    for (let j = 0; j < 6; j++) normals.push(...normal);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

export function pine(
  b: ToonBuilder,
  x: number,
  y: number,
  z: number,
  s: number,
) {
  const random = seeded(1 + Math.abs(Math.round(x * 39217 + z * 7817)));
  const shoot = pineShoot();
  const frame = new THREE.Matrix4()
    .makeRotationY(random() * Math.PI * 2)
    .scale(new THREE.Vector3(s, s, s))
    .setPosition(x, y, z);
  b.withTransform(frame, () => {
    const bend: THREE.Vector3Tuple = [0.35, 0.8, -0.1];
    const top: THREE.Vector3Tuple = [0.05, 1.65, 0];
    b.beam([0, -0.05, 0], bend, 0.16, 'bark', 0.12, {}, 8);
    b.beam(bend, top, 0.12, 'bark', 0.08, {}, 8);
    // Long horizontal limbs, a shorter back branch and a raised leader.
    for (const [px, py, pz, r] of [
      [0.05, 1.85, 0, 0.62],
      [0.75, 1.25, -0.15, 0.55],
      [-0.55, 1.45, 0.2, 0.5],
      [0.2, 1.05, 0.55, 0.42],
      [-0.19, 1.34, -0.62, 0.37],
    ] as const) {
      const joint = new THREE.Vector3(px, py - 0.12, pz);
      b.beam(
        py > 1.6 ? top : bend,
        joint.toArray(),
        0.063,
        'bark',
        0.029,
        {},
        6,
      );
      const phase = random() * Math.PI * 2;
      for (let i = 0; i < 13; i++) {
        const a = phase + i * 2.4;
        const length = r * (0.48 + random() * 0.65);
        const tip = joint
          .clone()
          .add(
            new THREE.Vector3(
              Math.cos(a) * length,
              0.08 + random() * 0.14,
              Math.sin(a) * length * 0.86,
            ),
          );
        b.beam(
          joint.toArray(),
          tip.toArray(),
          0.018,
          'twig',
          0.007,
          { outline: false },
          4,
        );
        for (let j = 0; j < 6; j++) {
          const t = (j + 1) / 6;
          const p = joint.clone().lerp(tip, t);
          const size = r * (0.27 + 0.16 * random());
          const light = p.y > py && random() < 0.62;
          b.part(shoot, light ? 'pineLight' : 'pine', ...p.toArray(), {
            rotation: [0, -a + (j % 2 ? 0.83 : -0.83), random() * 0.38 - 0.14],
            scale: [size, size, size],
            outline: false,
          });
        }
      }
    }
  });
}

// Five pointed lobes fold down from the midrib, with the stem at the origin.
export function mapleLeaf() {
  const edge = [
    [0, 0],
    [0.24, 0.18],
    [0.79, 0.15],
    [0.46, 0.52],
    [0.95, 1.04],
    [0.28, 0.88],
    [0, 1.66],
    [-0.28, 0.88],
    [-0.95, 1.04],
    [-0.46, 0.52],
    [-0.79, 0.15],
    [-0.24, 0.18],
  ] as const;
  const points = [0, 0.12, 0.58];
  const faces: number[] = [];
  for (const [i, [x, z]] of edge.entries()) {
    points.push(x, 0.15 * z - 0.16 * Math.abs(x) - 0.13 * z * z, z);
    faces.push(0, i + 1, ((i + 1) % edge.length) + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setIndex([...faces, ...faces.reverse()]);
  return geo;
}
