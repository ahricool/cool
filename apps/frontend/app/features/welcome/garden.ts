import { summitTrees, summitRocks, nearWater, onSummit } from './summit';
import * as THREE from 'three';
import { cedar, mapleLeaf, pine } from './vegetation';
import { buildSummitCherries } from './cherry';
import { buildRearGarden } from './rear-garden';
import { buildCats } from './cats';
import {
  bambooGroves,
  court,
  courtRadius,
  groundAt,
  isLawn,
  lanterns,
  mound,
  office,
  path,
  sakuraTrees,
  stairs,
  storehouse,
  terrace,
} from './layout';
import {
  buildEmaRack,
  buildHall,
  buildLantern,
  buildNoticeBoard,
  buildOffice,
  buildOmikuji,
  buildStorehouse,
  buildTemizuya,
  buildTorii,
} from './structures';
import { createRamp, createSharedUniforms, seeded, ToonBuilder } from './toon';

type Random = () => number;
const pick = <T>(random: Random, items: readonly T[]) =>
  items[Math.floor(random() * items.length)]!;

function buildTerrace(b: ToonBuilder, random: Random) {
  const { top, front, back, half } = terrace;
  const depth = front - back,
    centerZ = (front + back) / 2;
  b.slab(half * 2, depth, top, top - 0.02, 'mortar', 0, centerZ, 0.05);
  b.slab(
    half * 2 - 0.1,
    depth - 0.1,
    0.04,
    top,
    'gravel',
    0,
    centerZ - 0.02,
    0.05,
    { outline: false },
  );
  // Dressed retaining wall on the front and both sides.
  const course = (top - 0.04) / 2;
  for (let row = 0; row < 2; row++) {
    const y = 0.02 + course * (row + 0.5);
    for (const [from, to, fixed, axis] of [
      [-half, -stairs.half - 0.25, front, 'x'],
      [stairs.half + 0.25, half, front, 'x'],
      [-half, half, back, 'x'],
      [back, front, -half, 'z'],
      [back, front, half, 'z'],
    ] as const) {
      let at = from + (row ? 0.25 : 0);
      if (row)
        b.box(
          axis === 'x' ? 0.25 : 0.12,
          course - 0.03,
          axis === 'x' ? 0.12 : 0.25,
          'stone',
          axis === 'x' ? from + 0.125 : fixed + Math.sign(fixed) * 0.02,
          y,
          axis === 'x' ? fixed + (fixed === back ? -0.02 : 0.02) : from + 0.125,
        );
      while (at < to - 0.1) {
        const length = Math.min(0.5 + random() * 0.4, to - at);
        const tone = pick(random, [
          'stone',
          'stoneLight',
          'stoneLight',
          'stoneDark',
        ] as const);
        const center = at + length / 2;
        if (axis === 'x')
          b.box(
            length - 0.03,
            course - 0.03,
            0.12,
            tone,
            center,
            y,
            fixed + (fixed === back ? -0.02 : 0.02),
          );
        else
          b.box(
            0.12,
            course - 0.03,
            length - 0.03,
            tone,
            fixed + Math.sign(fixed) * 0.02,
            y,
            center,
          );
        at += length;
      }
    }
  }
  for (const [from, to] of [
    [-half, -stairs.half - 0.25],
    [stairs.half + 0.25, half],
  ] as const)
    b.box(
      to - from,
      0.08,
      0.22,
      'stoneLight',
      (from + to) / 2,
      top + 0.02,
      front - 0.05,
    );
  for (const side of [-1, 1])
    b.box(
      0.22,
      0.08,
      depth,
      'stoneLight',
      side * (half - 0.05),
      top + 0.02,
      centerZ,
    );
  // Stone stairs down to the court, flanked by cheek walls.
  const steps = stairs.steps - 1,
    tread = (stairs.front - front) / steps,
    rise = top / (steps + 1);
  for (let i = 0; i < steps; i++) {
    const stepTop = top - (i + 1) * rise;
    b.box(
      stairs.half * 2,
      stepTop,
      tread + 0.02,
      i % 2 ? 'stoneLight' : 'slab',
      0,
      stepTop / 2,
      front + tread * (i + 0.5),
    );
    for (const side of [-1, 1])
      b.box(
        0.26,
        stepTop + 0.16,
        tread + 0.02,
        'stone',
        side * (stairs.half + 0.13),
        (stepTop + 0.16) / 2,
        front + tread * (i + 0.5),
      );
  }
  // Paving from the stairs to the offering box.
  for (let i = 0; i < 2; i++)
    b.slab(
      1.2,
      0.34,
      0.03,
      top + 0.03,
      i ? 'slab' : 'slabDark',
      0,
      front - 0.25 - i * 0.37,
      0.05,
      { outline: false },
    );
}

function komainu(b: ToonBuilder, x: number, z: number, facing: number) {
  b.box(0.42, 0.34, 0.42, 'stone', x, 0.17, z);
  b.box(0.48, 0.06, 0.48, 'stoneLight', x, 0.37, z);
  b.ball(0.16, 'stoneLight', x, 0.55, z - 0.04, [1, 1.1, 1.2]);
  b.ball(0.15, 'stoneLight', x + facing * 0.02, 0.78, z + 0.06, [1.05, 1, 1]);
  b.ball(0.07, 'stoneDark', x + facing * 0.11, 0.87, z + 0.06, [0.7, 1, 1]);
  b.ball(0.06, 'stone', x, 0.72, z + 0.18, [1.2, 0.8, 1]);
  b.ball(0.07, 'stone', x - facing * 0.04, 0.52, z - 0.2, [1, 1.4, 1]);
}

function buildCourtyard(b: ToonBuilder, random: Random) {
  const edge = new THREE.Shape();
  const bank = seeded(163);
  for (let i = 0; i < 104; i++) {
    const a = (i * Math.PI) / 52,
      r = courtRadius(a);
    const x = court.x + court.rx * Math.cos(a) * r,
      z = court.z + court.rz * Math.sin(a) * r;
    if (i === 0) edge.moveTo(x, -z);
    else edge.lineTo(x, -z);
    // Patches of gravel and moss overlap the edge without forming a border.
    if (Math.abs(x) < 1 || bank() < 0.32) continue;
    for (let j = 0; j < 3; j++) {
      const px = x + (bank() - 0.5) * 0.58,
        pz = z + (bank() - 0.5) * 0.48;
      b.ball(
        0.05 + bank() * 0.1,
        j === 0 ? 'grassDeep' : j === 1 ? 'stoneLight' : 'gravel',
        px,
        groundAt(px, pz),
        pz,
        [1.48, 0.23, 1],
        { outline: false },
        0,
      );
    }
  }
  edge.closePath();
  const bed = new THREE.ExtrudeGeometry(edge, {
    depth: 0.045,
    bevelEnabled: false,
  });
  bed.rotateX(-Math.PI / 2);
  b.part(bed, 'gravel', 0, -0.01, 0, { outline: false });
  // Worn paving stones, two staggered columns.
  let z = path.start + 0.04;
  let row = 0;
  while (z < path.end - 0.1) {
    const length = Math.min(0.42 + random() * 0.2, path.end - z);
    const offsets = row % 2 ? [-0.39, 0.39] : [-0.52, 0.26];
    const widths = row % 2 ? [0.74, 0.74] : [0.48, 1.0];
    for (let i = 0; i < 2; i++)
      b.slab(
        widths[i]! - 0.05,
        length - 0.05,
        0.06,
        path.top,
        pick(random, ['slab', 'slab', 'slabDark', 'stoneLight'] as const),
        offsets[i]!,
        z + length / 2,
        0.05,
      );
    z += length;
    row++;
  }
  for (const side of [-1, 1])
    b.box(
      0.08,
      0.06,
      path.end - path.start,
      'stoneDark',
      side * (path.half + 0.04),
      0.04,
      (path.start + path.end) / 2,
      { outline: false },
    );
  // Narrow stepping-stone paths to the office and the storehouse.
  for (const [[x0, z0], [x1, z1]] of [
    [
      [3.95, 0.75],
      [office.x - 0.4, office.z + 2.35],
    ],
    [
      [-3.5, 0.45],
      [storehouse.x + 0.6, storehouse.z + 1.3],
    ],
  ] as const)
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      b.cylinder(
        0.2,
        0.2,
        0.05,
        i % 2 ? 'slab' : 'slabDark',
        x0 + (x1 - x0) * t + (random() - 0.5) * 0.1,
        0.03,
        z0 + (z1 - z0) * t,
        9,
        { scale: [1.2, 1, 0.9], rotation: [0, random() * 3, 0] },
      );
    }
  komainu(b, -1.3, 1.2, 1);
  komainu(b, 1.3, 1.2, -1);
}

/** Early-winter Japanese maple (momiji): forked limbs with pairs of red-gold leaves. */
function maple(
  b: ToonBuilder,
  random: Random,
  x: number,
  y: number,
  z: number,
  s: number,
) {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    b.beam(
      [x, y + 0.18 * s, z],
      [x + Math.cos(a) * 0.28 * s, y - 0.02, z + Math.sin(a) * 0.28 * s],
      0.08 * s,
      'bark',
      0.035 * s,
      {},
      5,
    );
  }
  const crook: THREE.Vector3Tuple = [x + 0.14 * s, y + 0.72 * s, z + 0.08 * s];
  const fork: THREE.Vector3Tuple = [x + 0.22 * s, y + 1.28 * s, z + 0.14 * s];
  b.beam([x, y - 0.03, z], crook, 0.16 * s, 'bark', 0.12 * s, {}, 7);
  b.beam(crook, fork, 0.12 * s, 'bark', 0.085 * s, {}, 6);

  // Spreading limbs reaching toward the temizuya and arching into layered tiers.
  const boughs = [
    {
      from: crook,
      to: [x + 0.78 * s, y + 1.32 * s, z + 0.52 * s] as THREE.Vector3Tuple,
      r: 0.065,
      clusters: [
        [0.0, 0.04, 0.0, 0.36, 'mapleRed'],
        [0.24, -0.04, 0.18, 0.3, 'mapleDeep'],
        [-0.18, 0.08, 0.2, 0.28, 'mapleOrange'],
        [0.14, 0.12, -0.14, 0.26, 'mapleGold'],
      ] as const,
    },
    {
      from: crook,
      to: [x - 0.26 * s, y + 1.52 * s, z - 0.42 * s] as THREE.Vector3Tuple,
      r: 0.06,
      clusters: [
        [0.0, 0.04, 0.0, 0.35, 'mapleDeep'],
        [0.22, 0.08, -0.18, 0.3, 'mapleRed'],
        [-0.14, 0.12, 0.16, 0.28, 'mapleOrange'],
      ] as const,
    },
    {
      from: fork,
      to: [x + 0.64 * s, y + 1.86 * s, z - 0.22 * s] as THREE.Vector3Tuple,
      r: 0.06,
      clusters: [
        [0.0, 0.05, 0.0, 0.36, 'mapleOrange'],
        [0.24, -0.02, 0.16, 0.3, 'mapleRed'],
        [-0.16, 0.12, -0.14, 0.28, 'mapleGold'],
        [0.12, 0.15, 0.06, 0.25, 'mapleGold'],
      ] as const,
    },
    {
      from: fork,
      to: [x - 0.18 * s, y + 2.0 * s, z + 0.48 * s] as THREE.Vector3Tuple,
      r: 0.06,
      clusters: [
        [0.0, 0.04, 0.0, 0.35, 'mapleRed'],
        [0.18, 0.09, 0.2, 0.3, 'mapleOrange'],
        [-0.14, -0.03, 0.14, 0.27, 'mapleDeep'],
        [0.06, 0.15, -0.08, 0.26, 'mapleGold'],
      ] as const,
    },
    {
      from: fork,
      to: [x + 0.26 * s, y + 2.36 * s, z + 0.08 * s] as THREE.Vector3Tuple,
      r: 0.055,
      clusters: [
        [0.0, 0.06, 0.0, 0.38, 'mapleOrange'],
        [-0.22, 0.02, -0.12, 0.31, 'mapleRed'],
        [0.22, 0.04, 0.14, 0.3, 'mapleGold'],
        [0.04, 0.16, -0.04, 0.28, 'mapleGold'],
      ] as const,
    },
  ];
  const leaf = mapleLeaf();
  const foliage = seeded(36947);
  const plain = { outline: false };
  for (const bough of boughs) {
    b.beam(bough.from, bough.to, bough.r * s, 'bark', 0.028 * s, {}, 5);
    const [bx, by, bz] = bough.to;
    for (const [dx, dy, dz, radius, tone] of bough.clusters) {
      const fork = new THREE.Vector3(
        bx + (dx + (random() - 0.5) * 0.05) * s,
        by + dy * 1.38 * s,
        bz + (dz + (random() - 0.5) * 0.05) * s,
      );
      const lift = 0.1 + random() * 0.35;
      const phase = random() * Math.PI;
      const tilt = (random() - 0.5) * 0.48;
      b.beam(bough.to, fork.toArray(), 0.019 * s, 'twig', 0.01 * s, plain, 4);
      for (let i = 0; i < 13; i++) {
        const a = phase + i * 2.4;
        // Fan the short shoots up and let the ends of the longer sprays droop.
        const reach = 0.36 + foliage() * 0.88;
        const length = radius * s * reach;
        const rise =
          radius *
          s *
          (lift + tilt * Math.cos(a) + 1.22 - 1.3 * reach + foliage() * 0.26);
        const tip = fork
          .clone()
          .add(
            new THREE.Vector3(Math.sin(a) * length, rise, Math.cos(a) * length),
          );
        b.beam(
          fork.toArray(),
          tip.toArray(),
          0.01 * s,
          'twig',
          0.004 * s,
          plain,
          4,
        );
        for (let j = 0; j < 7; j++) {
          const p = fork.clone().lerp(tip, 0.28 + Math.floor(j / 2) * 0.24);
          const size = (0.086 + foliage() * 0.05) * s;
          const yaw =
            a + (j === 6 ? 0 : (j % 2 ? 1 : -1) * (0.8 + foliage() * 0.68));
          b.part(leaf, tone, ...p.toArray(), {
            rotation: [foliage() * 0.9 - 0.46, yaw, foliage() * 0.85 - 0.42],
            scale: [size, size, size],
            outline: false,
          });
        }
      }
    }
  }
  // A handful of fallen red-gold maple leaves scattered around its roots.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + random() * 0.4;
    const r = (0.25 + random() * 0.85) * s;
    const lx = THREE.MathUtils.clamp(x + 0.2 * s + Math.cos(a) * r, -5.9, 5.9);
    const lz = THREE.MathUtils.clamp(z + 0.15 * s + Math.sin(a) * r, -5.9, 5.9);
    b.part(
      new THREE.CircleGeometry(0.032 + random() * 0.018, 5),
      pick(random, [
        'mapleRed',
        'mapleOrange',
        'mapleGold',
        'mapleDeep',
      ] as const),
      lx,
      groundAt(lx, lz) + 0.004,
      lz,
      {
        rotation: [-Math.PI / 2, 0, random() * 6],
        scale: [1.35, 1, 1],
        outline: false,
      },
    );
  }
}

function broadleaf(
  b: ToonBuilder,
  random: Random,
  x: number,
  y: number,
  z: number,
  s: number,
) {
  b.beam(
    [x, y, z],
    [x + 0.08 * s, y + 1.3 * s, z],
    0.15 * s,
    'bark',
    0.1 * s,
    {},
    8,
  );
  const leaf = foldedLeaf();
  const foliage = seeded(34189);
  const plain = { outline: false };
  for (let i = 0; i < 14; i++) {
    const a = i * 2.39996;
    const r = Math.sqrt((i + 0.5) / 14) * 0.9 * s;
    const py = y + (1.55 + (1 - r / (0.9 * s)) * 0.75 + random() * 0.2) * s;
    const reach = (0.36 + random() * 0.18) * s;
    const tone =
      py > y + 2.1 * s ? 'leafLight' : random() < 0.4 ? 'leafDeep' : 'leaf';
    const joint = new THREE.Vector3(
      x + Math.cos(a) * r,
      py,
      z + Math.sin(a) * r,
    );
    b.beam(
      [x + 0.08 * s, y + 1.28 * s, z],
      joint.toArray(),
      0.048 * s,
      'bark',
      0.018 * s,
      plain,
      5,
    );
    for (let j = 0; j < 12; j++) {
      const yaw = a + j * 2.4;
      const length = reach * (0.45 + foliage() * 0.5);
      const tip = joint
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(yaw) * length,
            reach * (foliage() - 0.22),
            Math.sin(yaw) * length,
          ),
        );
      b.beam(
        joint.toArray(),
        tip.toArray(),
        0.014 * s,
        'twig',
        0.005 * s,
        plain,
        4,
      );
      for (let k = 0; k < 9; k++) {
        const p = joint.clone().lerp(tip, 0.2 + 0.1 * k);
        const size = (0.16 + foliage() * 0.12) * s;
        b.part(leaf, tone, ...p.toArray(), {
          rotation: [
            foliage() - 0.5,
            -yaw + (k % 2 ? 1 : -1) * foliage() * 1.6,
            foliage() - 0.42,
          ],
          scale: [size, size, size * 2.3],
          outline: false,
        });
      }
    }
  }
}

// A folded blade with a raised midrib and a bowed tip. Both faces are
// visible as the camera circles the tree.
function foldedLeaf() {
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

function bamboo(
  b: ToonBuilder,
  random: Random,
  { x, z, scale, stems }: (typeof bambooGroves)[keyof typeof bambooGroves],
) {
  const frame = new THREE.Matrix4()
    .makeScale(scale, scale, scale)
    .setPosition(x, groundAt(x, z), z);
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

function shrub(
  b: ToonBuilder,
  random: Random,
  x: number,
  z: number,
  s = 1,
  flowers = true,
) {
  const y = groundAt(x, z) + 0.02;
  for (let i = 0; i < 4; i++)
    b.ball(
      (0.26 + random() * 0.1) * s,
      i === 3 ? 'leafLight' : i % 2 ? 'leaf' : 'leafDeep',
      x + (random() - 0.5) * 0.5 * s,
      y + (0.18 + (i === 3 ? 0.12 : 0)) * s,
      z + (random() - 0.5) * 0.4 * s,
      [1.2, 0.85, 1.1],
    );
  if (flowers)
    for (let i = 0; i < 9; i++)
      b.ball(
        0.05 * s,
        i % 3 ? 'azalea' : 'white',
        x + (random() - 0.5) * 0.65 * s,
        y + (0.3 + random() * 0.14) * s,
        z + (random() - 0.5) * 0.5 * s,
        [1, 1, 1],
        { outline: false },
        0,
      );
}

function rock(
  b: ToonBuilder,
  random: Random,
  x: number,
  y: number,
  z: number,
  s: number,
) {
  const geometry = new THREE.DodecahedronGeometry(s, 0);
  b.part(geometry, random() < 0.4 ? 'stoneDark' : 'stone', x, y + s * 0.3, z, {
    scale: [1.2, 0.7, 1],
    rotation: [random(), random() * 3, random() * 0.3],
  });
  if (random() < 0.6)
    b.ball(s * 0.55, 'moss', x + s * 0.2, y + s * 0.62, z, [1.4, 0.35, 1.2], {
      outline: false,
    });
}

function buildMound(b: ToonBuilder, random: Random) {
  const { x, z, top } = mound;
  b.ball(1.75, 'grass', x, 0.05, z, [1.0, (top / 1.75) * 0.62, 0.95], {}, 2);
  b.ball(
    1.05,
    'grassDeep',
    x + 0.2,
    top * 0.55,
    z + 0.1,
    [1.05, 0.42, 1],
    { outline: false },
    2,
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 1.5 - 0.3;
    rock(
      b,
      random,
      x + Math.cos(a) * 1.55,
      0.0,
      z + Math.sin(a) * 1.4,
      0.2 + random() * 0.15,
    );
  }
}

function scatter(b: ToonBuilder, random: Random) {
  // Fallen petals drift into drifts around the trees and along the court edges.
  for (let i = 0; i < 220; i++) {
    const tree = sakuraTrees[i % 3 === 0 ? 1 : 0]!;
    const near = random() < 0.55;
    const x = near ? tree.x + (random() - 0.5) * 3.4 : (random() - 0.5) * 11.6;
    const z = near ? tree.z + (random() - 0.5) * 3.4 : 0.6 + random() * 5.4;
    if (!onSummit(x, z, 0.1) || nearWater(x, z, 0.1)) continue;
    const onTerrace = z < terrace.front && Math.abs(x) < terrace.half;
    if (onTerrace || (Math.abs(x) < path.half + 0.1 && z > path.start))
      continue;
    const ground =
      Math.hypot(x - tree.x, z - tree.z) < 1.4 && tree === sakuraTrees[0]
        ? tree.y - 0.08
        : groundAt(x, z) + 0.005;
    b.part(
      new THREE.CircleGeometry(0.028 + random() * 0.02, 5),
      random() < 0.75 ? 'blossom' : 'blossomDeep',
      x,
      ground + 0.003,
      z,
      {
        rotation: [-Math.PI / 2, 0, random() * 6],
        scale: [1.5, 1, 1],
        outline: false,
      },
    );
  }
  // Wild flowers dotting the lawn: clover white, dandelion yellow, a few pinks.
  for (let i = 0, placed = 0; placed < 270 && i < 3000; i++) {
    const x = random() * 22 - 12,
      z = (random() - 0.5) * 17;
    if (!isLawn(x, z) || Math.hypot(x - mound.x, z - mound.z) < 1.8) continue;
    placed++;
    const tone = pick(random, [
      'white',
      'white',
      'gold',
      'azalea',
      'blossomLight',
    ] as const);
    b.ball(0.035, tone, x, 0.05, z, [1, 0.7, 1], { outline: false }, 0);
    if (placed % 3 === 0)
      b.ball(
        0.03,
        tone,
        x + 0.07,
        0.045,
        z + 0.04,
        [1, 0.7, 1],
        { outline: false },
        0,
      );
  }
  // Little cairns of river stones.
  for (const [x, z] of [
    [-5.45, -0.15],
    [3.75, 5.85],
    [-2.3, 5.85],
  ] as const) {
    b.ball(0.13, 'stone', x, 0.08, z, [1.3, 0.6, 1.1]);
    b.ball(0.1, 'stoneLight', x + 0.02, 0.18, z, [1.2, 0.6, 1]);
    b.ball(0.07, 'stone', x - 0.01, 0.26, z, [1.1, 0.7, 1]);
    b.ball(0.08, 'stoneDark', x + 0.2, 0.05, z + 0.1, [1.2, 0.6, 1]);
  }
}

function plantSummit(b: ToonBuilder) {
  const random = seeded(4606);
  for (const [x, z, size] of summitRocks) rock(b, random, x, 0, z, size);
  for (const [species, x, z, size] of summitTrees) {
    if (species === 'cedar') cedar(b, x, 0, z, size);
    if (species === 'pine') pine(b, x, 0, z, size);
    // Uneven drifts gather under the canopy and trail into the court.
    for (let j = 0; j < 46; j++) {
      const angle = random() * Math.PI * 2;
      const reach = 0.27 + random() * 1.76 * size;
      const px = x + reach * Math.cos(angle) + 0.29,
        pz = z + reach * Math.sin(angle);
      if (
        !onSummit(px, pz, 0.12) ||
        nearWater(px, pz, 0.08) ||
        groundAt(px, pz) > 0.04
      )
        continue;
      const tone =
        species === 'sakura'
          ? 'blossomPaint'
          : j % 3
            ? 'mapleGold'
            : 'mapleOrange';
      b.part(
        new THREE.CircleGeometry(0.033 + random() * 0.033, 6),
        tone,
        px,
        groundAt(px, pz) + 0.009,
        pz,
        {
          rotation: [-Math.PI / 2, 0, random() * 6.28],
          scale: [1.58, 0.7, 1],
          outline: false,
          still: true,
        },
      );
    }
  }
}

/** Static, asset-free shrine miniature; static geometry is batched by material. */
export function createWelcomeGarden(
  shared = createSharedUniforms(),
  ramp: THREE.Texture = createRamp(),
) {
  const b = new ToonBuilder();
  const site = seeded(20261023);

  buildTerrace(b, site);
  buildCourtyard(b, site);
  buildMound(b, site);
  buildHall(b);
  buildRearGarden(b);
  buildOffice(b);
  buildStorehouse(b);
  buildTorii(b);
  for (const lantern of lanterns)
    buildLantern(b, lantern.x, lantern.base, lantern.z);
  buildTemizuya(b);
  buildEmaRack(b);
  buildOmikuji(b);
  buildNoticeBoard(b);
  buildSummitCherries(b);
  // Keep the original garden planting independent of the cherries.
  const random = seeded(994716814);
  cedar(b, -3.05, terrace.top, -5.55, 1.15);
  cedar(b, 3.0, terrace.top, -5.6, 1.05);
  cedar(b, -1.75, terrace.top, -5.85, 0.9);
  maple(b, random, -5.55, 0, 0.85, 0.92);
  broadleaf(b, random, 2.15, terrace.top, -5.9, 0.85);
  bamboo(b, seeded(51291), bambooGroves.temizuya);
  bamboo(b, random, bambooGroves.rear);
  for (const [x, z, s, flowers] of [
    [-5.6, 2.35, 1, true],
    [-5.55, 4.05, 0.9, false],
    [5.6, 1.35, 0.95, true],
    [5.62, 3.25, 0.9, false],
    [-2.5, 5.7, 0.85, true],
    [2.0, 5.75, 0.75, false],
    [-3.25, -2.65, 0.8, true],
    [3.3, -2.8, 0.8, true],
    [3.95, -0.25, 0.7, false],
    [-4.0, -0.25, 0.75, true],
  ] as const)
    shrub(b, random, x, z, s, flowers);
  for (const [x, z, s] of [
    [-4.85, 1.35, 0.18],
    [-3.1, 4.55, 0.14],
    [5.55, 5.6, 0.22],
    [4.3, 0.3, 0.15],
    [-5.7, 5.7, 0.2],
  ] as const)
    rock(b, random, x, groundAt(x, z), z, s);
  scatter(b, random);
  plantSummit(b);
  buildCats(b);
  const root = b.build(shared, ramp);
  root.name = 'welcome-garden';
  return root;
}
