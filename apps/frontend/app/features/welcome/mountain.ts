import * as THREE from 'three';
import { dressLedge, scatterRubble, type LedgeLife } from './ledge';
import { addRock } from './rock';
import { valley } from './layout';
import { middlePool, plungePool, poolRadius } from './stream';
import { seeded, type ToonBuilder, type Tone } from './toon';
import { brush, flower, trailingIvy } from './groundcover';
import { bamboo, forestTree, mapleLeaf, pine } from './vegetation';
import { buildLedgeCherry } from './cherry';
import { buildShimenawa } from './shimenawa';
import { buildHokora } from './structures';
import { rim, nearWater } from './summit';

type Point = THREE.Vector3Tuple;
type Random = () => number;

// A ring runs in increasing polar angle in XZ. Stitch corresponding vertices
// to keep vertical fractures aligned even when a shelf overhangs the next bed.
function skin(b: ToonBuilder, upper: Point[], lower: Point[], tone: Tone) {
  const vertices: number[] = [];
  for (let i = 0; i < lower.length; i++) {
    const j = (i + 1) % lower.length;
    if (!upper.length) {
      if (i > 0 && j > 0)
        vertices.push(...lower[0]!, ...lower[j]!, ...lower[i]!);
    } else
      vertices.push(
        ...upper[i]!,
        ...upper[j]!,
        ...lower[i]!,
        ...lower[i]!,
        ...upper[j]!,
        ...lower[j]!,
      );
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  // Each side is a single plane for lighting, even when its corners
  // twist slightly. Sharing its normal hides the triangulation diagonal.
  if (upper.length) {
    const normals: number[] = [];
    const faces: number[] = [];
    const across = new THREE.Vector3(),
      down = new THREE.Vector3();
    for (let i = 0; i < upper.length; i++) {
      const j = (i + 1) % upper.length;
      across.set(...upper[j]!).sub(new THREE.Vector3(...lower[i]!));
      down.set(...lower[j]!).sub(new THREE.Vector3(...upper[i]!));
      const normal = across.cross(down).normalize();
      for (let k = 0; k < 6; k++) normals.push(normal.x, normal.y, normal.z);
      // Local coordinates shared by both triangles, with a stable seed per
      // face. A groove stays on its rock when the camera or sunlight moves.
      const [x, y, z] = upper[i]!;
      const seed = THREE.MathUtils.euclideanModulo(
        Math.sin(x * 17.7 + y * 3.1 + z * 9.6) * 1741,
        1,
      );
      const height = Math.abs(
        (y + upper[j]![1] - lower[i]![1] - lower[j]![1]) * 0.5,
      );
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [0, 1],
        [1, 0],
        [1, 1],
      ] as const)
        faces.push(u, v, height, seed);
    }
    mesh.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    if (tone !== 'grass' && tone !== 'cliffGrass')
      mesh.setAttribute(
        'cliffFace',
        new THREE.Float32BufferAttribute(faces, 4),
      );
  } else mesh.computeVertexNormals();
  b.part(mesh, tone, 0, 0, 0, { outline: false });
}

function escarpment(b: ToonBuilder) {
  const random = seeded(330);
  let previous: Point[] = [];
  for (const [depth, spread, tone] of [
    [0, 0, 'grass'],
    [0.23, 0.05, 'grass'],
    [0.57, 0.12, 'strata'],
    [3.95, 0.21, 'strata'],
    [4.42, 0.35, 'crag'],
    [7.91, 0.46, 'strata'],
    [8.35, 0.55, 'strata'],
    [12.62, 0.62, 'strata'],
    [14.7, 0.81, 'crag'],
    [15.28, 1.01, 'strata'],
    [20.46, 1.26, 'strata'],
    [23.1, 1.71, 'crag'],
    [27, 2.05, 'crag'],
    [30, 2.65, 'strata'],
    [35, 3.5, 'crag'],
  ] as const) {
    const ring: Point[] = rim.map(([x, z]) => {
      const noise = depth > 1 ? random() - 0.5 : 0;
      // Taper projecting shelves into the slender shaft below the crown.
      const radius = Math.hypot(x, z);
      const inset =
        Math.max(0, radius - 8.25) * THREE.MathUtils.smoothstep(depth, 0.55, 9);
      const scale = 1 + (spread - inset) / radius;
      return [
        x * scale + noise * 0.6,
        -depth +
          noise * 0.47 +
          (depth > 1 ? 0.58 * Math.sin(x * 0.67 + z * 0.41) : 0),
        z * scale + noise * 0.55,
      ];
    });
    // The summit outline has a few concave bays. Fan from the court centre.
    if (depth === 0) skin(b, [], [[0, 0, 0], ...ring, ring[0]!], tone);
    else skin(b, previous, ring, tone);
    previous = ring;
  }
}

// Stagger the exposed beds along each spur. Neighbouring shoulders break
// at different heights, keeping the saddle open between the two summits.
function rockBeds(b: ToonBuilder, life: LedgeLife) {
  // X Y Z, half span, depth, drop, facing, rise along the ledge, planting.
  // Same planting codes as peaks(), plus turf for open grassy shelves.
  const beds = [
    // South face. The pine ledge widens into a sloping ridge.
    [3.93, -12.04, 10.54, 3.56, 2.26, 4.85, 0.28, -0.25, 2],
    [4.21, -14.87, 11.39, 4.07, 2.72, 5.7, 0.31, -0.43, 'turf'],
    [5.25, -17.55, 12.01, 3.61, 2.54, 3.85, 0.24, -0.59, 0],
    [5.43, -19.62, 12.55, 4.61, 3.1, 7.55, 0.46, -0.61, 1],
    [6.48, -23.34, 13.09, 5.13, 3.03, 7.68, 0.32, -0.45, 0],
    [7.92, -26.47, 14.15, 5.03, 3.15, 7.62, 0.54, -0.22, 1],
    // Set back the western ends of the ledges for the two waterfall drops.
    [-3.85, -11.37, 9.12, 2.73, 1.85, 6.74, -0.28, 0.51, 0],
    [-2.14, -15.78, 11.44, 3.72, 2.07, 4.48, -0.24, -0.51, 'pink'],
    [-1.84, -18.42, 12.18, 4.06, 2.5, 9.46, -0.16, -0.59, 'turf'],
    [-2.58, -22.84, 15.41, 2.96, 2.13, 9.55, -0.19, 0.56, 2],
    [0.39, -25.32, 14.66, 4.88, 2.93, 6.7, 0.11, 0.48, 1],
    [-1.23, -28.21, 16.31, 4.13, 2.49, 5.5, -0.23, 0.38, 0],
    // Broken shoulder below the middle pool and the west side of the shrine.
    [-11.82, -12.86, 1.51, 3.88, 2.32, 5.39, -1.32, -0.38, 0],
    [-11.95, -16.27, -0.98, 4.83, 2.72, 8.38, -1.74, 0.71, 1],
    [-12.01, -19.55, 5.19, 3.48, 2.21, 6.74, -1.17, -0.48, 0],
    [-13.39, -23.52, 4.22, 4.86, 3.15, 4.51, -1.31, -0.46, 'turf'],
    [-14.38, -26.21, 4.45, 4.62, 3.42, 7.72, -1.23, -0.64, 1],
    [-13.97, -22.11, -3.28, 4.79, 2.91, 5.06, -1.67, 0.37, 0],
    [-15.16, -25.76, -3.38, 4.23, 3.17, 8.55, -1.83, 0.67, 0],
    // North face. Keep a taller wall below the rear balcony.
    [1.42, -9.16, -9.66, 3.42, 2.15, 5.95, 2.91, 0.26, 0],
    [-3.33, -11.23, -9.53, 3.74, 2.44, 6.92, 3.45, -0.62, 0],
    [-7.45, -15.83, -10.24, 4.62, 2.86, 5.41, 3.89, -0.35, 2],
    [-8.85, -19.87, -10.5, 4.37, 3.36, 7.21, 3.84, -0.63, 1],
    [-9.71, -24.63, -11.74, 5.33, 3.58, 9.7, 3.68, -0.21, 0],
    [0.77, -17.82, -10.86, 4.82, 2.81, 7.24, 3.03, 0.79, 'turf'],
    [1.59, -22.18, -12.19, 5.62, 3.18, 4.55, 2.91, 0.66, 0],
    [0.26, -25.28, -13.18, 6.11, 3.75, 9.42, 3.18, 0.42, 1],
    [8.73, -12.87, -6.47, 3.56, 2.41, 6.61, 2.31, 0.59, 0],
    [9.13, -17.36, -8.17, 4.58, 2.86, 5.34, 2.43, 0.41, 0],
    [9.79, -20.77, -9.36, 4.91, 3.16, 7.21, 2.46, 0.61, 1],
    [10.22, -25.19, -10.52, 5.28, 3.59, 8.92, 2.56, 0.42, 0],
    // The shaded cleft opens above a low saddle.
    [10.87, -15.28, 3.51, 4.41, 2.48, 7.27, 1.17, -0.61, 'turf'],
    [11.85, -20.21, 4.56, 4.87, 2.79, 6.77, 1.28, -0.3, 0],
    [12.91, -24.56, 5.12, 5.12, 3.57, 9.07, 1.08, 0.29, 1],
    // Offset, shorter runs around the smaller summit.
    [21.27, -10.22, -2.42, 2.71, 2.14, 5.47, -0.16, 0.28, 0],
    [21.98, -12.84, 0.02, 3.12, 2.04, 5.92, 0.14, 0.52, 1],
    [22.74, -15.36, 0.77, 3.28, 2.18, 3.94, 0.18, 0.41, 'turf'],
    [23.21, -17.26, 0.85, 3.06, 2.18, 6.66, 0.39, 0.49, 0],
    [21.47, -20.56, 3.47, 4.23, 2.72, 5.97, 0.32, -0.47, 2],
    [21.25, -24.38, 4.45, 5.6, 3.04, 8.26, -0.16, -0.72, 1],
    [26.13, -18.42, -1.75, 3.32, 2.41, 6.13, 1.19, 0.73, 1],
    [27.54, -22.63, -1.13, 4.78, 3.32, 9.77, 1.05, 0.35, 0],
    [22.69, -15.32, -7.57, 3.17, 2.19, 5.89, 2.98, -0.3, 0],
    [21.55, -19.71, -8.36, 4.86, 2.92, 6.64, 3.35, -0.58, 1],
    [22.04, -24.22, -9.85, 5.26, 3.24, 9.64, 3.21, -0.73, 0],
    [17.88, -18.88, -2.61, 3.38, 2.24, 6.42, -1.31, -0.41, 0],
    [17.57, -23.63, -1.14, 4.62, 2.87, 8.79, -1.17, -0.29, 0],
  ] as const;
  for (const [x, y, z, width, depth, drop, facing, rise, tree] of beds) {
    const c = Math.cos(facing),
      s = Math.sin(facing);
    const random = seeded(Math.floor((x + 20) * 617 + (z + 16) * 1783));
    const drift = (random() - 0.5) * width * 0.21;
    const cap = addRock(
      b,
      {
        crown: [x, y, z],
        foot: [x + c * drift - s * 0.32, y - drop, z - s * drift - c * 0.32],
        facing,
        width,
        depth,
        tilt: [rise, -depth * 0.12],
        grass: tree !== 0,
        bedded: true,
      },
      random() < 0.51 ? 'strata' : 'granite',
    );
    dressLedge(b, life, cap, facing, tree === 0);
    const outer = cap.reduce((a, b) =>
      (a.x - b.x) * s + (a.z - b.z) * c > 0 ? a : b,
    );
    if (tree === 'turf' || tree === 1) {
      const vine = seeded(Math.round((x + 21) * 119));
      for (const side of [-1, 0, 1]) {
        const along = side * (0.19 + vine() * 0.15);
        trailingIvy(
          b,
          outer.x + c * along,
          outer.z - s * along,
          facing,
          1.2 + vine() * 2.3,
          outer.y,
        );
      }
      brush(b, outer.x, outer.y - 0.05, outer.z, 0.46, 'green', true);
    }
    if (tree && tree !== 'turf') {
      const shrub = new THREE.Vector3(x, y, z).lerp(outer, 0.62);
      thicket(b, random, shrub.x, shrub.y, shrub.z, 1.03, facing);
      if (tree === 2) {
        const root = new THREE.Vector3(x, y, z).lerp(outer, 0.74);
        pine(b, root.x, root.y - 0.09, root.z, 1.18, facing);
      }
      if (typeof tree === 'string')
        buildLedgeCherry(b, random, x, y - 0.06, z, 0.88, tree);
    }
  }
}

// Huddled stems and small overlapping leaf masses on the thin soil.
function thicket(
  b: ToonBuilder,
  random: Random,
  x: number,
  y: number,
  z: number,
  size: number,
  angle: number,
) {
  const violet = random() < 0.31;
  const colour =
    y <= meadowHeight(x, z) ? 'green' : violet ? 'violet' : 'turquoise';
  const s = Math.sin(angle),
    c = Math.cos(angle);
  for (let i = 0; i < 14; i++) {
    const along = (random() - 0.5) * size * 2.32;
    const d = (random() - 0.5) * size * 0.81;
    const px = x + c * along + s * d,
      pz = z - s * along + c * d;
    const r = size * (0.22 + random() * 0.31);
    const rise =
      size * (0.29 + random() * 0.5) * (1 - (0.55 * Math.abs(along)) / size);
    const py = y + rise * 0.42 - 0.055;
    b.beam(
      [x, y - size * 0.12, z],
      [px, py + r * 0.29, pz],
      r * 0.065,
      'pine',
      r * 0.036,
      { still: true, outline: false },
      4,
    );
    brush(b, px, py, pz, r, colour);
  }
}

export const poolBamboo = [
  { x: middlePool.x - 2.47, z: middlePool.z - 0.82, scale: 0.68, stems: 4 },
  { x: middlePool.x + 2.03, z: middlePool.z + 1.89, scale: 0.45, stems: 2 },
] as const;

function plantPoolShelf(b: ToonBuilder, y: number) {
  const { x, z } = middlePool;
  const random = seeded(2137);
  for (const grove of poolBamboo) bamboo(b, random, grove, y);

  // Keep the low foreground open between the two stands of bamboo.
  const leaf = mapleLeaf();
  for (const [dx, dz, size, tone] of [
    [-1.96, -1.68, 0.29, 'green'],
    [-2.69, -0.99, 0.33, 'autumn'],
    [-2.32, -0.47, 0.23, 'green'],
    [-2.91, -0.28, 0.28, 'green'],
    [-2.71, 0.83, 0.36, 'autumn'],
    [-2.37, 1.04, 0.21, 'autumn'],
    [-2.89, 1.27, 0.23, 'green'],
    [-2.15, 2.08, 0.23, 'green'],
    [1.49, 2.05, 0.21, 'green'],
    [1.85, 2.33, 0.28, 'autumn'],
    [2.18, 1.58, 0.26, 'green'],
  ] as const) {
    brush(b, x + dx, y, z + dz, size, tone, true);
    if (tone !== 'autumn') continue;
    for (let i = 0; i < 5; i++) {
      const a = random() * Math.PI * 2;
      const d = size * (1.05 + random() * 0.55);
      const s = 0.045 + random() * 0.025;
      b.part(
        leaf,
        i % 2 ? 'mapleGold' : 'mapleRed',
        x + dx + Math.cos(a) * d,
        y + 0.018,
        z + dz + Math.sin(a) * d,
        { still: true, outline: false, scale: [s, s, s], rotation: [0, a, 0] },
      );
    }
  }
  leaf.dispose();
}

// Only the high basin needs a projecting rock shelf.
function buttress(b: ToonBuilder) {
  const random = seeded(2045);
  const { x, z, r } = middlePool;
  const y = middlePool.y - 0.045,
    base = valley.bottom - 0.5;
  const lip: Point[] = [],
    edge: Point[] = [];
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    // Widen the exposed west bank and the pocket in front of the east cliff.
    // The waterfall spills over the original lip between them.
    const west = 1.15 * THREE.MathUtils.smoothstep(-Math.cos(a), 0.25, 0.9);
    const east =
      1.35 * THREE.MathUtils.smoothstep(Math.cos(a - Math.PI / 4), 0.81, 1);
    const extent =
      poolRadius(middlePool, a) + r * (0.115 + random() * 0.057) + west + east;
    const u = Math.cos(a) * extent,
      v = Math.sin(a) * extent;
    lip.push([x + u, y, z + v]);
    edge.push([x + u * 1.03, y - 0.5 - random() * 1.08, z + v]);
  }
  skin(b, [], [[x, y, z], ...lip, lip[0]!], 'cliffGrass');
  plantPoolShelf(b, y);
  // Root the ivy just inside the rim so it drapes against the rock.
  for (const [i, length] of [
    [5, 0.66],
    [12, 0.86],
  ] as const) {
    const [px, , pz] = lip[i]!;
    const facing = Math.atan2(px - x, pz - z);
    const bx = px - 0.17 * Math.sin(facing);
    const bz = pz - 0.17 * Math.cos(facing);
    brush(b, bx, y, bz, 0.16, 'green');
    trailingIvy(b, bx, bz, facing, length, y);
  }
  skin(b, lip, edge, 'strata');
  const shelf = y - 3.8;
  const root: Point[] = edge.map(([px, , pz]) => [
    x + (px - x) * 0.76,
    shelf,
    z + (pz - z) * 0.72 - 0.81,
  ]);
  skin(b, edge, root, 'crag');
  // Stagger the broken rock under each bank, leaving the spillway open.
  for (const [dx, dy, dz, width, depth, facing, rise] of [
    [-1.21, -0.8, 0.49, 1.38, 1.77, -0.35, 0.16],
    [1.18, -1.07, 0.64, 1.62, 1.47, 0.18, -0.22],
    [-2.19, -3.28, -0.65, 1.65, 1.44, -1.06, 0.38],
  ] as const) {
    addRock(
      b,
      {
        crown: [x + dx, y + dy, z + dz],
        foot: [x + dx * 0.54, y + dy - 9.2, z + dz - 2.08],
        width,
        depth,
        facing,
        tilt: [rise, -0.25],
        grass: false,
        bedded: true,
      },
      'strata',
    );
  }
  addRock(
    b,
    {
      crown: [x + 0.33, y - 0.8, z - 0.65],
      foot: [x + 1.75, base, z - 1.71],
      width: r * 1.15,
      depth: r * 1.08,
      facing: 0.23,
      tilt: [-0.52, -0.39],
      grass: false,
    },
    'crag',
  );
  addRock(
    b,
    {
      crown: [x - 0.82, y - 0.59, z - 0.54],
      foot: [x - 0.48, base, z - 1.05],
      width: 1.8,
      depth: 1.89,
      facing: -0.55,
      tilt: [0.46, -0.12],
      grass: false,
    },
    'strata',
  );
}

// Small planting pockets frame the open porch and leave its approach clear.
function dressShrineGarden(b: ToonBuilder, y: number) {
  bamboo(
    b,
    seeded(5327),
    { x: 20.78, z: -5.22, scale: 0.53, stems: 5 },
    y - 0.025,
  );
  const random = seeded(4822);
  const plain = { still: true, outline: false };
  for (const [x, z, size] of [
    [20.16, -4.89, 0.32],
    [21.4, -5.11, 0.22],
    [21.25, -3.21, 0.16],
    [22.69, -3.93, 0.26],
    [22.96, -2.67, 0.2],
    [20.3, -3.08, 0.12],
  ] as const) {
    for (let i = 0; i < 3; i++) {
      const r = size * (1 - i * 0.31);
      b.ball(
        r,
        i === 0 ? 'stoneDark' : 'stone',
        x + i * size * 0.76,
        y - 0.02,
        z + (random() - 0.5) * size,
        [1.12, 0.6 + random() * 0.42, 0.89],
        { ...plain, rotation: [0, random() * 3, 0] },
        0,
      );
    }
  }
  for (const [x, z, r, tone] of [
    [19.97, -4.48, 0.24, 'green'],
    [20.54, -5.18, 0.34, 'green'],
    [20.93, -5.38, 0.22, 'violet'],
    [21.83, -4.82, 0.32, 'turquoise'],
    [22.24, -4.35, 0.25, 'green'],
    [22.87, -3.62, 0.34, 'green'],
    [23.28, -3.15, 0.26, 'violet'],
    [22.04, -2.66, 0.23, 'green'],
    [21.87, -3.88, 0.22, 'turquoise'],
    [20.4, -2.92, 0.16, 'green'],
    [20.15, -3.89, 0.13, 'green'],
  ] as const)
    brush(b, x, y - 0.025, z, r, tone, true);

  for (const [x, z, tone] of [
    [20.18, -4.25, 'azalea'],
    [20.44, -4.66, 'white'],
    [21.66, -4.23, 'azalea'],
    [21.13, -3.46, 'white'],
    [21.78, -2.64, 'azalea'],
    [22.32, -3.93, 'white'],
    [20.64, -2.78, 'mapleGold'],
  ] as const) {
    for (let i = 0; i < 6; i++) {
      const d = 0.08 * Math.sqrt(i);
      const px = x + Math.cos(i * 2.4) * d,
        pz = z + Math.sin(i * 2.4) * d;
      const h = 0.09 + random() * 0.09;
      if (i % 2 === 0) brush(b, px, y - 0.014, pz, 0.11, 'green');
      b.beam([px, y, pz], [px, y + h, pz], 0.008, 'leafDeep', 0.005, plain, 4);
      flower(b, px, y + h, pz, 0.054 + random() * 0.031, tone);
    }
  }

  // Most petals settle under the cherry, with a thinner drift past the shrine.
  for (const [x, z, spread, count] of [
    [22.33, -3.32, 0.81, 37],
    [21.48, -3.86, 0.58, 19],
    [20.62, -3.57, 0.52, 13],
    [20.53, -4.86, 0.44, 12],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2,
        r = spread * Math.sqrt(random());
      const leaf = new THREE.CircleGeometry(0.019 + random() * 0.022, 5);
      leaf
        .scale(1.4, 0.76, 1)
        .rotateZ(random() * Math.PI)
        .rotateX(-Math.PI / 2);
      b.part(
        leaf,
        random() < 0.23 ? 'mapleGold' : i % 2 ? 'blossom' : 'blossomLight',
        x + Math.cos(a) * r,
        y + 0.006 + random() * 0.004,
        z + Math.sin(a) * r * 0.74,
        plain,
      );
    }
  }
}

function peaks(b: ToonBuilder, life: LedgeLife) {
  // [crest X, height, Z, half widths, horizontal shift at foot, planting].
  // Planting: 0 bare, 1 shrubs, 2 pine, a cherry blossom colour or the shrine.
  // Keep the summit footprint intact. Short lateral shifts and staggered
  // shelves keep the lower flank slender and the cascade unobstructed.
  const main = [
    [-4.48, -3.02, 7.18, 1.39, 1.66, -0.4, 1.84, 1],
    [0.8, -4.03, 7.61, 2.21, 1.74, 0.44, 1.42, 2],
    [4.4, -6.54, 6.7, 2.17, 1.57, 0.83, 1.38, 'violet'],
    [6.94, -7.74, 4.34, 2.25, 1.57, 2.31, 1.52, 0],
    [9.47, -6.74, 0.8, 1.52, 1.86, 1.58, 0.94, 2],
    [7.06, -2.26, -3.55, 1.53, 1.88, 1.16, -0.48, 1],
    [6.3, -5.2, -6.34, 1.78, 2.15, 0.9, -0.96, 0],
    [2.7, -4.4, -8.35, 1.91, 1.64, 0.72, -1.24, 2],
    [-2.85, -2.95, -8.87, 1.73, 1.68, -0.48, -1.55, 'pink'],
    [-6.38, -5.11, -6.16, 2, 2.03, -1.3, -1, 1],
    [-8.83, -3.24, -1.6, 1.48, 1.94, -1.5, -0.2, 1],
    [-10.78, -6.51, 2.99, 1.63, 2.15, -0.43, 0.61, 2],
    [8.68, -13.1, 6.91, 2.08, 1.58, 2.04, -0.19, 0],
    [9.73, -11.03, -2.97, 1.75, 2.32, 1.24, -0.86, 2],
    [6.36, -16.1, -8.14, 2.24, 1.78, 1.26, -1, 1],
    [0.1, -13.9, -9.21, 2.05, 1.69, 0.25, -1.65, 1],
    [-10.52, -12.72, -0.98, 1.84, 2.3, -1.47, -0.38, 1],
    [-11.48, -18.21, 5.52, 1.92, 2.21, -1.13, 0.78, 'pink'],
    [11.72, -21, 1.64, 1.97, 2.78, 0.46, 0.65, 1],
    [-13.63, -21.18, -5.7, 1.78, 2.03, -0.84, -1.21, 2],
  ] as const;
  const companion = [
    [21.72, -2.95, -4.2, 2.51, 2.15, -2.15, 0.12, 'shrine'],
    [20.06, -9.78, -3.61, 1.72, 1.54, -2.74, 1.64, 0],
    [23.22, -11.12, -3.03, 1.86, 1.56, 2.69, 1.24, 0],
    [18.76, -15.67, -2.02, 1.94, 2, -1.47, 1.72, 2],
    [24.17, -16.53, -0.83, 1.81, 2.26, 1.46, 1.92, 1],
    [23.24, -13.84, -6.02, 1.87, 2.49, 1.26, -2.1, 'violet'],
    [20.35, -17.19, -6.46, 1.75, 2.19, -1.78, -1.64, 1],
    [26.23, -21.35, -5.23, 2.08, 2.74, 1.36, -0.63, 2],
    [17.67, -22.34, -4.32, 2.04, 2.32, -1.72, 1.32, 1],
  ] as const;
  for (const [centreX, centreZ, spurs] of [
    [0, 0, main],
    [21.72, -4.2, companion],
  ] as const)
    for (const [x, y, z, width, depth, dx, dz, tree] of spurs) {
      const shrine = tree === 'shrine';
      const random = seeded(Math.round((x + 14) * 39971 + (z + 14) * 1237));
      const dir = Math.atan2(x - centreX, z - centreZ);
      const s = Math.sin(dir),
        c = Math.cos(dir);
      const northSouth = Math.abs(c) > Math.abs(s);
      const span = (northSouth ? width : depth) * (0.87 + random() * 0.37);
      const reach = (northSouth ? depth : width) * (0.94 + random() * 0.24);
      const facing = dir + (random() - 0.5) * 0.95;
      const h = y - valley.bottom;
      const grass = tree !== 0;
      const offset = grass ? 0.44 : 0.21;
      const tx = x + s * reach * offset,
        tz = z + c * reach * offset;
      const tone = random() < 0.48 ? 'strata' : 'crag';
      const drift = (random() - 0.5) * span * 1.88;
      const seam = h > 14 ? y - h * (0.31 + random() * 0.29) : valley.bottom;
      const rootX = x + dx,
        rootZ = z + dz;
      const mx =
        THREE.MathUtils.lerp(x, rootX, (y - seam) / h) +
        drift * c +
        s * reach * 0.52;
      const mz =
        THREE.MathUtils.lerp(z, rootZ, (y - seam) / h) -
        drift * s +
        c * reach * 0.52;
      // High fins, massive buttresses and projecting stones have different
      // axes. The upper root penetrates the lower stone across the joint.
      const cap = addRock(
        b,
        {
          crown: [tx, y, tz],
          foot: [mx, seam - 2.65, mz],
          // Widen and level just the grassy crown above the saddle.
          width: span * (shrine ? 1.18 : 1),
          depth: reach * (shrine ? 1.11 : 1),
          facing,
          tilt: shrine
            ? [0, 0]
            : [
                (random() - 0.5) * span * (grass ? 0.59 : 1.44),
                -reach * (grass ? 0.21 : 0.55),
              ],
          grass,
        },
        tone,
      );
      if (seam > valley.bottom) {
        addRock(
          b,
          {
            crown: [mx + reach * 0.35 * s, seam, mz + reach * 0.35 * c],
            foot: [rootX, valley.bottom - 0.9, rootZ],
            width: span * (1.04 + random() * 0.46),
            depth: reach * (1.16 + random() * 0.28),
            facing: dir + (random() - 0.5) * 1.32,
            tilt: [span * (random() - 0.5) * 1.07, -reach * 0.2],
            grass: false,
          },
          random() < 0.7 ? tone : 'strata',
        );
      }
      if (!grass) continue;
      dressLedge(b, life, cap, dir, false);
      if (shrine) {
        buildHokora(b);
        buildLedgeCherry(
          b,
          random,
          tx + 0.97,
          y - 0.06,
          tz + 0.14,
          0.86,
          'pink',
          true,
        );
        dressShrineGarden(b, y);
        continue;
      }
      const size = Math.min(span, reach);
      // Plant towards an actual corner of the sloping ledge, keeping the
      // trunk at the crown and the shrubs rooted in the same plane.
      const corner = cap[Math.floor(random() * cap.length)]!;
      const anchor = new THREE.Vector3(tx, y, tz).lerp(corner, 0.45);
      thicket(
        b,
        random,
        anchor.x,
        anchor.y - 0.06,
        anchor.z,
        size * (0.41 + random() * 0.19),
        dir,
      );
      if (tree === 1) thicket(b, random, tx, y, tz, size * 0.57, dir);
      if (tree === 2) pine(b, tx, y - 0.07, tz, 1 + random() * 0.36);
      if (typeof tree === 'string')
        buildLedgeCherry(
          b,
          random,
          tx,
          y - 0.06,
          tz,
          0.73 + random() * 0.26,
          tree,
        );
    }
}

// The green apron joins both summits, dipping below the plunge pool.
export function meadowDistance(x: number, z: number) {
  return (
    Math.hypot((x - 8) * 0.73, (z - 6) * 0.94) +
    1.45 * Math.cos(x * 0.45) * Math.sin(z * 0.28)
  );
}

function poolClearance(x: number, z: number) {
  const dx = x - plungePool.x,
    dz = z - plungePool.z;
  return Math.hypot(dx, dz) - poolRadius(plungePool, Math.atan2(dz, dx));
}

export function meadowHeight(x: number, z: number) {
  const edge = THREE.MathUtils.smoothstep(meadowDistance(x, z), 20, 28);
  const ridge =
    THREE.MathUtils.smoothstep(x, 2, 14) *
    (2.8 + 0.72 * Math.sin(z * 0.29) + 0.64 * Math.cos(x * 0.38));
  const meadow = THREE.MathUtils.lerp(
    valley.floor - 0.21 + ridge,
    valley.bottom,
    edge,
  );
  // Let the turf slope down to the irregular waterline, with room for
  // interpolation between neighbouring terrain vertices along the bank.
  const bank = poolClearance(x, z);
  // Keep a grassy rim where the western shore meets the outer slope.
  const rimHeight = THREE.MathUtils.lerp(
    plungePool.y + 0.32,
    valley.bottom,
    THREE.MathUtils.smoothstep(bank, 2.8, 8),
  );
  return THREE.MathUtils.lerp(
    plungePool.y - 0.045,
    Math.max(meadow, rimHeight),
    THREE.MathUtils.smoothstep(bank, 0.72, 2.8),
  );
}
function foothills(b: ToonBuilder) {
  // Talus gathers below the steep faces and in the saddle between peaks.
  const chips = seeded(8016);
  for (const [x, z, size] of [
    [-5.6, 15.4, 0.61],
    [0.7, 19.1, 0.83],
    [6.1, 17.9, 0.58],
    [11.5, 16.4, 0.87],
    [15.6, 10.1, 0.72],
    [15.8, 4.2, 0.69],
    [15.3, -4.7, 0.55],
    [13.8, -12.6, 0.84],
    [5.1, -16.6, 0.65],
    [-4.7, -16.1, 0.92],
    [-12.9, -13.6, 0.75],
    [-17.2, -7.4, 0.73],
    [-18.8, 2.1, 0.66],
    [20.6, 8.2, 0.75],
    [25.6, 6.1, 0.84],
    [30.5, 2.7, 0.76],
    [29.1, -8.7, 0.62],
    [20.3, -13.8, 0.85],
  ] as const) {
    scatterRubble(b, chips, size, (distance) => {
      const angle = chips() * Math.PI * 2;
      const px = x + Math.cos(angle) * distance;
      const pz = z + Math.sin(angle) * distance;
      return new THREE.Vector3(px, meadowHeight(px, pz), pz);
    });
  }
  let random = seeded(515);
  // Leave room for the crowns between the foot of the cliff and the pool.
  for (let i = 0; i < 82; i++) {
    const x = -24 + random() * 60,
      z = 9 + random() * 18;
    if (Math.hypot(x, z) < 15 || poolClearance(x, z) < 1.55) continue;
    const y = meadowHeight(x, z);
    if (y < valley.floor - 1.2) continue;
    const s = 0.5 + random() * 0.95;
    // Resume the original planting sequence after the former poolside
    // cherry so the remaining pines and shrubs stay in place.
    if (i === 24) random = seeded(201303688);
    else if (i % 8 === 0 && z < 22) pine(b, x, y - 0.2, z, 1.55 * s);
    for (let k = 0; k < 7; k++) {
      const px = x + Math.cos(k * 2.4) * s * random() * 1.56,
        pz = z + Math.sin(k * 2.4) * s * random() * 1.36;
      const py = meadowHeight(px, pz);
      const radius = (0.32 + random() * 0.42) * s;
      brush(b, px, py - 0.085 * s, pz, radius, 'green');
    }
  }
}

export function buildMountain(b: ToonBuilder) {
  foothills(b);
  escarpment(b);
  const ledges: LedgeLife = { grass: [], fireflies: [] };
  peaks(b, ledges);
  rockBeds(b, ledges);
  buttress(b);
  buildShimenawa(b);
  const random = seeded(720);
  const rimBrush = seeded(724);
  // Keep the cliff continuous beneath the rim shrubs and trailing vines.
  for (let i = 0; i < rim.length; i++) {
    const [x, z] = rim[i]!,
      [nx, nz] = rim[(i + 1) % rim.length]!;
    const count = Math.ceil(Math.hypot(nx - x, nz - z) / 0.36);
    const patch = Math.sin(x * 1.3 + z * 0.83) > 0.05;
    for (let j = 0; j < count; j++) {
      const f = (j + random() * 0.6) / count;
      const px = x + (nx - x) * f,
        pz = z + (nz - z) * f;
      if (nearWater(px, pz, 0.35)) continue;
      const r = 0.14 + random() * 0.29;
      if (j === 0 && patch && !nearWater(px, pz, 0.78))
        thicket(
          b,
          rimBrush,
          px,
          -0.095,
          pz,
          0.32 + rimBrush() * 0.34,
          Math.atan2(z - nz, nx - x),
        );
      if (random() < (patch ? 0.72 : 0.16)) {
        brush(b, px, -0.09 + random() * 0.09, pz, r, 'green', true);
        const length = 2 + Math.floor(random() * 7);
        if (j % 2 === 0)
          trailingIvy(b, px, pz, Math.atan2(nz - z, x - nx), length * 0.21);
      }
    }
  }
  // Broad banks of green shrubs along the foot of the exposed slabs.
  const footBrush = seeded(721);
  for (const [x, z, size] of [
    [-5.18, 14.29, 1.03],
    [-2.8, 14.1, 1.26],
    [-1.2, 13.2, 1.19],
    [4.6, 14.85, 1.18],
    [6.5, 13.42, 1.65],
    [9.6, 11.83, 1.38],
    [12.4, 8.9, 1.4],
    [19.7, 4.91, 1.7],
    [22.65, 4.14, 1.52],
    [24.8, 3.6, 1.24],
    [26.3, 2.7, 1.15],
  ] as const)
    thicket(b, footBrush, x, meadowHeight(x, z), z, size, footBrush() * 0.7);
  // Thin the outer forest more heavily without moving any surviving trees.
  const keepTree = seeded(743);
  const trunks: [number, number][] = [];
  for (let i = 0; i < 720; i++) {
    const angle = random() * Math.PI * 2;
    const d = 22 + random() * 31;
    const x = d * Math.cos(angle),
      z = d * Math.sin(angle);
    const nearPool =
      Math.hypot(x - plungePool.x, z - plungePool.z) < plungePool.r + 5;
    if (Math.hypot((x - 8) * 0.73, (z - 6) * 0.94) < (nearPool ? 21 : 15))
      continue;
    const s = (0.55 + random() * 1.43) * (nearPool ? 0.43 : z > 15 ? 0.76 : 1);
    const distance = THREE.MathUtils.smoothstep(d, 27, 46);
    const density = 0.7 - 0.4 * distance;
    if (keepTree() >= density) continue;
    // Leave wider clearings toward the misty edge of the valley.
    const spacing = THREE.MathUtils.lerp(2.5, 5, distance);
    if (trunks.some(([tx, tz]) => (x - tx) ** 2 + (z - tz) ** 2 < spacing ** 2))
      continue;
    if (nearPool && poolClearance(x, z) < s + 0.6) continue;
    trunks.push([x, z]);
    const y = meadowHeight(x, z) - 0.14;
    forestTree(b, x, y, z, s, i % 3 === 0);
  }
  return ledges;
}
