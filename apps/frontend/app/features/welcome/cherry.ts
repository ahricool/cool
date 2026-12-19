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

function crown(
  tones: (typeof cherryTones)[keyof typeof cherryTones],
  shade: number,
  mid: number,
) {
  const crownColors = [
    shade,
    mid,
    palette[tones.deep],
    palette[tones.base],
    palette[tones.light],
    palette[tones.top],
  ].map((hex) => new THREE.Color(hex));
  return { tones, crownColors };
}

const pink = crown(cherryTones.pink, palette.cherryShade, palette.cherryRose);
const violet = crown(cherryTones.violet, 0x51438b, palette.heatherShade);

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
  const spread = sacred ? 1 : height * 0.84;
  const matrix = new THREE.Matrix4()
    .makeRotationY(yaw)
    .scale(new THREE.Vector3(spread, height, spread))
    .setPosition(x, y, z);
  return {
    sacred,
    matrix,
    colors: !sacred && x < 0 ? violet : pink,
    seed: sacred ? 62243 : Math.round((x + 12) * 7193 + (z + 10) * 463),
  };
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
  return { position, color: palette[tree.colors.tones.base] };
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
function makeFlowers(
  b: ToonBuilder,
  { sacred, colors }: (typeof cherries)[number],
) {
  const batches = new Map<Tone, number[]>();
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
    const middle = center.clone().addScaledVector(n, 0.035 * r);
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
      const edge = [
        point(0.48, -0.29),
        point(0.89, -0.31),
        point(1, -0.12),
        point(0.88, 0),
        point(1, 0.12),
        point(0.89, 0.31),
        point(0.48, 0.29),
      ];
      for (let k = 1; k < edge.length; k++)
        petals.push(...center, ...edge[k - 1]!, ...edge[k]!);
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
      b.part(geo, tone, 0, 0, 0, { outline: false });
    }
  }
  return { bloom, finish, sacred, ...colors };
}

// Blend by height within the tree and by exposure within each spray.
function cluster(
  b: ToonBuilder,
  flowers: ReturnType<typeof makeFlowers>,
  random: () => number,
  center: THREE.Vector3,
  r: number,
) {
  const { tones, crownColors } = flowers;
  const phase = random() * tau;
  const height = 0.59 + random() * 0.26;
  // Keep broad spreading boughs but give the flowers a rounded profile.
  function surface(x: number, y: number, z: number) {
    const swell =
      1 +
      0.13 * Math.sin(5 * x + phase + 2 * y) * Math.cos(z * 4 - 0.5) +
      0.09 * Math.sin(6 * z - 4 * y + phase);
    return new THREE.Vector3(
      x * 1.09,
      (y * height + 0.12 * x * Math.cos(phase)) * crownScale(flowers.sacred),
      z * 0.94,
    ).multiplyScalar(r * swell);
  }
  const geo = new THREE.IcosahedronGeometry(1, r > 0.7 ? 3 : 2);
  const p = geo.getAttribute('position');
  const colors = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
  const tint = new THREE.Color();
  const base = center.y - 2.05 + 0.2 * Math.sin(phase);
  for (let i = 0; i < p.count; i++) {
    const up = p.getY(i);
    const q = surface(p.getX(i), up, p.getZ(i));
    p.setXYZ(i, q.x, q.y, q.z);
    const level = THREE.MathUtils.clamp(
      base + q.y * 0.7 + up * 0.58,
      0,
      crownColors.length - 1,
    );
    const lower = Math.min(Math.floor(level), crownColors.length - 2);
    tint.lerpColors(
      crownColors[lower]!,
      crownColors[lower + 1]!,
      level - lower,
    );
    colors.setXYZ(i, tint.r, tint.g, tint.b);
  }
  geo.setAttribute('color', colors);

  // Sample the actual triangular faces so the buds sit flush with the canopy.
  // Keep individual flowers readable on the smaller trees.
  const stride = (r > 0.65 ? 5 : 9) * (flowers.sacred ? 1 : 3);
  for (let i = 0; i < p.count; i += 3 * stride) {
    const j = Math.min(p.count - 3, i + Math.floor(random() * stride) * 3);
    const pos = new THREE.Vector3().fromBufferAttribute(p, j);
    const u = new THREE.Vector3().fromBufferAttribute(p, j + 1).sub(pos);
    const v = new THREE.Vector3().fromBufferAttribute(p, j + 2).sub(pos);
    const n = new THREE.Vector3().crossVectors(u, v).normalize();
    pos.add(center).addScaledVector(u, 0.33).addScaledVector(v, 0.33);
    const high = pos.y + 0.34 * n.y > 5.65;
    const highlight = high ? tones.top : tones.light;
    const accent = high ? tones.tip : tones.deep;
    const tone =
      random() < 0.22 ? tones.top : random() < 0.5 ? highlight : accent;
    const size = (0.043 + random() * 0.077) * (flowers.sacred ? 1 : 1.45);
    const a = random() * tau;
    u.normalize();
    v.crossVectors(n, u);
    for (let k = 0; k < 3; k++) {
      const axis = n
        .clone()
        .addScaledVector(u, 0.63 * Math.cos(a + k * 2.1))
        .addScaledVector(v, 0.63 * Math.sin(a + k * 2.1))
        .normalize();
      const c = pos
        .clone()
        .addScaledVector(axis, size * 1.32)
        .addScaledVector(n, -size * 1.03);
      flowers.bloom(
        c,
        axis,
        size * (k ? 0.72 : 1),
        k === 1 ? (high ? tones.light : tones.base) : tone,
        a + k,
      );
    }
  }
  b.part(geo, tones.base, ...center.toArray(), {
    outline: false,
    vertexColors: true,
  });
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
      b.ball(
        radius,
        tones.deep,
        ...bud.toArray(),
        [1, 1.15, 1],
        { outline: false },
        0,
      );
      if (j !== 1)
        flowers.bloom(
          bud.addScaledVector(n, radius * 0.82),
          n,
          radius * 1.46,
          j ? tones.light : tones.base,
          a,
        );
    }
  }
}

export function buildSummitCherries(b: ToonBuilder) {
  for (const tree of cherries)
    b.withTransform(tree.matrix, () => buildCherry(b, tree));
}

function buildCherry(b: ToonBuilder, tree: (typeof cherries)[number]) {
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
      cluster(b, flowers, random, center, r);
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
        cluster(b, flowers, random, tip, r * (0.34 + random() * 0.25));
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
