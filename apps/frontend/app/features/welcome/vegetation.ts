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
  const foliage = seeded(1 + Math.abs(Math.round(x * 12973 + z * 5737)));
  tiers.forEach(([r, h, at], i) => {
    b.cylinder(
      r * s * 0.68,
      0.0,
      h * s,
      i % 2 ? 'pineLight' : 'pine',
      x,
      y + at * s,
      z,
      9,
      { rotation: [0, i * 0.5, 0] },
    );
    // Dense fringes overlap the gaps between the cedar's tapered tiers.
    for (let j = 0; j < 82; j++) {
      const a = j * 2.4 + i;
      const t = 0.9 * (1 - Math.sqrt(foliage()));
      const reach = r * (1 - t) * 0.75 * s;
      const size = r * (0.3 + foliage() * 0.16) * (1 - 0.48 * t) * s;
      b.part(
        shoot,
        foliage() < 0.22 + t * 0.55 ? 'pineLight' : 'pine',
        x + Math.cos(a) * reach,
        y + (at + (t - 0.5) * h) * s,
        z + Math.sin(a) * reach,
        {
          rotation: [0, -a, -0.21 - foliage() * 0.63],
          scale: [size, size * 1.22, size],
          outline: false,
        },
      );
    }
  });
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

// ToonBuilder reads the source without baking instance transforms into it.
const shoot = pineShoot();

export function pine(
  b: ToonBuilder,
  x: number,
  y: number,
  z: number,
  s: number,
  outward?: number,
) {
  const random = seeded(1 + Math.abs(Math.round(x * 39217 + z * 7817)));
  // Lean across the lip. The upper fork curves back towards the light.
  const frame = new THREE.Matrix4()
    .makeRotationY(
      outward === undefined ? random() * Math.PI * 2 : outward - Math.PI / 2,
    )
    .scale(new THREE.Vector3(s, s, s))
    .setPosition(x, y, z);
  b.withTransform(frame, () => {
    const leaning = outward !== undefined;
    const bend: THREE.Vector3Tuple = leaning
      ? [0.83, 0.53, -0.1]
      : [0.35, 0.8, -0.1];
    const top: THREE.Vector3Tuple = leaning ? [1.02, 1.37, 0] : [0.05, 1.65, 0];
    b.beam([0, -0.05, 0], bend, 0.16, 'bark', 0.12, {}, 8);
    b.beam(bend, top, 0.12, 'bark', 0.08, {}, 8);
    // Long horizontal limbs, a shorter back branch and a raised leader.
    for (const [localX, localY, pz, r] of [
      [0.05, 1.99, 0, 0.62],
      [0.75, 1.31, -0.15, 0.55],
      [-0.55, 1.53, 0.2, 0.5],
      [0.2, 1.05, 0.55, 0.42],
      [-0.19, 1.34, -0.62, 0.37],
    ] as const) {
      const px = localX + (leaning ? 0.97 : 0);
      const py = localY - (leaning ? 0.28 : 0);
      const joint = new THREE.Vector3(px, py - 0.12, pz);
      b.beam(
        localY > 1.6 ? top : bend,
        joint.toArray(),
        0.063,
        'bark',
        0.029,
        {},
        6,
      );
      const phase = random() * Math.PI * 2;
      const twigs = 19;
      for (let i = 0; i < twigs; i++) {
        const a = phase + i * 2.4;
        // Upright inner shoots fill each tier. The long outer tips stay low.
        const reach = 0.28 + Math.sqrt((i + 0.5) / twigs) * 0.82;
        const length = r * reach * (0.88 + random() * 0.21);
        const rise = r * (0.96 - reach * 0.92 + random() * 0.29);
        const tip = joint
          .clone()
          .add(
            new THREE.Vector3(
              Math.cos(a) * length,
              rise,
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
          const size = r * (0.3 + 0.16 * random());
          const light = p.y > py && random() < 0.62;
          b.part(shoot, light ? 'pineLight' : 'pine', ...p.toArray(), {
            rotation: [0, -a + (j % 2 ? 0.83 : -0.83), random() * 0.38 - 0.14],
            scale: [size, size * 1.28, size],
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

// Broken branch tips read as foliage through the mist, even from overhead.
function forestTier() {
  const points = [0, 1, 0, 0, 0.17, 0];
  const indices: number[] = [];
  const random = seeded(854);
  const count = 24;
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI * 2) / count;
    const r = (i % 2 ? 0.54 : 0.82) + random() * 0.28;
    points.push(
      r * Math.cos(a),
      0.68 * (1 - r) + random() * 0.11,
      r * Math.sin(a),
    );
    const next = 2 + ((i + 1) % count);
    indices.push(0, next, i + 2, 1, i + 2, next);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
const tier = forestTier();

export function forestTree(
  b: ToonBuilder,
  x: number,
  y: number,
  z: number,
  s: number,
  broad: boolean,
) {
  const random = seeded(1 + Math.abs(Math.round(941 * x + 3907 * z)));
  const plain = { outline: false, still: true };
  b.cylinder(
    0.14 * s,
    0.075 * s,
    1.7 * s,
    'bark',
    x,
    y + 0.85 * s,
    z,
    5,
    plain,
  );
  if (broad) {
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4 + x;
      const r = s * 0.58 * Math.sqrt(i / 8);
      const size = s * (0.57 + random() * 0.22);
      b.ball(
        size,
        i < 2 ? 'shrubGreen' : i < 5 ? 'shrubDeep' : 'forest',
        x + r * Math.cos(a),
        y + s * (2.46 - i * 0.16),
        z + r * Math.sin(a),
        [1, 1.24, 1],
        { ...plain, rotation: [0, a, 0.26] },
        0,
      );
    }
    return;
  }
  for (let i = 0; i < 5; i++) {
    const r = s * (1.03 - i * 0.16) * (0.86 + random() * 0.28);
    b.part(
      tier,
      i === 4 ? 'pineLight' : i < 2 ? 'forest' : 'pine',
      x,
      y + s * (0.39 + i * 0.43),
      z,
      {
        ...plain,
        rotation: [0, random() * 6.28, random() * 0.18 - 0.09],
        scale: [r, s * (1.32 - i * 0.09), r],
      },
    );
  }
}

// A folded blade with a raised midrib and a bowed tip. Both faces are
// visible as the camera circles the tree.
export function foldedLeaf() {
  const blade = new THREE.BufferGeometry();
  blade.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, 0, 0, 0.36, 0.06, 0.14, 0.4, 0.11, 0, 0.36, 0.06, -0.14, 1, -0.14, 0],
      3,
    ),
  );
  const faces = [0, 1, 2, 1, 4, 2, 0, 2, 3, 2, 4, 3];
  blade.setIndex([...faces, ...faces.reverse()]);
  return blade;
}

export function bamboo(
  b: ToonBuilder,
  random: () => number,
  {
    x,
    z,
    scale,
    stems,
  }: { x: number; z: number; scale: number; stems: number },
  y: number,
) {
  const frame = new THREE.Matrix4()
    .makeScale(scale, scale, scale)
    .setPosition(x, y, z);
  b.withTransform(frame, () => {
    // Keep leaf variation independent of the rest of the courtyard planting.
    const foliage = seeded(28771);
    const blade = foldedLeaf();
    const plain = { outline: false };
    for (let i = 0; i < stems; i++) {
      const angle = i * 2.4 + random() * 0.4;
      const radius = (0.31 + random() * 0.15) * (i === 0 ? 0 : 1);
      const height =
        (i === 0 ? 4.18 : 2.5) + random() * (i === 0 ? 0.16 : 1.44);
      const lean = (i === 0 ? 0.08 : 0.24) + random() * 0.3;
      const width = 0.042 + random() * 0.018;
      const phase = random() * Math.PI * 2;
      const joints = Math.round(height / 0.49);
      const axis = (t: number) => {
        const reach = radius + lean * t * (0.55 + 0.45 * t);
        return new THREE.Vector3(
          Math.cos(angle) * reach,
          height * t,
          Math.sin(angle) * reach,
        );
      };
      for (let j = 1; j <= joints; j++) {
        const t = j / joints;
        const p = axis(t);
        const r = width * (1 - 0.55 * t);
        b.beam(
          axis((j - 1) / joints).toArray(),
          p.toArray(),
          r + (width * 0.55) / joints,
          i % 3 ? 'leafLight' : 'leaf',
          r,
          plain,
          8,
        );
        if (j < joints)
          b.beam(
            axis(t - 0.009).toArray(),
            axis(t + 0.003).toArray(),
            r * 1.21,
            'leafDeep',
            r * 1.3,
            plain,
            8,
          );
        if (t < 0.48) continue;

        // Fork near the crown. Side sprays droop, the leading shoot points up.
        const forks = t < 0.63 ? 1 : j === joints ? 3 : 2;
        for (let fork = 0; fork < forks; fork++) {
          const leading = j === joints && !fork;
          const yaw = phase + j * 2.4 + fork * 2.58;
          const span = leading
            ? 0.09
            : (0.26 + foliage() * 0.25) * (1.45 - 0.7 * t);
          const tip = p
            .clone()
            .add(
              new THREE.Vector3(
                span * Math.cos(yaw),
                leading ? 0.27 : 0.09 + foliage() * 0.21,
                span * Math.sin(yaw),
              ),
            );
          b.beam(
            p.toArray(),
            tip.toArray(),
            0.018,
            'leafDeep',
            0.006,
            plain,
            5,
          );
          for (let k = -2; k <= 2; k++) {
            const start = p.clone().lerp(tip, 1 - Math.abs(k) * 0.27);
            const length = (0.39 + foliage() * 0.25) * (1.22 - t * 0.32);
            const pitch =
              (leading ? 1 : 0.26) -
              0.26 * Math.abs(k) +
              (foliage() - 0.5) * 0.51;
            const leaf = blade
              .clone()
              .rotateX((foliage() - 0.5) * 1.58)
              .rotateZ(pitch)
              .rotateY(-yaw - k * 0.64);
            const tone =
              foliage() < t - 0.51 ? 'leafLight' : k % 2 ? 'leafDeep' : 'leaf';
            b.part(leaf, tone, ...start.toArray(), {
              outline: false,
              scale: [length, length, length],
            });
          }
        }
      }
    }
    blade.dispose();
  });
}
