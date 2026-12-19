import * as THREE from 'three';
import { seeded, type Tone, type ToonBuilder } from './toon';

type Plane = { normal: THREE.Vector3; limit: number };

// Intersect the fracture planes in local coordinates. A corner belongs to
// three faces, which all use the same point so their edges meet exactly.
function intersect(planes: Plane[]) {
  const polygons = planes.map((): THREE.Vector3[] => []);
  const cross = new THREE.Vector3();
  for (let i = 0; i < planes.length; i++) {
    const a = planes[i]!;
    for (let j = 0; j < i; j++) {
      const b = planes[j]!;
      for (let k = 0; k < j; k++) {
        const c = planes[k]!;
        const determinant = a.normal.dot(
          cross.crossVectors(b.normal, c.normal),
        );
        if (Math.abs(determinant) < 1e-8) continue;
        const p = cross
          .clone()
          .multiplyScalar(a.limit)
          .addScaledVector(cross.crossVectors(c.normal, a.normal), b.limit)
          .addScaledVector(cross.crossVectors(a.normal, b.normal), c.limit)
          .divideScalar(determinant);
        if (planes.some(({ normal, limit }) => normal.dot(p) > limit + 1e-7))
          continue;
        polygons[i]!.push(p);
        polygons[j]!.push(p);
        polygons[k]!.push(p);
      }
    }
  }
  // Order the vertices on each plane about its centroid, facing out.
  polygons.forEach((vertices, i) => {
    if (vertices.length < 3) return;
    const centre = new THREE.Vector3();
    for (const p of vertices) centre.add(p);
    centre.divideScalar(vertices.length);
    const u = vertices[0]!.clone().sub(centre).normalize();
    const v = new THREE.Vector3()
      .crossVectors(planes[i]!.normal, u)
      .normalize();
    const angle = (p: THREE.Vector3) =>
      Math.atan2(v.dot(p) - v.dot(centre), u.dot(p) - u.dot(centre));
    vertices.sort((a, b) => angle(a) - angle(b));
  });
  return polygons;
}

// Keep the crown, base and main walls. On complex rocks, let the adjacent
// planes meet across the smallest corner cut instead of leaving a hole.
function simplifyCorners(planes: Plane[], firstCut: number) {
  const faces = intersect(planes);
  const count = faces.filter((face) => face.length >= 3).length;
  if (count < 16) return faces;

  const cuts = [];
  for (let i = firstCut; i < faces.length; i++) {
    const face = faces[i]!;
    if (face.length < 3) continue;
    let area = 0;
    for (let j = 2; j < face.length; j++)
      area += new THREE.Triangle(face[0]!, face[j - 1]!, face[j]!).getArea();
    cuts.push({ i, area });
  }
  for (const { i } of cuts.sort((a, b) => a.area - b.area)) {
    const reduced = intersect(planes.filter((_, index) => index !== i));
    // A hidden plane can become exposed when a neighbour is removed.
    if (reduced.filter((face) => face.length >= 3).length !== count - 1)
      continue;
    reduced.splice(i, 0, []); // Keep the remaining weathering seeds stable.
    return reduced;
  }
  return faces;
}

export interface Rock {
  crown: THREE.Vector3Tuple;
  foot: THREE.Vector3Tuple;
  width: number;
  depth: number;
  facing: number;
  // Rise across each half-axis at the crown, in world units.
  tilt: [number, number];
  grass: boolean;
  // Broad beds retain their upper plane even where there is no turf.
  bedded?: boolean;
}

// The crown sits at y=0 and the root at y=-1 before scaling. Each plane has
// its own dip, so long facets can die out against a neighbour partway down.
export function rockFaces(rock: Rock) {
  const {
    crown: [x, y, z],
    foot: [bx, by, bz],
    width,
    depth,
    facing,
    tilt,
    grass,
  } = rock;
  const random = seeded(
    1 + Math.abs(Math.round(x * 171311 + y * 37607 + z * 71339)),
  );
  const planes: Plane[] = [];
  function cut(u: number, v: number, w: number, limit: number) {
    planes.push({ normal: new THREE.Vector3(u, v, w), limit });
  }
  const broadTop = grass || rock.bedded;
  const h = y - by;
  cut(-tilt[0] / h, 1, -tilt[1] / h, 0);
  cut((random() - 0.5) * 0.26, -1, (random() - 0.5) * 0.3, 1);
  const count = 5 + Math.floor(random() * 4);
  const yaw = (random() - 0.5) * 1.04;
  const taper = 0.08 + random() * 0.36;
  for (let i = 0; i < count; i++) {
    const a = yaw + ((i + (random() - 0.5) * 0.48) * Math.PI * 2) / count;
    const top = rock.bedded
      ? 0.81 + random() * 0.18
      : (grass ? 0.77 : 0.56) + random() * 0.38;
    const bottom = rock.bedded
      ? 0.84 + taper * 0.42 + random() * 0.14
      : 0.78 + taper + random() * 0.32;
    cut(Math.sin(a), bottom - top, Math.cos(a), top);
  }
  // Break individual corners with oblique planes, leaving neighbouring
  // edges sharp. On bare spires some cuts go right through the crown.
  const breaks = 3 + Math.floor(random() * 5);
  for (let i = 0; i < breaks; i++) {
    const a = random() * Math.PI * 2;
    const dip = (rock.bedded ? 1.95 : 0.68) + random() * 2.4;
    const high = i % 3 !== 2;
    const offset = high
      ? (broadTop ? 0.49 : 0.09) + random() * 0.56
      : 0.39 + random() * 0.52;
    cut(
      Math.sin(a),
      high ? dip : -dip,
      Math.cos(a),
      high ? offset : dip + offset,
    );
  }
  // Shear off part of the exposed shoulder. Scale dip with the aspect
  // ratio so the break is visible on both narrow fins and wide ledges.
  for (const side of [-1, 1]) {
    const angle = side * (0.18 + random() * 1.09);
    const inset = (broadTop ? 0.37 : 0.06) + random() * 0.36;
    const dip =
      (rock.bedded ? 1.5 : 0) + (h / depth) * (0.29 + random() * 1.48);
    cut(Math.sin(angle), dip, Math.cos(angle), inset);
  }
  // A slanted underside sinks the exposed toe back into the next rock.
  const toe = (random() - 0.5) * 1.08;
  const slope = (rock.bedded ? 3.8 : 1.6) + random() * 1.56;
  cut(Math.sin(toe), -slope, Math.cos(toe), slope + 0.22);
  const polygons = simplifyCorners(planes, 2 + count);
  const c = Math.cos(facing),
    s = Math.sin(facing);
  const points = new Set(polygons.flat());
  for (const p of points) {
    const u = p.x * width,
      v = p.z * depth,
      t = -p.y;
    p.set(
      x + (bx - x) * t + c * u + s * v,
      y - h * t,
      z + (bz - z) * t - s * u + c * v,
    );
  }
  return polygons;
}

// Roll a small sphere over an inset rock. The centre planes stay exactly
// where they were, and short edges can disappear without folding over.
function roundedCore(polygons: THREE.Vector3[][], radius: number) {
  const planes = polygons.flatMap((face, index) => {
    if (face.length < 3) return [];
    const normal = THREE.Triangle.getNormal(
      face[0]!,
      face[1]!,
      face[2]!,
      new THREE.Vector3(),
    );
    return [
      { normal, limit: normal.dot(face[0]!) - radius, original: face, index },
    ];
  });
  const core = intersect(planes);
  const incident = new Map<THREE.Vector3, THREE.Vector3[]>();
  for (const [i, face] of core.entries()) {
    for (const p of face) {
      if (!incident.has(p)) incident.set(p, []);
      incident.get(p)!.push(planes[i]!.normal);
    }
  }
  const corners = new Map<THREE.Vector3, THREE.Vector3>();
  for (const [p, normals] of incident) {
    const radial = new THREE.Vector3();
    for (const n of normals) radial.add(n);
    corners.set(p, radial.normalize());
  }
  return { planes, core, incident, corners };
}

export function addRock(b: ToonBuilder, rock: Rock, tone: Tone) {
  const polygons = rockFaces(rock);
  const radius = Math.min(0.23, rock.width * 0.14, rock.depth * 0.14);
  const { planes, core, incident, corners } = roundedCore(polygons, radius);
  const positions: number[] = [],
    normals: number[] = [],
    mapping: number[] = [];
  const turf: number[] = [],
    turfNormals: number[] = [];
  const point = new THREE.Vector3();
  for (const [i, face] of core.entries()) {
    if (face.length < 3) continue;
    const { original, normal, index } = planes[i]!;
    const a = original[0]!;

    const tangent = new THREE.Vector3(normal.z, 0, -normal.x);
    if (tangent.lengthSq() < 1e-9) tangent.set(1, 0, 0);
    tangent.normalize();
    const down = new THREE.Vector3().crossVectors(tangent, normal);
    const us = original.map((p) => p.dot(tangent)),
      vs = original.map((p) => p.dot(down));
    const left = Math.min(...us),
      top = Math.min(...vs);
    const span = Math.max(...us) - left,
      height = Math.max(...vs) - top;
    const seed = THREE.MathUtils.euclideanModulo(
      Math.sin(a.x * 17.7 + a.y * 3.1 + a.z * 9.6 + index) * 1741,
      1,
    );
    function emit(p: THREE.Vector3, n: THREE.Vector3) {
      point.copy(p).addScaledVector(n, radius);
      if (index === 0 && rock.grass) {
        turf.push(...point);
        turfNormals.push(...n);
      } else {
        positions.push(...point);
        normals.push(...n);
        mapping.push(
          THREE.MathUtils.clamp((point.dot(tangent) - left) / span, 0, 1),
          THREE.MathUtils.clamp((point.dot(down) - top) / height, 0, 1),
          height,
          seed,
        );
      }
    }
    for (let j = 2; j < face.length; j++) {
      emit(face[0]!, normal);
      emit(face[j - 1]!, normal);
      emit(face[j]!, normal);
    }

    // Each side owns half of the curved strip, up to the bisector.
    // The three arcs at a corner meet along the same radial normal.
    for (const [j, p] of face.entries()) {
      const q = face[(j + 1) % face.length]!;
      const pn = incident.get(p)!,
        qn = incident.get(q)!;
      const other = pn.find((n) => n !== normal && qn.includes(n))!;
      const mid = normal.clone().add(other).normalize();
      emit(q, normal);
      emit(p, normal);
      emit(p, mid);
      emit(q, normal);
      emit(p, mid);
      emit(q, mid);
      emit(p, mid);
      emit(p, normal);
      emit(p, corners.get(p)!);
      emit(q, normal);
      emit(q, mid);
      emit(q, corners.get(q)!);
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  mesh.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  mesh.setAttribute('cliffFace', new THREE.Float32BufferAttribute(mapping, 4));
  b.part(mesh, tone, 0, 0, 0, { outline: false });
  if (turf.length) {
    const cap = new THREE.BufferGeometry();
    cap.setAttribute('position', new THREE.Float32BufferAttribute(turf, 3));
    cap.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(turfNormals, 3),
    );
    b.part(cap, 'cliffGrass', 0, 0, 0, { outline: false });
  }
  // Root planting on the remaining level part of the ledge.
  return core[0]!.map((p) =>
    p.clone().addScaledVector(planes[0]!.normal, radius),
  );
}
