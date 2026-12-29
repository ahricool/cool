import * as THREE from 'three';
import { seeded, type Tone, type ToonBuilder } from './toon';

type Point = THREE.Vector3Tuple;

// A fan of folded leaves. Both sides share the light on the upper surface
// so the foliage keeps its colour when seen from below the cliff.
function sprig() {
  const positions: number[] = [],
    normals: number[] = [];
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4;
    const x = Math.cos(angle),
      z = Math.sin(angle);
    const reach = 0.3 + i * 0.115;
    const tip: Point = [x * reach, 1.21 - reach * 0.89, z * reach];
    const base: Point = [0, 0, 0];
    const wing = (w: number) => [
      tip[0] * 0.48 - z * w,
      tip[1] * 0.57 + 0.11,
      tip[2] * 0.48 + x * w,
    ];
    for (const w of [-0.28, 0.28]) {
      const side = wing(w);
      positions.push(...base, ...side, ...tip, ...tip, ...side, ...base);
      const n = new THREE.Vector3(
        x * 0.77 + z * w,
        1,
        z * 0.77 - x * w,
      ).normalize();
      for (let j = 0; j < 6; j++) normals.push(...n);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

const leaves = sprig();
const colours = {
  green: ['leafDeep', 'shrubGreen', 'shrubLight'],
  autumn: ['mapleDeep', 'mapleOrange', 'mapleGold'],
  turquoise: ['cliffLeaf', 'cliffBrush', 'cliffTip'],
  violet: ['heatherShade', 'heather', 'flowerTip'],
} as const;

// Offset tiers of shoots darken the inside and break up the silhouette.
export function brush(
  b: ToonBuilder,
  x: number,
  y: number,
  z: number,
  r: number,
  colour: keyof typeof colours,
  spreading = false,
) {
  const random = seeded(1 + Math.abs(Math.round(x * 39217 + z * 7817)));
  const tones = colours[colour];
  const count = spreading ? 17 : 6;
  const phase = random() * 2 * Math.PI;
  b.part(leaves, tones[0], x, y - 0.1 * r, z, {
    still: true,
    outline: false,
    rotation: [0, phase, 0],
    scale: [r, r, r],
  });
  for (let i = 0; i < count; i++) {
    const a = phase + i * 2.4;
    const t = Math.sqrt(i / count);
    const d = r * t * (spreading ? 0.83 : 0.57);
    const size = r * (0.52 + random() * 0.29);
    const rise = r * (1 - t * t) * (0.35 + random() * 0.29);
    const tone =
      i === 0 && random() < 0.64
        ? tones[2]
        : t < 0.68 || random() < 0.23
          ? tones[1]
          : tones[0];
    b.part(leaves, tone, x + Math.cos(a) * d, y + rise, z + Math.sin(a) * d, {
      outline: false,
      still: true,
      rotation: [0, -a, -t * 0.57],
      scale: [size, size * (spreading ? 0.93 : 1.23), size],
    });
  }
}

// Broad heart-shaped blades with a raised midrib, hanging in local +Z.
function ivyLeaf() {
  const edge = [
    [0, 0],
    [-0.36, 0.06],
    [-0.48, -0.23],
    [-0.33, -0.57],
    [0, -1],
    [0.33, -0.57],
    [0.48, -0.23],
    [0.36, 0.06],
  ] as const;
  const points = [0, -0.36, 0.14];
  const faces: number[] = [];
  for (const [i, [x, y]] of edge.entries()) {
    points.push(x, y, -y * 0.17);
    faces.push(0, i + 1, ((i + 1) % edge.length) + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setIndex([...faces, ...faces.reverse()]);
  const normals = [0, 0.6, 0.8];
  for (const [x] of edge)
    normals.push(...new THREE.Vector3(x, 0.53, 0.84).normalize());
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}
const ivy = ivyLeaf();

export function trailingIvy(
  b: ToonBuilder,
  x: number,
  z: number,
  facing: number,
  length: number,
  y = 0,
) {
  const random = seeded(1 + Math.abs(Math.round(x * 21763 + z * 5923)));
  const frame = new THREE.Matrix4()
    .makeRotationY(facing)
    .setPosition(x, y + 0.015, z);
  const phase = random() * 2 * Math.PI;
  function strand(root: Point, drop: number, drift: number, scale: number) {
    const count = Math.ceil(drop / 0.14);
    let previous = root;
    for (let i = 1; i <= count; i++) {
      const t = i / count;
      const point: Point = [
        root[0] +
          drift * t +
          0.073 * Math.sin(phase + t * 5) * Math.sin(t * Math.PI),
        root[1] - t * drop,
        root[2] +
          (1 - Math.exp(-t * 12)) * (scale === 1 ? 0.25 : 0.04) +
          0.04 * Math.sin(t * 7),
      ];
      b.beam(
        previous,
        point,
        0.013 * scale,
        'pine',
        0.011 * scale,
        { outline: false, still: true },
        4,
      );
      for (const side of [-1, 1]) {
        if (t > 0.6 && random() < 0.36) continue;
        const size = (0.21 + random() * 0.115) * (1 - t * 0.56) * scale;
        const tone: Tone =
          random() < 0.25 ? 'pineLight' : side === 1 ? 'leafDeep' : 'pine';
        b.part(ivy, tone, ...point, {
          outline: false,
          still: true,
          scale: [size, size, size],
          rotation: [
            -random() * 0.43,
            side * random() * 0.76,
            side * (0.34 + random() * 0.91),
          ],
        });
      }
      if (scale === 1 && i === 3 && count >= 6 && random() < 0.72)
        strand(
          point,
          drop * (0.32 + random() * 0.27),
          drift > 0 ? -0.26 : 0.26,
          0.69,
        );
      previous = point;
    }
  }
  b.withTransform(frame, () =>
    strand([0, 0, 0], length, (random() - 0.5) * 0.46, 1),
  );
}

// Cupped petals with a ridge down the centre, visible from both sides.
function corolla(count: number, lift: number) {
  const points: number[] = [],
    normals: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = (2 * Math.PI * i) / count;
    const c = Math.cos(a),
      s = Math.sin(a);
    const width = 1.74 / count;
    const start = points.length / 3;
    for (const [r, h, w] of [
      [0, 0, 0],
      [0.53, 0.07, -width],
      [1, lift, 0],
      [0.53, 0.07, width],
      [0.62, 0.21, 0],
    ] as const) {
      points.push(c * r - s * w, h, s * r + c * w);
      normals.push(...new THREE.Vector3(-c * lift, 1, -s * lift).normalize());
    }
    for (let j = 0; j < 4; j++)
      faces.push(start + 4, start + j, start + ((j + 1) % 4));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex([...faces, ...faces.reverse()]);
  return geo;
}
const petals = corolla(5, 0.32);
const lily = corolla(9, 0.49);

export function flower(
  b: ToonBuilder,
  x: number,
  y: number,
  z: number,
  r: number,
  tone: Tone,
  waterLily = false,
) {
  const plain = { outline: false, still: true };
  const angle = x * 12.3 + z * 9.4;
  b.part(waterLily ? lily : petals, tone, x, y, z, {
    ...plain,
    scale: [r, r, r],
    rotation: [0, angle, 0],
  });
  if (waterLily)
    b.part(lily, 'blossomLight', x, y + r * 0.1, z, {
      ...plain,
      scale: [r * 0.66, r * 1.28, r * 0.66],
      rotation: [0, angle + Math.PI / 9, 0],
    });
  b.ball(r * 0.24, 'pollen', x, y + r * 0.23, z, [1, 0.81, 1], plain, 0);
}
