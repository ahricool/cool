import * as THREE from 'three';
import { valley } from './layout';
import { brook } from './summit';

// Horizontal water and falling water share a single arc-length coordinate.
// Rows are [centre x, surface y, z, half width].
export const middlePool = { x: -8.55, y: -7.55, z: 8.13, r: 2.05, phase: 0.7 };
export const plungePool = {
  x: -10.66,
  y: valley.floor - 0.62,
  z: 13.52,
  r: 3.82,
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

// Both edges of the water stay plumb after the short turn over the lip.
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
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  let distance = 0;
  rows.forEach(([x, y, z, w], i) => {
    if (i) {
      const last = rows[i - 1]!;
      distance += Math.hypot(x - last[0], y - last[1], z - last[2]);
    }
    for (let j = 0; j <= 12; j++) {
      const side = j / 6 - 1;
      positions.push(x + side * w, y, z + (1 - side * side) * w * 0.16);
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
