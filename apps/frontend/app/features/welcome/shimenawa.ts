import * as THREE from 'three';
import { hokora } from './layout';
import type { ToonBuilder } from './toon';

export const ropeAnchors = [
  new THREE.Vector3(9.43, 0, 1.18),
  new THREE.Vector3(20.19, hokora.y, -4.56),
] as const;

export function buildShimenawa(b: ToonBuilder) {
  const [left, right] = ropeAnchors;
  const yaw = Math.atan2(left.z - right.z, right.x - left.x);
  const plain = { outline: false };
  // Scale both end fittings and the braid, keeping the span unchanged.
  const scale = 0.375;
  const tie = 1.25 * scale;
  for (const anchor of ropeAnchors) {
    const frame = new THREE.Matrix4()
      .makeScale(scale, scale, scale)
      .setPosition(anchor);
    b.withTransform(frame, () => {
      b.cylinder(0.13, 0.16, 1.68, 'woodDark', 0, 0.79, 0, 8, plain);
      b.cylinder(0.147, 0.147, 0.13, 'roofEdge', 0, 1.61, 0, 8, plain);
      b.cylinder(0.149, 0.149, 0.034, 'gold', 0, 1.54, 0, 8, plain);
      for (let i = -1; i <= 1; i++)
        b.cylinder(
          0.18,
          0.18,
          0.09,
          'straw',
          0,
          1.25 + i * 0.092,
          0,
          10,
          plain,
        );
    });
  }
  // Three twisted strands follow a sagging centreline between the posts.
  function centre(t: number) {
    const p = left.clone().lerp(right, t);
    p.y += tie - 2.3 * 4 * t * (1 - t);
    return p;
  }
  for (let strand = 0; strand < 3; strand++) {
    const points = Array.from({ length: 161 }, (_, i) => {
      const t = i / 160;
      const phase = 2 * Math.PI * (t * 13 + strand / 3);
      const p = centre(t);
      p.y += 0.065 * scale * Math.sin(phase);
      p.x += 0.065 * scale * Math.cos(phase) * Math.sin(yaw);
      p.z += 0.065 * scale * Math.cos(phase) * Math.cos(yaw);
      return p;
    });
    b.part(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points),
        160,
        0.072 * scale,
        6,
      ),
      strand === 1 ? 'woodLight' : 'straw',
      0,
      0,
      0,
      plain,
    );
  }
  for (let i = 1; i <= 11; i++) {
    const p = centre(i / 12);
    const dangle: THREE.Vector4Tuple = [p.x, p.y, p.z, i * 1.3];
    if (i % 2 === 0) {
      b.cylinder(0.0396, 0.0813, 0.3575, 'straw', p.x, p.y - 0.21, p.z, 8, {
        ...plain,
        dangle,
      });
      b.cylinder(
        0.0553,
        0.0553,
        0.0585,
        'woodLight',
        p.x,
        p.y - 0.143,
        p.z,
        8,
        {
          ...plain,
          dangle,
        },
      );
      continue;
    }
    for (let j = 0; j < 5; j++) {
      const sign = j % 2 === 0 ? 1 : -1;
      const along = sign * 0.041;
      b.box(
        0.1137,
        0.1456,
        0.0143,
        'cloud',
        p.x + along * Math.cos(yaw),
        p.y - 0.096 - j * 0.11,
        p.z - along * Math.sin(yaw),
        { ...plain, dangle, rotation: [0, yaw, -sign * 0.1105] },
      );
    }
  }
}
