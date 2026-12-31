import { gustAt } from './wind';
import * as THREE from 'three';
import { cherrySwing, sakuraTrees } from './layout';
import { summitTrees } from './summit';
import {
  cherryTones,
  palette,
  seeded,
  type Tone,
  ToonBuilder,
  type SharedUniforms,
} from './toon';

const bloomTones = {
  pink: [
    'cherryShade',
    'cherryRose',
    'blossomDeep',
    'blossom',
    'blossomLight',
    'petalTip',
    'cherryWhite',
  ],
  violet: [
    'violetDeep',
    'violetDeep',
    'violet',
    'violet',
    'violetLight',
    'violetLight',
    'violetTop',
  ],
} as const satisfies Record<keyof typeof cherryTones, readonly Tone[]>;

type Cherry = {
  sacred: boolean;
  fullCrown?: boolean;
  color: keyof typeof cherryTones;
  seed: number;
};

// The court and rim use the same local model. Turn the longest bough
// towards open space and keep the younger crowns narrower than the old one.
const cherries = [
  ...sakuraTrees,
  ...summitTrees.flatMap(([species, x, z, scale]) =>
    species === 'sakura' ? [{ x, y: 0, z, scale }] : [],
  ),
].map(({ x, y, z, scale }, index) => {
  const sacred = index === 0;
  const yaw = sacred ? 0 : x < 0 ? 0.42 : z > 3 ? 1.12 : 4.08;
  const height = scale / sakuraTrees[0]!.scale;
  const spread = sacred ? 1 : height * 0.81;
  const matrix = new THREE.Matrix4()
    .makeRotationY(yaw)
    .scale(new THREE.Vector3(spread, height, spread))
    .setPosition(x, y, z);
  return {
    sacred,
    matrix,
    color: !sacred && x < 0 ? 'violet' : 'pink',
    seed: sacred ? 62243 : Math.round((x + 12) * 7193 + (z + 10) * 463),
  } satisfies Cherry & { matrix: THREE.Matrix4 };
});
const tau = Math.PI * 2;
type Limb = [number, number, number, number];

// Stretch only the old crown above its first fork, leaving the roots,
// trunk and shimenawa at their original heights.
const crownStretch = 1.25 * 0.9;
function liftCrown(y: number, sacred: boolean) {
  if (!sacred) return y;
  // Keep the first fork and swing pivot fixed. Compress only the upper crown.
  const base = 2.2;
  const lower = Math.min(y, base);
  return (
    lower +
    Math.max(0, lower - 1.8) * 0.25 +
    Math.max(0, y - base) * crownStretch
  );
}
const crownMiddle = 4.5;
function crownScale(sacred: boolean) {
  return sacred ? 1.2 : 1;
}

function branchHeight(y: number, sacred: boolean) {
  const scale = (4 / 3) * crownScale(sacred);
  return liftCrown(
    y +
      (y - crownMiddle) *
        (scale - 1) *
        THREE.MathUtils.smoothstep(y, 1.8, 3.25),
    sacred,
  );
}

// Local branch tips, with the spread of each spray. Leave windows into the
// crown and lift the east branches above the roof.
const sprays: Limb[] = [
  [-4.39, 3.54, -0.42, 0.96],
  [-3.35, 4.03, 0.22, 1.19],
  [-3.28, 3.67, -1.59, 1.15],
  [-2.42, 4.84, -1.23, 1.32],
  [-1.94, 4.58, 1.38, 1.14],
  [-2.96, 3.72, 2.21, 0.71],
  [-1.08, 5.39, -0.09, 1.26],
  [0.12, 5.99, -0.68, 1.18],
  [1.55, 5.67, -0.28, 1.17],
  [-0.71, 5.16, -2.41, 1.15],
  [0.76, 4.73, -2.78, 1.13],
  [2.11, 4.91, -1.78, 0.99],
  [0.27, 4.91, 1.45, 1.16],
  [1.73, 4.61, 1.23, 1.19],
  [2.73, 4.06, 0.61, 0.78],
  [-0.44, 4.02, 2.63, 0.83],
  [-1.42, 3.65, 3.03, 0.68],
  [0.82, 4.17, 2.32, 0.77],
];

// Branch tips on the old tree, including the north side and the hall.
const oldSprays: Limb[] = [
  // Fan out in depth near the base and taper towards the crown.
  ...sprays.map(([x, y, z, r]): Limb => [
    x,
    y,
    z * (1 + 0.37 * (1 - THREE.MathUtils.smoothstep(y, 4.1, 5.5))),
    r,
  ]),
  [-2.54, 4.21, -3.24, 1.03],
  [-1.57, 3.76, -3.72, 1.07],
  [-1.84, 5.12, -2.02, 1.09],
  [0.03, 3.93, -4.38, 1.02],
  [1.94, 4.13, -3.51, 0.99],
  [0.38, 5.44, -1.85, 1.0],
  [-0.45, 4.65, -3.29, 1.04],
  // The outer east fork clears the ridge, with a lower tier above the eaves.
  [4.08, 4.8, -0.53, 0.93],
  [2.96, 4.98, -1.77, 1.02],
  [2.64, 5.26, 0.17, 1.12],
  [4.12, 4.48, 1.48, 0.93],
  [3.29, 4.72, 0.71, 1.03],
  [3.3, 4.14, 1.92, 0.82],
  [4.27, 4.32, 1.95, 0.84],
  [3.66, 4.56, -2.28, 0.89],
];

// Share the actual canopy positions with the falling petals.
export function cherryPetalStart(i: number) {
  // Half the petals come from the large crown. Cycle the other half
  // through the smaller trees, sampling different sprays on each visit.
  const visit = Math.floor(i / 2);
  const smallCount = cherries.length - 1;
  const tree = cherries[i % 2 ? 1 + (visit % smallCount) : 0]!;
  const tip = tree.sacred ? visit : Math.floor(visit / smallCount) * 7;
  const tips = tree.sacred ? oldSprays : sprays;
  const [x, y, z, r] = tips[tip % tips.length]!;
  const a = visit * 2.39996;
  const position = new THREE.Vector3(
    x + Math.cos(a) * r * 0.69,
    branchHeight(y, tree.sacred) - 0.34 * r * crownScale(tree.sacred),
    z + Math.sin(a) * r * 0.69,
  ).applyMatrix4(tree.matrix);
  return { position, color: palette[cherryTones[tree.color].base] };
}

// Sweep fluted, tapering cross-sections along a bent branch. Transport the
// same radial axis between rings so bark ridges turn with the wood.
function limb(b: ToonBuilder, path: Limb[], sides: number, sacred: boolean) {
  const curve = new THREE.CatmullRomCurve3(
    path.map(([x, y, z]) => new THREE.Vector3(x, branchHeight(y, sacred), z)),
  );
  const segments = (path.length - 1) * 3;
  const frames = curve.computeFrenetFrames(segments, false);
  const xyz: number[] = [],
    indices: number[] = [];
  for (let j = 0; j <= segments; j++) {
    const t = j / segments,
      center = curve.getPoint(t);
    const k = Math.min(path.length - 2, Math.floor(j / 3));
    const r = THREE.MathUtils.lerp(path[k]![3], path[k + 1]![3], j / 3 - k);
    for (let i = 0; i < sides; i++) {
      const a = t * 0.57 + (i * tau) / sides;
      const radius =
        r * (1 + 0.085 * Math.cos(5 * a + t) + 0.04 * Math.sin(3 * a));
      xyz.push(
        ...center
          .clone()
          .addScaledVector(frames.normals[j]!, Math.cos(a) * radius)
          .addScaledVector(frames.binormals[j]!, Math.sin(a) * radius),
      );
      if (!j) continue;
      const u = j * sides + i,
        v = j * sides + ((i + 1) % sides);
      indices.push(u - sides, v - sides, u, u, v - sides, v);
      if (sides >= 10 && i % 4 === 1 && j < segments * 0.72) {
        const from = new THREE.Vector3().fromArray(xyz, 3 * (u - sides));
        const to = new THREE.Vector3().fromArray(xyz, 3 * u);
        b.beam(
          from.toArray(),
          to.toArray(),
          0.064 * r,
          'barkRidge',
          0.048 * r,
          { outline: false },
          5,
        );
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  b.part(geo, 'bark', 0, 0, 0, { outline: sides >= 10 });
}

function trunk(b: ToonBuilder, sacred: boolean) {
  limb(
    b,
    [
      [0, -0.24, 0, 0.63],
      [0.16, 0.91, 0.04, 0.44],
      [0.23, 1.58, -0.04, 0.42],
      [-0.22, 2.43, -0.16, 0.34],
      [-0.3, 3.33, -0.43, 0.27],
      [0.25, 4.57, -0.64, 0.16],
      [0.12, 6, -0.68, 0.035],
    ],
    16,
    sacred,
  );
  const random = seeded(18345);
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8 + random() * 0.43;
    const root = (length: number, h: number, r: number, bend = 0): Limb => [
      Math.cos(a + bend) * length,
      h,
      Math.sin(a + bend) * length,
      r,
    ];
    limb(
      b,
      [
        root(0.23, 0.51, 0.21),
        root(0.63, sacred ? 0.01 : 0.18, 0.19, 0.14),
        root(1.16, sacred ? -0.45 : 0.01, 0.13, 0.06),
        root(1.54 + random() * 0.22, sacred ? -0.98 : -0.14, 0.027, -0.11),
      ],
      7,
      sacred,
    );
  }
  if (!sacred) return;
  // Braided rope and folded paper follow the trunk through its first bend.
  for (let j = 0; j < 2; j++) {
    const pts = Array.from({ length: 80 }, (_, i) => {
      const a = (i * tau) / 80,
        twist = a * 13 + j * Math.PI;
      const r = 0.51 + 0.029 * Math.cos(twist);
      return new THREE.Vector3(
        0.16 + r * Math.cos(a),
        0.97 + 0.033 * Math.sin(twist) + 0.048 * Math.sin(a * 3),
        0.04 + r * Math.sin(a),
      );
    });
    b.part(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts, true),
        144,
        0.044,
        6,
        true,
      ),
      'straw',
      0,
      0,
      0,
      { outline: false },
    );
  }
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 7;
    for (let k = 0; k < 4; k++) {
      const r = 0.56 + k * 0.042;
      b.box(
        0.103,
        0.15,
        0.019,
        'paper',
        0.16 + r * Math.cos(a) + (k % 2) * 0.056 * Math.sin(a),
        0.87 - k * 0.108,
        0.04 + r * Math.sin(a) - (k % 2) * 0.056 * Math.cos(a),
        {
          rotation: [-0.23, Math.PI / 2 - a, k % 2 ? 0.45 : -0.45],
          outline: false,
        },
      );
    }
  }
}

// Build the flowers in colour batches. Each one faces out of its own spray,
// so the back and underside of the tree have the same detail as the front.
function makeFlowers(b: ToonBuilder, { sacred, color }: Cherry) {
  const batches = new Map<Tone, number[]>();
  let pollenCandidates = 0;
  function batch(tone: Tone) {
    if (!batches.has(tone)) batches.set(tone, []);
    return batches.get(tone)!;
  }
  function bloom(
    center: THREE.Vector3,
    n: THREE.Vector3,
    r: number,
    tone: Tone,
    phase: number,
    thinInterior = false,
  ) {
    // Count even the culled flowers so the gold accents stay in place.
    const hasPollen = (sacred || r > 0.32) && pollenCandidates++ % 5 === 0;
    if (thinInterior && !hasPollen) return;
    const u = new THREE.Vector3(n.z, 0, -n.x).normalize();
    const v = new THREE.Vector3().crossVectors(n, u);
    const petals = batch(tone);
    const middle = hasPollen
      ? center.clone().addScaledVector(n, 0.035 * r)
      : null;
    for (let j = 0; j < 5; j++) {
      const a = phase + (tau * j) / 5;
      const dir = u
        .clone()
        .multiplyScalar(Math.cos(a))
        .addScaledVector(v, Math.sin(a));
      const side = new THREE.Vector3().crossVectors(n, dir);
      const point = (out: number[], x: number, y: number) => {
        const along = x * r,
          across = y * r,
          lift = along * 0.105;
        out.push(
          center.x + dir.x * along + side.x * across + n.x * lift,
          center.y + dir.y * along + side.y * across + n.y * lift,
          center.z + dir.z * along + side.z * across + n.z * lift,
        );
      };
      // Each fan keeps its own corners so adjacent petals retain the crease.
      petals.push(center.x, center.y, center.z);
      point(petals, 0.48, -0.35);
      if (sacred) {
        point(petals, 0.95, -0.32);
        point(petals, 0.83, 0);
        point(petals, 0.95, 0.32);
      } else {
        point(petals, 0.97, -0.24);
        point(petals, 0.97, 0.24);
      }
      point(petals, 0.48, 0.35);
      if (middle) {
        const pollen = batch('pollen');
        pollen.push(middle.x, middle.y, middle.z);
        point(pollen, 0.19, -0.14);
        point(pollen, 0.19, 0.14);
      }
    }
  }
  function finish() {
    for (const [tone, xyz] of batches) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
      if (tone !== 'pollen') {
        const stride = sacred ? 6 : 5;
        const count = xyz.length / 3;
        const indices = new Uint32Array((count / stride) * (stride - 2) * 3);
        let offset = 0;
        for (let i = 0; i < count; i += stride) {
          for (let j = 1; j < stride - 1; j++) {
            indices[offset++] = i;
            indices[offset++] = i + j;
            indices[offset++] = i + j + 1;
          }
        }
        geo.setIndex(new THREE.BufferAttribute(indices, 1));
      }
      // Diffuse light through translucent petals. Keep the whorls legible
      // without lighting each tiny facet as a separate hard surface.
      geo.computeVertexNormals();
      const normals = geo.getAttribute('normal');
      const n = new THREE.Vector3();
      for (let i = 0; i < normals.count; i++) {
        n.fromBufferAttribute(normals, i);
        n.y += 1.55;
        n.normalize();
        normals.setXYZ(i, n.x, n.y, n.z);
      }
      b.part(geo, tone, 0, 0, 0, { outline: false });
    }
  }
  return {
    bloom,
    finish,
    sacred,
    tones: cherryTones[color],
    gradient: bloomTones[color],
  };
}

// Alternate upright buds and outward-facing blossoms within each spray.
function floweringSpray(
  b: ToonBuilder,
  flowers: ReturnType<typeof makeFlowers>,
  random: () => number,
  center: THREE.Vector3,
  r: number,
  fill = false,
) {
  const phase = random() * tau;
  const { sacred, gradient } = flowers;
  const rise = sacred ? crownStretch : 1;
  // Fewer, larger flowers read better on the small cliff and garden trees.
  const count = Math.ceil(sacred ? 3 + 16 * r * r : 1 + 7 * r * r);
  const blooms = sacred ? 10 : 7;
  for (let i = 0; i < count; i++) {
    const angle = phase + i * 2.4 + random() * 0.36;
    const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const reach = r * (0.39 + 0.65 * random());
    const tip = center.clone().addScaledVector(out, reach);
    tip.y += (random() - 0.4) * r * 1.34 * rise;
    // Let the uppermost flowers overhang the wood, keeping the skyline airy.
    tip.y -= Math.max(0, tip.y - liftCrown(7.35, sacred)) * 0.21;
    if (sacred) {
      // Round the summit, leaving the low, spreading boughs free to overhang.
      const dome = Math.max(4.25, 8.58 - 0.16 * (tip.x ** 2 + tip.z ** 2));
      tip.y -= Math.max(0, tip.y - dome) * 0.76;
    }
    const stem = tip.clone();
    stem.y -= Math.max(0, stem.y - liftCrown(7.1, sacred)) * 0.52;
    const fork = center.clone().lerp(stem, 0.47);
    fork.y -= 0.11 * r;
    // Independent infill sits among existing branches and needs no extra twigs.
    if (!sacred && !fill) {
      b.beam(
        center.toArray(),
        fork.toArray(),
        0.023,
        'twig',
        0.014,
        { outline: false },
        4,
      );
      b.beam(
        fork.toArray(),
        stem.toArray(),
        0.015,
        'twig',
        0.006,
        { outline: false },
        4,
      );
    }
    const spread = (0.15 + random() * 0.084) * (sacred ? 1.075 : 1.46);
    const level =
      ((tip.y - liftCrown(2.25, sacred)) / rise) * (sacred ? 1.32 : 1.16) +
      random() * 0.86;
    for (let k = 0; k < blooms; k++) {
      const a = angle + k * 2.4;
      const normal = new THREE.Vector3(
        Math.cos(a),
        (random() - 0.42) * 2.4,
        Math.sin(a),
      ).normalize();
      const pos = fork
        .clone()
        .lerp(tip, k / (blooms - 1))
        .addScaledVector(normal, spread * 0.72);
      const tone =
        gradient[
          THREE.MathUtils.clamp(
            Math.floor(level + normal.y * 0.65 + random()),
            0,
            gradient.length - 1,
          )
        ]!;
      const size = spread * (0.76 + 0.55 * random());
      // Scallop the low overhang at the eaves, clear of the swing lashings.
      // Draw all random samples first so the other sprays keep their positions.
      if (
        fill &&
        center.x > 3.25 &&
        center.z > 3 &&
        pos.y < 3.03 + 0.19 * Math.sin(angle)
      )
        continue;
      // Open up the middle of each old bough. Keep the ends and all the
      // primary flowers of the independent sprays that shape the crown.
      const thin =
        sacred &&
        !fill &&
        (k === 2 || k === 4 || k === 5 || (k === 1 && i % 5 < 2));
      flowers.bloom(pos, normal, size, tone, a, thin);
      // Fill the inside of the spray without shifting its outer silhouette
      // or consuming random samples that determine the next branch.
      if (k % 3 === 1 && k < blooms - 1) {
        if (sacred && !fill && k < 7) continue;
        const inner = normal
          .clone()
          .applyAxisAngle(THREE.Object3D.DEFAULT_UP, 1.2);
        const bud = pos
          .clone()
          .addScaledVector(inner, spread * 0.72)
          .lerp(fork, 0.26);
        flowers.bloom(bud, inner, size * 0.92, tone, a + 1.2, sacred && k < 7);
      }
    }
  }
}

// A few tips arch beyond the canopy and carry small clusters of buds.
function trailingTwig(
  b: ToonBuilder,
  flowers: ReturnType<typeof makeFlowers>,
  start: THREE.Vector3,
  angle: number,
  length: number,
) {
  const { tones } = flowers;
  const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
  let last = start;
  for (let k = 1; k <= 7; k++) {
    const t = k / 7;
    const end = start
      .clone()
      .addScaledVector(
        out,
        length * ((1.08 + 0.24 * Math.cos(angle)) * t - 0.55 * t * t),
      );
    end.y -= length * t;
    b.beam(
      last.toArray(),
      end.toArray(),
      0.021 - 0.012 * t,
      'twig',
      0.019 - 0.013 * t,
      { outline: false },
      5,
    );
    last = end;
    const radius = 0.102 - 0.064 * t;
    for (let j = 0; j < 5 - k * 0.49; j++) {
      const a = angle + k * 2.4 + j * 2.4;
      const n = new THREE.Vector3(Math.cos(a), -0.32, Math.sin(a)).normalize();
      const bud = end.clone().addScaledVector(n, radius);
      flowers.bloom(bud, n, radius * 1.78, j % 2 ? tones.deep : tones.base, a);
    }
  }
}

export function buildSummitCherries(b: ToonBuilder) {
  for (const tree of cherries)
    b.withTransform(tree.matrix, () => buildCherry(b, tree));
}

export function buildLedgeCherry(
  b: ToonBuilder,
  random: () => number,
  x: number,
  y: number,
  z: number,
  size: number,
  color: Cherry['color'],
  fullCrown = false,
) {
  const matrix = new THREE.Matrix4()
    .makeRotationY(random() * tau)
    .scale(new THREE.Vector3(0.42, 0.56, 0.42).multiplyScalar(size))
    .setPosition(x, y, z);
  b.withTransform(matrix, () =>
    buildCherry(b, {
      sacred: false,
      fullCrown,
      color,
      seed: 1 + Math.floor(random() * 100000),
    }),
  );
}

function buildCherry(b: ToonBuilder, tree: Cherry) {
  const { sacred, seed } = tree;
  trunk(b, sacred);
  const flowers = makeFlowers(b, tree);
  const random = seeded(seed);
  // Main branch, two subsidiary forks and their terminal sprays.
  const arms: [Limb[], number[]][] = [
    [
      [
        [0.2, 1.54, -0.05, 0.31],
        [-0.74, 2.24, -0.16, 0.27],
        [-2.13, 2.67, -0.44, 0.2],
        [-3.51, 3.25, -0.37, 0.109],
        [-4.39, 3.54, -0.42, 0.026],
      ],
      [0, 1, 2],
    ],
    [
      [
        [-0.12, 2.36, -0.13, 0.27],
        [-0.97, 3.45, 0.13, 0.2],
        [-1.79, 3.91, 0.44, 0.11],
        [-2.09, 4.5, 1.28, 0.03],
      ],
      [4, 5, 3],
    ],
    [
      [
        [-0.29, 3.25, -0.4, 0.2],
        [-0.72, 4.32, -0.02, 0.16],
        [-0.51, 5.14, -0.35, 0.09],
        [0.12, 5.99, -0.68, 0.025],
      ],
      [7, 6, 8],
    ],
    [
      [
        [-0.17, 2.54, -0.25, 0.24],
        [-0.31, 3.31, -1.31, 0.19],
        [0.48, 4.23, -1.83, 0.13],
        [0.76, 4.73, -2.78, 0.035],
      ],
      [10, 9, 11],
    ],
    [
      [
        [0.17, 1.76, -0.03, 0.265],
        [0.89, 2.58, 0.19, 0.21],
        [1.12, 3.49, 0.78, 0.17],
        [2.04, 3.75, 0.93, 0.086],
        [2.73, 4.06, 0.61, 0.028],
      ],
      [14, 13, 12],
    ],
    [
      [
        [-0.19, 2.36, -0.08, 0.2],
        [-0.03, 2.94, 0.94, 0.15],
        [-0.55, 3.25, 1.88, 0.091],
        [-0.44, 4.02, 2.63, 0.034],
      ],
      [15, 16, 17],
    ],
  ];
  if (sacred) {
    arms.push(
      [
        [
          [-0.31, 3.31, -1.31, 0.165],
          [-1.24, 3.66, -1.83, 0.13],
          [-1.92, 3.83, -2.3, 0.085],
          [-2.54, 4.21, -2.68, 0.028],
        ],
        [18, 19, 20],
      ],
      [
        [
          [-0.31, 3.31, -1.31, 0.14],
          [0.16, 3.7, -2.02, 0.1],
          [0.31, 3.73, -2.56, 0.08],
          [0.03, 3.93, -2.97, 0.023],
        ],
        [21, 22, 23, 24],
      ],
      [
        [
          [0.89, 2.58, 0.19, 0.21],
          [1.47, 3.57, -0.4, 0.188],
          [2.6, 4.15, -0.58, 0.145],
          [3.56, 4.71, -0.8, 0.09],
          [4.64, 4.92, -0.53, 0.028],
        ],
        [25, 26, 27],
      ],
      [
        [
          [1.12, 3.49, 0.78, 0.16],
          [2.16, 3.9, 1.16, 0.125],
          [3.33, 4.05, 1.31, 0.089],
          [4.12, 4.48, 1.48, 0.024],
        ],
        [28, 29, 30, 31],
      ],
      [
        [
          [2.6, 4.15, -0.58, 0.11],
          [3.33, 4.32, -1.32, 0.065],
          [4.18, 4.78, -1.68, 0.023],
        ],
        [32],
      ],
    );
    // The last node of each branch meets its first spray.
    for (const [path, tips] of arms) {
      const [x, y, z] = oldSprays[tips[0]!]!;
      const tip = path[path.length - 1]!;
      path[path.length - 1] = [x, y, z, tip[3]];
    }
    swingBranch(b);
  }
  const canopy = sacred ? oldSprays : sprays;
  for (const [path, tips] of arms) {
    limb(b, path, 10, sacred);
    for (const [i, id] of tips.entries()) {
      const [x, y, z, r] = canopy[id]!;
      const [ax, ay, az] = path[path.length - (i ? 3 : 2)]!;
      const joint = new THREE.Vector3(
        ax * 0.41 + x * 0.59,
        ay * 0.52 + y * 0.48 - 0.14,
        az * 0.37 + z * 0.63,
      );
      limb(
        b,
        [
          [ax, ay, az, 0.101],
          [...joint.toArray(), 0.065],
          [x, y, z, 0.024],
        ],
        6,
        sacred,
      );
      joint.y = branchHeight(joint.y, sacred);
      const center = new THREE.Vector3(x, branchHeight(y, sacred), z);
      floweringSpray(b, flowers, random, center, r);
      for (let j = 0; j < (sacred && id < sprays.length ? 5 : 3); j++) {
        const a = j * 2.4 + id,
          reach = r * (0.66 + random() * 0.51);
        const tip = center
          .clone()
          .add(
            new THREE.Vector3(
              Math.cos(a) * reach,
              (random() - 0.61) *
                r *
                1.04 *
                crownScale(sacred) *
                (sacred ? crownStretch : 1),
              Math.sin(a) * reach,
            ),
          );
        if (!sacred || j === 0) {
          const elbow = tip.clone().lerp(joint, 0.34);
          elbow.y -= 0.13;
          b.beam(joint.toArray(), elbow.toArray(), 0.044, 'bark', 0.026, {
            outline: false,
          });
          b.beam(elbow.toArray(), tip.toArray(), 0.029, 'twig', 0.011, {
            outline: false,
          });
        }
        floweringSpray(b, flowers, random, tip, r * (0.34 + random() * 0.25));
        if (
          y < 4.9 &&
          (id + j) % 3 === 0 &&
          x * Math.cos(a) + z * Math.sin(a) > 0.35
        )
          trailingTwig(b, flowers, tip, a, 0.62 + random() * 0.55);
      }
    }
  }
  if (sacred || tree.fullCrown) {
    const fillRandom = seeded(72136);
    for (const [x, y, z, r] of sacred ? crownFill : shrineFill) {
      const center = new THREE.Vector3(x, branchHeight(y, sacred), z);
      floweringSpray(b, flowers, fillRandom, center, r, true);
    }
  }
  flowers.finish();
}

// Counterbalance the long west bough and soften the gaps under the shrine cherry.
const shrineFill: Limb[] = [
  [4.06, 3.53, -0.36, 1.04],
  [3.39, 3.82, 1.41, 1.08],
  [3.18, 4.05, -1.72, 1.11],
  [2.78, 4.64, -0.12, 1.2],
  [1.43, 3.61, 2.87, 1.03],
  [2.4, 3.5, 2.17, 0.92],
  [0.15, 3.67, 3.39, 0.91],
  [-2.16, 3.74, 2.37, 0.92],
  [-3.57, 3.54, 1.24, 0.87],
  [-2.84, 3.62, 0.98, 0.94],
  [-2.25, 3.54, -0.12, 0.95],
  [-2.94, 4.35, -0.7, 1.03],
  [-1.22, 4.31, -1.67, 1.02],
  [2.15, 3.75, 0.36, 1.04],
  [-2.43, 3.86, -2.45, 0.99],
  [-0.85, 3.7, -3.15, 1.04],
  [1.21, 3.66, -3.05, 0.96],
  [2.41, 3.7, -2.47, 0.94],
  [1.54, 4.18, -1.22, 1.1],
  [-1.41, 4.03, 0.45, 1.05],
  [0.2, 4.97, 0.14, 1.14],
  [-1.64, 5.17, 0.96, 1.02],
  [1.47, 5.04, 1.63, 1.07],
  [-2.72, 3.49, -1.24, 0.93],
  [-3.63, 3.72, -1.06, 0.88],
];

// Independent sprays shape the silhouette without a lattice of dark twigs.
// Their seed is separate so adjustments never reshuffle the main branches.
const crownFill: Limb[] = [
  // Lower forks, front and back.
  [-3.26, 3.31, 0.68, 0.82],
  [-2.25, 3.45, 1.18, 1.03],
  [-1.56, 3.29, 0.51, 0.88],
  [-2.62, 3.46, -1.12, 0.96],
  [-1.18, 3.64, 2.06, 1.03],
  [-0.32, 3.4, 1.55, 0.94],
  [0.6, 3.57, 2.26, 1.04],
  [1.52, 3.36, 1.57, 0.86],
  [-1.16, 3.39, -1.52, 0.92],
  [0.19, 3.51, -1.94, 1.02],
  [1.27, 3.36, -1.18, 0.84],
  // Fill down to the swing lashings.
  [0.82, 3.29, 0.45, 0.8],
  [1.94, 3.56, 0.58, 1.02],
  [2.38, 3.32, -0.86, 0.89],
  [2.83, 3.51, -1.44, 0.92],
  [2.81, 3.48, 1.63, 1.02],
  [3.22, 3.65, 0.91, 0.93],
  [3.18, 3.35, -0.59, 0.74],
  [0.37, 3.05, 0.71, 0.65],
  [1.14, 3.94, 2.58, 0.91],
  [-1.61, 3.31, 1.82, 0.67],
  [-0.6, 3.88, 2.85, 0.92],
  [0.08, 3.06, -0.52, 0.53],
  [2.29, 3.18, -0.35, 0.51],
  // Low clusters reaching around the front eaves.
  [3.75, 3.91, 2.58, 0.96],
  [3.56, 3.62, 3.37, 0.84],
  [3.88, 3.81, 3.29, 0.83],
  [3.62, 4.06, 2.64, 0.87],
  [3.37, 3.47, 3.14, 0.89],
  // Outer front rim.
  [-3.12, 3.58, 3.45, 1.02],
  [-1.46, 3.55, 4.49, 0.96],
  [0.12, 3.72, 4.86, 1.08],
  [1.69, 3.6, 4.3, 1.1],
  [2.8, 3.81, 3.89, 0.91],
  // Outer rear rim.
  [-3.58, 3.6, -2.96, 0.92],
  [-2.38, 3.53, -4.13, 0.97],
  [-0.61, 3.64, -4.82, 1.05],
  [1.26, 3.61, -4.56, 1.03],
  [2.78, 3.7, -3.83, 1.04],
  [3.65, 3.94, -2.86, 0.85],
  // Shoulders above the front rim.
  [-2.36, 4.55, 2.94, 0.98],
  [-0.96, 4.73, 3.55, 0.94],
  [0.52, 4.58, 3.89, 0.99],
  [1.92, 4.51, 3.18, 1.1],
  [2.94, 4.38, 2.37, 0.91],
  // Rounded cap.
  [-1.51, 5.19, 1.95, 1.01],
  [0.16, 5.27, 2.52, 1.07],
  [1.49, 5.2, 1.88, 0.98],
  [-1.06, 5.74, 0.84, 0.87],
  [0.56, 5.88, 0.91, 0.88],
  [1.26, 5.67, -1.12, 0.85],
  // Edge of the eaves.
  [3.75, 3.34, 3.66, 0.79],
  [3.64, 3.56, 3.45, 0.73],
  // Western shoulder.
  [-3.82, 4.48, 1.35, 1.04],
  [-3.49, 4.5, -1.72, 1.04],
  [-2.66, 5.05, -0.76, 1.1],
  [-2.46, 5.13, 1.12, 0.93],
  [-1.53, 5.69, -0.06, 0.86],
  // Close the arc at the summit and soften the edge above the hall.
  [-0.04, 6.06, 0.12, 0.79],
  [-0.89, 5.81, -1.12, 0.84],
  [0.67, 5.71, 1.48, 0.83],
  [3.6, 3.63, 3.54, 0.67],
  [3.68, 3.92, 3.02, 0.75],
  // Round out the west rim above the pool and the northeast shoulder.
  [-4.53, 3.47, -1.93, 0.99],
  [-4.88, 3.49, -0.48, 1.01],
  [-4.48, 3.62, 1.34, 1.05],
  [-4.05, 4.13, -0.85, 0.95],
  [-3.21, 4.91, -0.52, 0.84],
  [3.33, 4.23, -2.91, 0.95],
  [2.54, 4.57, -3.28, 0.97],
  [1.36, 4.67, -3.65, 0.91],
  [1.81, 5.15, -2.65, 0.88],
  [3.54, 4.28, -0.73, 0.85],
  [3.55, 4.16, 1.04, 0.82],
  [2.48, 5.23, 1.4, 0.92],
  [2.24, 5.61, 0.44, 0.87],
  [1.13, 5.39, -2.18, 0.88],
  [-2.48, 5.35, 0.09, 0.9],
  [3.02, 3.6, -1.84, 0.94],
  [3.21, 3.69, 0.12, 0.68],
  [-2.05, 3.51, -3.63, 0.77],
  [0.08, 5.79, 1.91, 0.79],
  [-3.93, 4.77, 0.26, 0.76],
  [-4.47, 3.38, 0.69, 0.78],
  [3.57, 4.48, -2.01, 0.8],
  // Stagger the rear fringe so the lower forks stay covered in oblique views.
  [-0.29, 3.37, -4.35, 0.78],
  [-1.27, 3.28, -3.71, 0.76],
  [0.59, 3.32, -3.83, 0.73],
  [-1.59, 4.66, -3.42, 0.77],
  // Bridge the west and front rims above the pond in overhead views.
  [-3.78, 3.72, 2.38, 1.02],
  [-3.22, 4.22, 2.09, 0.66],
];

// A level fork above the western shelf carries both lashings. The ropes
// rotate about the line between the knots, not the centre of the branch.
const swingBranchY = 2.98;
const tieDrop = 0.22;
function swingBranch(b: ToonBuilder) {
  const tree = sakuraTrees[0]!;
  const x = cherrySwing.x - tree.x,
    z = cherrySwing.z - tree.z;
  const { halfSpan } = cherrySwing;
  limb(
    b,
    [
      [0.2, 1.54, -0.05, 0.26],
      [0.89, 2.58, 0.19, 0.215],
      [1.45, 2.88, -0.15, 0.18],
      [x - halfSpan, swingBranchY, z, 0.15],
      [x + halfSpan, swingBranchY, z, 0.12],
      // Carry the tip away from the lashings into the canopy behind them.
      [2.98, 3.08, -0.4, 0.088],
      [3.3, 3.26, -0.68, 0.05],
      [3.58, 3.51, -0.93, 0.018],
    ],
    12,
    true,
  );
  const y = branchHeight(swingBranchY, true);
  for (const side of [-1, 1]) {
    const anchor = x + side * halfSpan;
    const radius = side < 0 ? 0.16 : 0.13;
    for (const turn of [-1, 0, 1]) {
      b.part(
        new THREE.TorusGeometry(radius, 0.024, 7, 20),
        'swingRope',
        anchor + turn * 0.045,
        y,
        z,
        { rotation: [0, Math.PI / 2, 0], outline: false },
      );
    }
    b.ball(0.062, 'swingRope', anchor, y - tieDrop + 0.028, z, [1, 1.48, 1], {
      outline: false,
    });
  }
}

export function createCherrySwing(shared: SharedUniforms, ramp: THREE.Texture) {
  const { x, z, halfSpan, width, depth, seat, amplitude } = cherrySwing;
  const pivot = sakuraTrees[0]!.y + branchHeight(swingBranchY, true) - tieDrop;
  const length = pivot - seat;
  const b = new ToonBuilder();
  b.slab(width, depth, 0.07, -length, 'woodLight', 0, 0, 0.06);
  b.slab(
    width - 0.04,
    depth - 0.02,
    0.035,
    -length - 0.065,
    'woodDark',
    0,
    0,
    0.05,
    { outline: false },
  );
  for (const side of [-1, 1]) {
    const at = halfSpan * side;
    b.cylinder(
      0.028,
      0.028,
      length + 0.11,
      'swingRope',
      at,
      -(length + 0.11) / 2,
      0,
      10,
      { outline: false },
    );
    for (const y of [-0.07, -length + 0.065]) {
      b.cylinder(0.037, 0.037, 0.036, 'gold', at, y, 0, 10, { outline: false });
    }
    b.ball(0.052, 'swingRope', at, -length - 0.11, 0, [1, 0.87, 1], {
      outline: false,
    });
  }
  const root = b.build(shared, ramp);
  root.name = 'cherry-swing';
  root.position.set(x, pivot, z);
  const frequency = Math.sqrt(9.81 / length);
  return {
    root,
    update(time: number) {
      const gust = gustAt(time, root.position.x, root.position.z);
      root.rotation.x = amplitude * Math.sin(time * frequency) - 0.057 * gust;
    },
  };
}
