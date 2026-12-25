import { nearWater, onSummit } from './summit';
/** The shrine court stays at zero above the valley floor. */
export const valley = { floor: -30, bottom: -34, radius: 145 };
// The small shrine looks across the saddle from the companion summit.
export const hokora = { x: 20.98, y: -2.95, z: -4.16, yaw: -0.78, scale: 0.5 };
export const lookout = { half: 1.85, end: -9.75 };
export const terrace = { top: 0.72, front: -0.45, back: -7.85, half: 3.75 };
export const hall = { x: 0, z: -3.95, floor: 1.42, width: 3.7, depth: 2.4 };
export const stairs = { half: 0.82, front: 0.85, steps: 5 };
export const path = { half: 0.78, start: 0.85, end: 6.25, top: 0.07 };
export const gravel = { minX: -4.95, maxX: 4.3, minZ: 0.5, maxZ: 5.95 };
export const torii = { z: 4.85, half: 1.28, height: 2.75 };
export const office = {
  x: 4.98,
  z: -3.05,
  base: 0.32,
  width: 2.05,
  depth: 2.9,
};
export const mound = { x: -6.85, z: -4.45, top: 0.95 };
export const sakuraTrees = [
  { x: mound.x + 0.1, z: mound.z + 0.05, y: mound.top, scale: 1.9 },
  { x: 4.95, z: 4.65, y: 0, scale: 0.78 },
];

// Centre of the swing and spacing of its rope ties, in summit coordinates.
export const cherrySwing = {
  x: sakuraTrees[0]!.x + 2.22,
  z: sakuraTrees[0]!.z - 0.24,
  halfSpan: 0.4,
  width: 1,
  depth: 0.35,
  seat: 0.58,
  amplitude: 0.075,
};

/** Stone lanterns: `y` is where the flame sits. */
export const lanterns = [
  { x: -1.75, z: 2.55, base: 0, y: 0.88 },
  { x: 1.75, z: 2.55, base: 0, y: 0.88 },
  { x: -2.45, z: -1.55, base: terrace.top, y: terrace.top + 0.88 },
  { x: 2.45, z: -1.55, base: terrace.top, y: terrace.top + 0.88 },
];

export const temizuya = { x: -3.95, z: 3.35 };
export const bambooGroves = {
  rear: { x: 5.55, z: -5.55, scale: 1, stems: 7 },
  temizuya: { x: -5.2, z: 5.15, scale: 0.54, stems: 5 },
};
export const emaRack = { x: 3.15, z: 1.55 };
export const omikuji = { x: 4.55, z: 2.75 };
export const noticeBoard = { x: 2.85, z: 5.55 };
/** Front canopy (kōhai) posts carry the bell above the offering box. */
export const canopy = { half: 0.95, z: -1.46, top: 2.95 };
export const bellRope = { x: 0, z: -0.84, top: 2.42, bottom: 1.05 };
export const offeringBox = { x: 0, z: -1.52 };
export const storehouse = { x: -5.0, z: -1.75 };

// Grassy shelves on either side of the lily pond outlet.
export const waterSlimes = [
  { x: -9.65, z: 4.42, r: 0.18, yaw: 0.79, horns: false },
  { x: -8.53, z: 4.85, r: 0.255, yaw: 0.42, horns: true },
  { x: -6.68, z: 4.14, r: 0.21, yaw: 0.24, horns: false },
];

export type CatPose = 'sit' | 'loaf' | 'curl' | 'sprawl' | 'stretch';
/** Shrine cats, each settled somewhere in its own pose; `yaw` 0 faces +z. */
export const cats: {
  pose: CatPose;
  x: number;
  z: number;
  yaw: number;
  coat: 'ginger' | 'cream' | 'grey' | 'black' | 'calico';
}[] = [
  { pose: 'sit', x: -0.95, z: 1.6, yaw: 0.7, coat: 'ginger' },
  { pose: 'loaf', x: 1.55, z: -1.7, yaw: 0.5, coat: 'black' },
  { pose: 'curl', x: -3.35, z: 1.95, yaw: 0, coat: 'calico' },
  { pose: 'sprawl', x: 1.3, z: 4.35, yaw: 1.3, coat: 'grey' },
  { pose: 'stretch', x: 2.25, z: 3.45, yaw: 0.9, coat: 'cream' },
];

/** Rough courtyard obstacles that rain ripples keep clear of; walking uses walk.ts. */
export const obstacles = [
  { x: -torii.half, z: torii.z, r: 0.45 },
  { x: torii.half, z: torii.z, r: 0.45 },
  ...lanterns
    .filter((lantern) => lantern.z > 0)
    .map(({ x, z }) => ({ x, z, r: 0.55 })),
  { ...temizuya, r: 1.15 },
  { ...emaRack, r: 0.95 },
  { ...omikuji, r: 0.6 },
  { ...noticeBoard, r: 0.6 },
  { x: sakuraTrees[1]!.x, z: sakuraTrees[1]!.z, r: 1.0 },
];

/** Open places in the front court where fallen petals gather. */
export const roamSpots: [number, number][] = [
  [1.55, 3.55],
  [-2.55, 2.3],
  [-1.15, 3.75],
  [-2.85, 4.85],
  [-0.1, 1.55],
  [0.6, 3.25],
  [0.35, 5.45],
  [-3.6, 1.45],
];

// A worn gravel bed fades into grass along a scalloped, rounded outline.
// Use the same radial function to lay the stones and to place feet and petals.
export const court = {
  x: (gravel.minX + gravel.maxX) / 2,
  z: (gravel.minZ + gravel.maxZ) / 2,
  rx: (gravel.maxX - gravel.minX) / 2,
  rz: (gravel.maxZ - gravel.minZ) / 2,
};
export function courtRadius(angle: number) {
  const round = Math.pow(Math.cos(angle) ** 4 + Math.sin(angle) ** 4, -0.25);
  return (
    round *
    (0.96 +
      0.046 * Math.sin(5 * angle + 0.4) +
      0.032 * Math.cos(8 * angle) +
      0.018 * Math.sin(13 * angle))
  );
}
function onGravel(x: number, z: number, margin = 0) {
  const u = (x - court.x) / (court.rx + margin),
    v = (z - court.z) / (court.rz + margin);
  return Math.hypot(u, v) < courtRadius(Math.atan2(v, u));
}

/** Height of the walkable surface. Paving and gravel sit slightly proud of the grass. */
export function groundAt(x: number, z: number) {
  if (
    z < terrace.front &&
    Math.abs(x) < terrace.half &&
    (z >= terrace.back || (z >= lookout.end && Math.abs(x) < lookout.half))
  )
    return terrace.top;
  if (Math.abs(x) < path.half && z > path.start && z < path.end)
    return path.top;
  if (onGravel(x, z)) return 0.035;
  return 0;
}

/** Open lawn where grass and wild flowers may grow. */
export function isLawn(x: number, z: number) {
  if (!onSummit(x, z, 0.19) || nearWater(x, z, 0.21)) return false;
  if (z < terrace.front && Math.abs(x) < terrace.half + 0.05) return false;
  if (onGravel(x, z, 0.06)) return false;
  if (waterSlimes.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 0.14))
    return false;
  if (Math.abs(x) < path.half + 0.1 && z > path.start) return false;
  if (
    Math.abs(x - office.x) < office.width / 2 + 0.3 &&
    Math.abs(z - office.z) < office.depth / 2 + 0.5
  )
    return false;
  return !(
    Math.abs(x - storehouse.x) < 1.0 && Math.abs(z - storehouse.z) < 1.2
  );
}
