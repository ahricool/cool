import * as THREE from 'three';
import { seeded, type ToonBuilder } from './toon';

export interface LedgeLife {
  grass: THREE.Vector3[];
  fireflies: THREE.Vector3[];
}

// A broken slab, smaller angular chunks and a loose tail of chips.
export function scatterRubble(
  b: ToonBuilder,
  random: () => number,
  size: number,
  sample: (distance: number) => THREE.Vector3,
) {
  const count = 7 + Math.floor(random() * 6);
  for (let i = 0; i < count; i++) {
    const r = size * (i ? (0.53 + random() * 0.5) / Math.sqrt(i + 1) : 1);
    const p = sample(i ? size * (0.94 + random() * 2.6) : 0);
    b.ball(
      r,
      i === 0 ? 'crag' : random() < 0.56 ? 'stoneDark' : 'stone',
      p.x,
      p.y + r * 0.09,
      p.z,
      [1.07 + random() * 0.44, 0.47 + random() * 0.42, 0.82],
      {
        outline: false,
        rotation: [random() * 0.33, random() * Math.PI, -random() * 0.35],
      },
      0,
    );
  }
}

// Sample the inset, planar crown. Interpolation keeps every root on the
// slope, even where the rock narrows to a point above a lower shelf.
export function dressLedge(
  b: ToonBuilder,
  life: LedgeLife,
  cap: THREE.Vector3[],
  facing: number,
  bare: boolean,
) {
  if (cap.length < 3) return;
  const center = new THREE.Vector3();
  for (const p of cap) center.add(p);
  center.divideScalar(cap.length);
  const random = seeded(
    1 + Math.abs(Math.round(center.x * 2317 + center.z * 823 + center.y * 417)),
  );
  const out = new THREE.Vector3(Math.sin(facing), 0, Math.cos(facing));
  const lip = cap.reduce((a, p) => (p.dot(out) > a.dot(out) ? p : a));
  const anchor = center.clone().lerp(lip, 0.58);
  const normal = THREE.Triangle.getNormal(
    cap[0]!,
    cap[1]!,
    cap[2]!,
    new THREE.Vector3(),
  );
  const rim: THREE.Vector3[] = [];
  let area = 0;
  const spread = 0.79 + random() * 0.2;
  for (const [i, p] of cap.entries()) {
    const q = cap[(i + 1) % cap.length]!;
    area += new THREE.Triangle(anchor, p, q).getArea();
    const steps = Math.ceil(p.distanceTo(q) / 0.67);
    for (let k = 0; k < steps; k++) {
      const edge = p.clone().lerp(q, k / steps);
      const reach = bare ? Math.min(1, spread + (random() - 0.5) * 0.19) : 1;
      rim.push(anchor.clone().lerp(edge, reach));
    }
  }
  if (area < 0.8) return;
  // Let stone show through at the edges of the formerly bare shelves.
  if (bare) {
    const turf = new THREE.BufferGeometry().setFromPoints([anchor, ...rim]);
    const triangles = rim.flatMap((_, i) => [
      0,
      i + 1,
      1 + ((i + 1) % rim.length),
    ]);
    turf.setIndex(triangles);
    b.part(turf, random() < 0.4 ? 'moss' : 'cliffGrass', 0, 0.009, 0, {
      outline: false,
    });
  }
  // Neighbouring rocks often cover the back of a shelf. Follow the
  // exposed lip, leaving a setback for the rounded edge.
  const front = rim.filter((p) => p.dot(out) >= center.dot(out));
  function sample() {
    const p = front[Math.floor(random() * front.length)]!;
    return anchor.clone().lerp(p, 0.52 + random() * 0.4);
  }
  const groups = Math.min(6, Math.ceil(area / 3));
  for (let i = 0; i < groups; i++) {
    const root = i === 0 ? anchor.clone().lerp(lip, 0.37) : sample();
    if (i === 0 || (area > 14 && i === 2)) {
      const size = 0.23 + random() * 0.16;
      for (let k = 0; k < 3; k++) {
        const p = root.clone().lerp(sample(), k * 0.23);
        b.ball(
          k ? size * (0.27 + random() * 0.43) : size,
          k ? 'stoneDark' : random() < 0.18 ? 'moss' : 'stone',
          p.x,
          p.y,
          p.z,
          [1.27, 0.68, 1],
          { outline: false, rotation: [0, random() * Math.PI, 0] },
          0,
        );
      }
    }
    for (let k = 0; k < 4; k++)
      life.grass.push(root.clone().lerp(sample(), 0.12 + random() * 0.38));
    if (random() < 0.37) {
      const fly = root.clone();
      fly.y += 0.49 + random() * 0.52;
      life.fireflies.push(fly);
    }
  }

  // Wind collects little drifts of ochre leaves between tufts.
  const drift = sample();
  for (let i = 0; i < groups * 2 + 2; i++) {
    const p = drift.clone().lerp(sample(), random());
    const leaf = new THREE.CircleGeometry(0.055 + random() * 0.048, 5);
    leaf
      .scale(1.6, 0.82, 1)
      .rotateZ(random() * Math.PI)
      .lookAt(normal);
    b.part(
      leaf,
      random() < 0.55 ? 'straw' : 'mapleGold',
      p.x,
      p.y + 0.018,
      p.z,
      { outline: false, still: true },
    );
  }

  // Place debris on the wide beds. Interpolate within the convex cap so
  // even the outlying fragments stay on the inclined rock surface.
  if (area > 6) {
    const start = sample().lerp(center, 0.14);
    const size = Math.min(0.56, Math.sqrt(area) * (0.07 + random() * 0.055));
    scatterRubble(b, random, size, (distance) => {
      const end = rim[Math.floor(random() * rim.length)]!;
      return start
        .clone()
        .lerp(end, Math.min(0.92, distance / start.distanceTo(end)));
    });
  }
}
