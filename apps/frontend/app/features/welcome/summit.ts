// The western shelf carries the spring. Break up the silhouette with a
// recessed spillway, a southern promontory and two smaller eastern shelves.
// Geometry, planting and walking all follow the same contour in XZ.
export const rim = [
  [-11.62, 1.15],
  [-11.28, -0.38],
  [-10.06, -1.46],
  [-9.32, -1.62],
  [-8.45, -2.68],
  [-8.77, -4.41],
  [-7.5, -6.61],
  [-6.42, -6.86],
  [-5.11, -8.36],
  [-3.65, -8.8],
  [-2.27, -8.54],
  [-0.51, -8.23],
  [1.76, -8.6],
  [3.95, -8.41],
  [5.13, -7.38],
  [6.35, -7.2],
  [7.97, -5.81],
  [8.51, -4.22],
  [7.84, -2.8],
  [7.97, -1.4],
  [9.57, 0.18],
  [9.84, 1.71],
  [9.12, 2.6],
  [8.13, 3.05],
  [7.84, 4.12],
  [7.14, 5.84],
  [5.73, 6.98],
  [4.6, 7.04],
  [3.13, 6.76],
  [2.02, 7.61],
  [0.57, 7.86],
  [-1.22, 8.89],
  [-2.87, 8.62],
  [-3.43, 7.65],
  [-4.84, 7.44],
  [-6.3, 6.55],
  [-7.26, 6.44],
  [-8.15, 6.53],
  [-9.02, 5.36],
  [-10.63, 4.67],
  [-11.68, 3.51],
  [-12.03, 2.14],
] as const;

export function onSummit(x: number, z: number, inset = 0) {
  let inside = false;
  for (let i = 0; i < rim.length; i++) {
    const [ax, az] = rim[i]!,
      [bx, bz] = rim[(i + 1) % rim.length]!;
    const dx = bx - ax,
      dz = bz - az;
    if (az > z !== bz > z && x < ax + ((z - az) * dx) / dz) inside = !inside;
    if (inset > 0) {
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
      );
      if ((x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2 < inset * inset)
        return false;
    }
  }
  return inside;
}

export const spring = { x: -8.64, y: 0.063, z: 1.82, rx: 2.43, rz: 2.14 };
export function bankRadius(angle: number) {
  return (
    1 +
    0.087 * Math.sin(3 * angle + 0.8) +
    0.052 * Math.cos(5 * angle - 0.6) +
    0.028 * Math.sin(8 * angle)
  );
}
export function bankPoint(angle: number) {
  const r = bankRadius(angle);
  return {
    x: spring.x + spring.rx * r * Math.cos(angle),
    z: spring.z + spring.rz * r * Math.sin(angle),
  };
}

// X, surface level, Z, half-width. Start slightly inside the pool.
export const brook: [number, number, number, number][] = [
  [-8.26, spring.y + 0.008, 3.34, 0.55],
  [-8.05, spring.y + 0.005, 3.94, 0.36],
  [-7.63, 0.056, 4.45, 0.26],
  [-7.26, 0.051, 4.87, 0.24],
  [-7.09, 0.046, 5.32, 0.27],
  [-7.14, 0.043, 5.96, 0.32],
  [-7.31, 0.039, 6.58, 0.39],
];

export function nearWater(x: number, z: number, margin = 0) {
  if (x > -5.6 + margin) return false;
  const u = (x - spring.x) / spring.rx,
    v = (z - spring.z) / spring.rz;
  if (Math.hypot(u, v) <= bankRadius(Math.atan2(v, u)) + margin / spring.rz)
    return true;
  for (let i = 1; i < brook.length; i++) {
    const [ax, , az, aw] = brook[i - 1]!,
      [bx, , bz, bw] = brook[i]!;
    const dx = bx - ax,
      dz = bz - az;
    const t = Math.max(
      0,
      Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
    );
    if (
      Math.hypot(x - ax - t * dx, z - az - t * dz) <
      aw + (bw - aw) * t + margin
    )
      return true;
  }
  return false;
}

export const summitTrees = [
  ['sakura', -9.04, -0.95, 0.84],
  ['pine', -11.16, 2.72, 0.73],
  ['cedar', -6.34, -6.22, 0.82],
  ['pine', 4.72, -6.68, 0.81],
  ['cedar', 7.09, -4.52, 0.93],
  ['sakura', 8.31, 0.9, 0.82],
  ['pine', 6.56, 4.44, 0.69],
  ['pine', -3.05, 7.08, 0.65],
] as const;
export const summitRocks = [
  [-7.5, -1.88, 0.48],
  [-10.18, -0.52, 0.42],
  [-10.57, 4.15, 0.49],
  [-5.98, 6.16, 0.34],
  [-2.25, 8.12, 0.45],
  [-1.73, 7.96, 0.28],
  [1.62, 6.88, 0.24],
  [4.85, 6.44, 0.36],
  [6.89, 3.64, 0.43],
  [8.87, 1.95, 0.41],
  [7.27, -1.59, 0.52],
  [6.8, -1.23, 0.26],
  [7.54, -5.23, 0.41],
  [4.08, -7.54, 0.33],
  [-4.69, -7.5, 0.52],
] as const;
