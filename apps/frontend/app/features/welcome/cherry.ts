import * as THREE from 'three';
import { sakuraTrees } from './layout';
import { summitTrees } from './summit';
import {
  cherryTones,
  palette,
  seeded,
  type Tone,
  type ToonBuilder,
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
type Point = THREE.Vector3Tuple;
type Limb = [number, number, number, number];

// Expand around the middle of the crown to keep the upper sprays in frame.
// Ease into the new branch heights above the trunk and its sacred rope.
const crownMiddle = 4.5;
function crownScale(sacred: boolean) {
  return sacred ? 1.2 : 1;
}

function branchHeight(y: number, sacred: boolean) {
  const scale = (4 / 3) * crownScale(sacred);
  return (
    y +
    (y - crownMiddle) * (scale - 1) * THREE.MathUtils.smoothstep(y, 1.8, 3.25)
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

// Share the actual canopy positions with the falling petals.
export function cherryPetalStart(i: number) {
  // Half the petals come from the large crown. Cycle the other half
  // through the smaller trees, sampling different sprays on each visit.
  const visit = Math.floor(i / 2);
  const smallCount = cherries.length - 1;
  const tree = cherries[i % 2 ? 1 + (visit % smallCount) : 0]!;
  const tip = tree.sacred ? visit : Math.floor(visit / smallCount) * 7;
  const [x, y, z, r] = sprays[tip % sprays.length]!;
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
  ) {
    const u = new THREE.Vector3(n.z, 0, -n.x).normalize();
    const v = new THREE.Vector3().crossVectors(n, u);
    const petals = batch(tone);
    // Keep one in five yellow centers without shifting the seeded branches.
    const middle =
      (sacred || r > 0.32) && pollenCandidates++ % 5 === 0
        ? center.clone().addScaledVector(n, 0.035 * r)
        : null;
    for (let j = 0; j < 5; j++) {
      const a = phase + (tau * j) / 5;
      const dir = u
        .clone()
        .multiplyScalar(Math.cos(a))
        .addScaledVector(v, Math.sin(a));
      const side = new THREE.Vector3().crossVectors(n, dir);
      const point = (x: number, y: number): Point =>
        center
          .clone()
          .addScaledVector(dir, x * r)
          .addScaledVector(side, y * r)
          .addScaledVector(n, x * r * 0.105)
          .toArray();
      const edge = sacred
        ? [
            point(0.48, -0.35),
            point(0.95, -0.32),
            point(0.83, 0),
            point(0.95, 0.32),
            point(0.48, 0.35),
          ]
        : [
            point(0.48, -0.35),
            point(0.97, -0.24),
            point(0.97, 0.24),
            point(0.48, 0.35),
          ];
      for (let k = 1; k < edge.length; k++)
        petals.push(...center, ...edge[k - 1]!, ...edge[k]!);
      if (middle)
        batch('pollen').push(
          ...middle,
          ...point(0.19, -0.14),
          ...point(0.19, 0.14),
        );
    }
  }
  function finish() {
    for (const [tone, xyz] of batches) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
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

// The tree flowers directly on branching spurs. Alternate upright
// buds and outward-facing blossoms, leaving sky between the longer sprays.
function floweringSpray(
  b: ToonBuilder,
  flowers: ReturnType<typeof makeFlowers>,
  random: () => number,
  center: THREE.Vector3,
  r: number,
) {
  const phase = random() * tau;
  const { sacred, gradient } = flowers;
  // Fewer, larger flowers read better on the small cliff and garden trees.
  const count = Math.ceil(sacred ? 3 + 16 * r * r : 1 + 7 * r * r);
  const blooms = sacred ? 10 : 7;
  for (let i = 0; i < count; i++) {
    const angle = phase + i * 2.4 + random() * 0.36;
    const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const reach = r * (0.39 + 0.65 * random());
    const tip = center.clone().addScaledVector(out, reach);
    tip.y += (random() - 0.4) * r * 1.34;
    // Let the uppermost flowers overhang the wood, keeping the skyline airy.
    tip.y -= Math.max(0, tip.y - 7.35) * 0.21;
    const stem = tip.clone();
    stem.y -= Math.max(0, stem.y - 7.1) * 0.52;
    const fork = center.clone().lerp(stem, 0.47);
    fork.y -= 0.11 * r;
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
    const spread = (0.15 + random() * 0.084) * (sacred ? 1 : 1.46);
    const level = (tip.y - 2.25) * (sacred ? 1.32 : 1.16) + random() * 0.86;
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
      flowers.bloom(pos, normal, size, tone, a);
      // Fill the inside of the spray without shifting its outer silhouette
      // or consuming random samples that determine the next branch.
      if (k % 3 === 1 && k < blooms - 1) {
        const inner = normal
          .clone()
          .applyAxisAngle(THREE.Object3D.DEFAULT_UP, 1.2);
        const bud = pos
          .clone()
          .addScaledVector(inner, spread * 0.72)
          .lerp(fork, 0.26);
        flowers.bloom(bud, inner, size * 0.92, tone, a + 1.2);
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
) {
  const matrix = new THREE.Matrix4()
    .makeRotationY(random() * tau)
    .scale(new THREE.Vector3(0.42, 0.56, 0.42).multiplyScalar(size))
    .setPosition(x, y, z);
  b.withTransform(matrix, () =>
    buildCherry(b, {
      sacred: false,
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
  for (const [path, tips] of arms) {
    limb(b, path, 10, sacred);
    for (const [i, id] of tips.entries()) {
      const [x, y, z, r] = sprays[id]!;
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
      for (let j = 0; j < (sacred ? 5 : 3); j++) {
        const a = j * 2.4 + id,
          reach = r * (0.66 + random() * 0.51);
        const tip = center
          .clone()
          .add(
            new THREE.Vector3(
              Math.cos(a) * reach,
              (random() - 0.61) * r * 1.04 * crownScale(sacred),
              Math.sin(a) * reach,
            ),
          );
        const elbow = tip.clone().lerp(joint, 0.34);
        elbow.y -= 0.13;
        b.beam(joint.toArray(), elbow.toArray(), 0.044, 'bark', 0.026, {
          outline: false,
        });
        b.beam(elbow.toArray(), tip.toArray(), 0.029, 'twig', 0.011, {
          outline: false,
        });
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
  flowers.finish();
}
