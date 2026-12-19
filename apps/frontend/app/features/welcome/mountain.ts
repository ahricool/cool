import * as THREE from 'three';
import { addRock } from './rock';
import { valley } from './layout';
import { middlePool, plungePool, poolRadius } from './stream';
import { seeded, type ToonBuilder, type Tone } from './toon';
import { pine, sakura } from './vegetation';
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

// A few low, sloping shelves break up the foot of the long cliff faces.
function outcrops(b: ToonBuilder) {
  // X Y Z, half span, projection, drop, facing, lean.
  const slabs = [
    [-1.28, -27.96, 14.58, 3.79, 2.4, 7.6, -0.17, 0.36],
    [7.27, -26.47, 11.17, 4.15, 2.32, 9.3, 0.54, 0.9],
    [-14.58, -28.42, 5.26, 4.64, 2.52, 7.21, -1.18, 0.47],
    [-8.74, -28.34, -10.7, 4.38, 2.47, 6.61, -2.34, -0.73],
    [0.79, -28.67, -12.1, 5.31, 2.21, 6.92, 2.97, 0.18],
    [10.28, -25.53, -8.73, 4.83, 2.74, 7.26, 2.33, -0.87],
    [20.14, -24.92, -9.37, 3.63, 2.27, 7.18, 3.53, -1.24],
    [26.62, -26.66, -1.27, 4.57, 2.18, 6.86, 1.33, 0.44],
    [20.69, -26.95, 4.95, 4.35, 2.88, 7.63, -0.17, 0.94],
  ] as const;
  for (const [x, y, z, width, depth, height, facing, lean] of slabs) {
    const c = Math.cos(facing),
      s = Math.sin(facing);
    const random = seeded(Math.floor((x + 20) * 617 + (z + 16) * 1783));
    const pitch = (random() - 0.5) * 0.48;
    const inset = depth * 0.82;
    const cap = addRock(
      b,
      {
        crown: [x, y, z],
        foot: [x + c * lean - s * inset, y - height, z - s * lean - c * inset],
        facing,
        width,
        depth,
        tilt: [width * pitch, -depth * 0.69],
        grass: true,
      },
      random() < 0.51 ? 'strata' : 'granite',
    );
    const outer = cap.reduce((a, b) =>
      (a.x - b.x) * s + (a.z - b.z) * c > 0 ? a : b,
    );
    const shrub = new THREE.Vector3(x, y, z).lerp(outer, 0.53);
    thicket(b, random, shrub.x, shrub.y, shrub.z, 1.06, facing);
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
  const cool = random() < 0.31;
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
    b.ball(
      r,
      cool ? 'heatherShade' : 'cliffLeaf',
      px,
      y + rise * 0.35 - 0.05,
      pz,
      [1.07, 1.24, 0.96],
      { outline: false },
      0,
    );
    b.ball(
      r * 0.79,
      cool ? 'heather' : 'cliffBrush',
      px,
      y + rise * 0.77,
      pz,
      [1.13, 0.94, 1.06],
      { outline: false },
      0,
    );
    if (i % 3 === 0)
      b.ball(
        r * 0.49,
        cool ? 'flowerTip' : 'cliffTip',
        px,
        y + rise * 0.77 + r * 0.54,
        pz,
        [1.35, 0.83, 1],
        { outline: false },
        0,
      );
  }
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
    const extent = poolRadius(middlePool, a) + r * (0.115 + random() * 0.057);
    const u = Math.cos(a) * extent,
      v = Math.sin(a) * extent;
    lip.push([x + u, y, z + v]);
    edge.push([x + u * 1.03, y - 0.5 - random() * 1.08, z + v]);
  }
  skin(b, [], [[x, y, z], ...lip, lip[0]!], 'cliffGrass');
  skin(b, lip, edge, 'strata');
  const shelf = y - 3.8;
  const root: Point[] = edge.map(([px, , pz]) => [
    x + (px - x) * 0.76,
    shelf,
    z + (pz - z) * 0.72 - 0.81,
  ]);
  skin(b, edge, root, 'crag');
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

function peaks(b: ToonBuilder) {
  // [crest X, height, Z, half widths, horizontal shift at foot, planting].
  // Planting: 0 bare, 1 shrubs, 2 pine, 3 cherry.
  // Keep the summit footprint intact. Short lateral shifts and staggered
  // shelves keep the lower flank slender and the cascade unobstructed.
  const main = [
    [-4.48, -3.02, 7.18, 1.88, 1.66, -0.4, 1.84, 1],
    [0.8, -4.03, 7.61, 3.15, 1.74, 0.44, 2.82, 2],
    [4.4, -6.54, 6.7, 2.65, 1.57, 0.83, 2.18, 3],
    [7.67, -1.85, 4.94, 2.25, 1.85, 2.38, 1.32, 0],
    [9.47, -6.74, 0.8, 1.52, 2.94, 2.18, 0.94, 2],
    [6.3, -5.2, -6.34, 2.56, 2.48, 1.9, -1.96, 0],
    [2.7, -4.4, -8.35, 2.73, 1.64, 0.72, -2.84, 2],
    [-2.85, -2.95, -8.26, 3.05, 1.68, -0.48, -2.55, 3],
    [-6.38, -5.11, -6.16, 2.78, 2.03, -2.3, -2, 1],
    [-8.83, -3.24, -1.6, 1.94, 2.95, -2.5, -0.2, 1],
    [-10.78, -6.51, 2.99, 1.63, 2.44, -1.43, 0.61, 2],
    [-1.48, -15.7, 10.12, 3.62, 1.7, 0.3, 2.48, 3],
    [3.52, -12.05, 10.02, 2.67, 1.98, 0.54, 2.23, 2],
    [8.68, -13.1, 6.91, 2.08, 2.98, 2.04, 1.19, 0],
    [8.98, -11.03, -2.97, 1.75, 3.32, 2.24, -0.86, 2],
    [-6.55, -15.7, -10.03, 3.18, 1.88, -0.39, -1.74, 2],
    [-11.48, -18.21, 5.52, 1.92, 2.21, -1.13, 0.78, 3],
    [-3.77, -22.9, 12.35, 2.44, 1.67, -0.78, 1.25, 2],
    [-10.77, -22.73, -5.7, 1.78, 3.16, -0.84, -1.21, 2],
  ] as const;
  const companion = [
    [21.72, -4.65, -4.2, 2.37, 1.77, -2.15, 0.12, 3],
    [23.74, -9.5, -3.03, 1.76, 2.15, 2.17, 1.24, 0],
    [19.22, -15.67, -2.02, 1.94, 2.55, -1.47, 1.72, 2],
    [24.17, -16.53, -0.83, 1.81, 2.66, 1.46, 1.92, 1],
    [23.24, -13.84, -6.02, 2.62, 2.49, 1.26, -2.1, 3],
    [20.35, -17.19, -6.46, 2.58, 2.19, -1.78, -1.64, 1],
    [21.97, -20.6, 0.97, 2.74, 2.16, -0.44, 1.91, 2],
    [25.44, -21.35, -4.55, 2.08, 2.74, 1.36, -0.63, 2],
  ] as const;
  for (const [centreX, centreZ, spurs] of [
    [0, 0, main],
    [21.72, -4.2, companion],
  ] as const)
    for (const [x, y, z, width, depth, dx, dz, tree] of spurs) {
      const random = seeded(Math.round((x + 14) * 39971 + (z + 14) * 1237));
      const dir = Math.atan2(x - centreX, z - centreZ);
      const s = Math.sin(dir),
        c = Math.cos(dir);
      const northSouth = Math.abs(c) > Math.abs(s);
      const span = (northSouth ? width : depth) * (0.87 + random() * 0.37);
      const reach = (northSouth ? depth : width) * (0.94 + random() * 0.24);
      const facing = dir + (random() - 0.5) * 0.95;
      const grass = tree !== 0;
      const offset = grass ? 0.44 : 0.21;
      const tx = x + s * reach * offset,
        tz = z + c * reach * offset;
      const tone = random() < 0.48 ? 'strata' : 'crag';
      // Each planted ledge and its root form one uninterrupted face.
      const cap = addRock(
        b,
        {
          crown: [tx, y, tz],
          foot: [x + dx, valley.bottom - 0.9, z + dz],
          width: span,
          depth: reach,
          facing,
          tilt: [
            (random() - 0.5) * span * (grass ? 0.59 : 1.44),
            -reach * (grass ? 0.21 : 0.55),
          ],
          grass,
        },
        tone,
      );
      if (!grass) continue;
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
      if (tree === 3)
        sakura(b, random, tx, y - 0.06, tz, 0.73 + random() * 0.26);
    }
}

// The green apron joins both summits, dipping below the plunge pool.
export function meadowDistance(x: number, z: number) {
  return (
    Math.hypot((x - 8) * 0.73, (z - 6) * 0.94) +
    1.45 * Math.cos(x * 0.45) * Math.sin(z * 0.28)
  );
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
  const dx = x - plungePool.x,
    dz = z - plungePool.z;
  const bank = Math.hypot(dx, dz) - poolRadius(plungePool, Math.atan2(dz, dx));
  return THREE.MathUtils.lerp(
    plungePool.y - 0.045,
    meadow,
    THREE.MathUtils.smoothstep(bank, 0.72, 2.8),
  );
}
function foothills(b: ToonBuilder) {
  let random = seeded(515);
  // Leave room for the crowns between the foot of the cliff and the pool.
  for (let i = 0; i < 82; i++) {
    const x = -24 + random() * 60,
      z = 9 + random() * 18;
    if (
      Math.hypot(x, z) < 15 ||
      Math.hypot(x - plungePool.x, z - plungePool.z) < plungePool.r + 1.55
    )
      continue;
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
      b.ball(
        (0.32 + random() * 0.42) * s,
        'shrubGreen',
        px,
        py,
        pz,
        [1.15, 0.62, 1],
        { outline: false },
        0,
      );
      if (k % 2)
        b.ball(
          0.14 * s,
          i % 3 ? 'azalea' : 'blossomPaint',
          px,
          py + 0.26 * s,
          pz,
          [1.6, 1, 1.22],
          { outline: false },
          0,
        );
    }
  }
}

export function buildMountain(b: ToonBuilder) {
  foothills(b);
  escarpment(b);
  peaks(b);
  outcrops(b);
  buttress(b);
  const random = seeded(720);
  const rimBrush = seeded(724);
  // Shrubs break the lip of the plateau. Exposed stone follows the contour.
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
      if (j === 0 && !nearWater(px, pz, 1.2)) {
        addRock(
          b,
          {
            crown: [px, -0.47, pz],
            foot: [px * 0.93, -2.1 - 7 * r, pz * 0.93],
            width: 0.21 + r * 1.47,
            depth: 0.17 + r,
            facing: Math.atan2(px, pz),
            tilt: [0.23 * Math.sin(i * 3.1), -0.13],
            grass: false,
          },
          i % 2 ? 'granite' : 'crag',
        );
      }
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
        b.ball(
          r,
          i % 3 ? 'shrubDeep' : 'shrubGreen',
          px,
          -0.12 + random() * 0.14,
          pz,
          [1.21, 0.81, 1.15],
          { outline: false },
          1,
        );
        const length = 2 + Math.floor(random() * 7);
        if (j % 2 === 0)
          for (let k = 1; k <= length; k++)
            b.ball(
              0.19 - 0.014 * k,
              'leafDeep',
              px * 1.045,
              -k * 0.21,
              pz * 1.054,
              [1.1, 1.54, 1],
              { outline: false },
              0,
            );
      }
    }
  }
  // Broad banks of coloured shrubs along the foot of the exposed slabs.
  const brush = seeded(721);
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
    thicket(b, brush, x, meadowHeight(x, z), z, size, brush() * 0.7);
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
    trunks.push([x, z]);
    const y = meadowHeight(x, z) - 0.14;
    b.cylinder(0.18 * s, 0.1 * s, s, 'bark', x, y + s * 0.45, z, 5, {
      outline: false,
    });
    if (i % 3 === 0) {
      b.ball(
        1.21 * s,
        'forest',
        x,
        y + 1.36 * s,
        z,
        [1, 1.38, 1],
        { outline: false },
        1,
      );
      b.ball(
        s,
        'shrubDeep',
        x,
        y + 1.92 * s,
        z,
        [1.1, 0.92, 1.07],
        { outline: false },
        1,
      );
      continue;
    }
    for (let j = 0; j < 3; j++)
      b.cylinder(
        (0.87 - 0.18 * j) * s,
        0,
        s * 1.63,
        j === 0 ? 'forest' : j === 1 ? 'pine' : 'pineLight',
        x,
        y + s * (1.38 + j * 0.56),
        z,
        7,
        { outline: false },
      );
  }
}
