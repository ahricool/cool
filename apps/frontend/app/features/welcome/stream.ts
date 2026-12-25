import * as THREE from 'three';
import { valley } from './layout';
import { brook } from './summit';

// Horizontal water and falling water share a single arc-length coordinate.
// Rows are [centre x, surface y, z, half width].
export const middlePool = { x: -8.55, y: -7.55, z: 8.13, r: 2.05, phase: 0.7 };
export const plungePool = {
  x: -12.6,
  y: valley.floor - 0.62,
  z: 15.85,
  r: 6.62,
  phase: 2.8,
};

export type Pool = typeof middlePool;

// The water, supporting ledge and stones follow the same scalloped shore.
// Keep a deeper bay on the uphill side, where the falling sheet lands.
export function poolRadius(pool: Pool, a: number) {
  const { phase, r } = pool;
  return (
    r *
    (1 +
      0.092 * Math.sin(3 * a + phase) +
      0.061 * Math.cos(5 * a - phase) +
      0.028 * Math.sin(8 * a + phase) +
      0.12 * Math.max(0, Math.cos(a + 0.94)) ** 12)
  );
}

// The two end rows anchor the sheet at the lip and the point of impact.
function drop(
  x: number,
  y: number,
  z: number,
  width: number,
  bottom: number,
): THREE.Vector4Tuple[] {
  return [
    [x, y, z, width],
    [x, bottom - 0.1, z, width],
  ];
}

export const cascades: THREE.Vector4Tuple[][] = [
  [
    ...brook,
    [-7.46, 0.02, 6.84, 0.375],
    [-7.52, -0.016, 6.97, 0.365],
    [-7.545, -0.069, 7.04, 0.36],
    ...drop(-7.55, -0.14, 7.07, 0.36, middlePool.y),
  ],
  [
    [-8.58, middlePool.y + 0.012, 8.92, 0.76],
    [-8.72, middlePool.y + 0.009, 9.87, 0.59],
    [-8.87, middlePool.y + 0.005, 10.36, 0.48],
    [-8.98, middlePool.y - 0.012, 10.61, 0.46],
    [-9.03, middlePool.y - 0.044, 10.76, 0.45],
    [-9.047, middlePool.y - 0.1, 10.85, 0.45],
    ...drop(-9.05, -7.73, 10.89, 0.45, plungePool.y),
  ],
];

export function streamGeometry(rows: THREE.Vector4Tuple[]) {
  // Sample more closely where the water turns over the lip. The sheet
  // draws together as it accelerates and fans out just above the pool.
  const [x0, y0, z0, width] = rows.at(-2)!;
  const height = y0 - rows.at(-1)![1];
  const sections = Math.ceil(height * 3);
  const path = rows.slice(0, -1);
  for (let i = 1; i <= sections; i++) {
    const t = (i / sections) ** 1.5;
    const depth = height * t;
    const bend = (1 - Math.exp(-depth * 4)) * (1 - t);
    const spread = 1 - 0.14 * bend + 0.32 * t ** 3;
    path.push([x0, y0 - depth, z0 + width * 0.45 * bend, width * spread]);
  }
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  let distance = 0;
  path.forEach(([x, y, z, w], i) => {
    if (i) {
      const last = path[i - 1]!;
      distance += Math.hypot(x - last[0], y - last[1], z - last[2]);
    }
    const fold = THREE.MathUtils.smoothstep(y0 - y, 0, 0.52);
    for (let j = 0; j <= 12; j++) {
      const side = j / 6 - 1;
      const ridge = Math.sin(side * 8 + 0.24 * distance) * fold;
      positions.push(x + side * w, y, z + (1 - side * side + ridge) * w * 0.16);
      uv.push(side, distance);
      const n = i * 13 + j;
      if (i && j) indices.push(n - 14, n - 1, n, n - 14, n, n - 13);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
