import * as THREE from 'three';
import { hokora } from './layout';
import { ToonBuilder, type SharedUniforms } from './toon';

// A seated white fox, facing the approach beside the little shrine.
export function createShrineFox(shared: SharedUniforms, ramp: THREE.Texture) {
  const b = new ToonBuilder();
  const frame = new THREE.Matrix4()
    .makeRotationY(hokora.yaw + 0.23)
    .scale(new THREE.Vector3().setScalar(0.75))
    .setPosition(hokora.x + 0.52, hokora.y, hokora.z + 0.92);
  const plain = { outline: false };
  const root = new THREE.Group();
  root.name = 'shrine-fox';
  root.applyMatrix4(frame);
  const chest = new ToonBuilder();
  const head = new ToonBuilder();
  const eyes = new ToonBuilder();
  b.ball(0.143, 'white', 0, 0.146, -0.058, [1, 1.02, 1.18], plain);
  chest.ball(0.122, 'cloud', 0, 0.232, 0.036, [0.94, 1.43, 0.92], plain);
  for (const s of [-1, 1]) {
    b.ball(0.085, 'white', s * 0.092, 0.089, -0.014, [0.87, 1.03, 1.25], plain);
    chest.beam(
      [s * 0.062, 0.24, 0.082],
      [s * 0.052, 0.028, 0.118],
      0.043,
      'cloud',
      0.031,
      plain,
    );
    b.ball(0.039, 'white', s * 0.052, 0.03, 0.141, [1, 0.78, 1.5], plain);
  }
  // Collar and a small brass bell.
  chest.ball(0.124, 'redDark', 0, 0.305, 0.055, [1, 0.33, 0.95], plain);
  chest.ball(0.03, 'gold', 0, 0.274, 0.177, [1, 1.04, 1], plain);
  chest.ball(0.008, 'woodDark', 0, 0.269, 0.205, [1, 0.65, 0.5], plain);

  head.ball(0.167, 'cloud', 0, 0.439, 0.06, [1.08, 0.91, 0.95], plain, 2);
  head.beam(
    [0, 0.421, 0.142],
    [0, 0.39, 0.271],
    0.094,
    'white',
    0.025,
    plain,
    10,
  );
  head.ball(0.024, 'catBlack', 0, 0.397, 0.27, [1, 0.7, 0.7], plain);
  for (const s of [-1, 1]) {
    // Broad ears with inset pink faces and spiky cheek fur.
    const tilt = -s * 0.31;
    head.part(
      new THREE.ConeGeometry(0.098, 0.23, 9),
      'cloud',
      s * 0.126,
      0.594,
      0.046,
      { ...plain, rotation: [-0.12, 0, tilt], scale: [1, 1, 0.68] },
    );
    head.part(
      new THREE.ConeGeometry(0.059, 0.149, 8),
      'catPink',
      s * 0.124,
      0.598,
      0.076,
      { ...plain, rotation: [-0.25, 0, tilt], scale: [1, 1, 0.55] },
    );
    head.beam(
      [s * 0.081, 0.431, 0.089],
      [s * 0.21, 0.415, 0.061],
      0.09,
      'cloud',
      0.003,
      plain,
    );
    head.beam(
      [s * 0.09, 0.4, 0.091],
      [s * 0.182, 0.357, 0.074],
      0.068,
      'white',
      0.002,
      plain,
    );
    eyes.ball(0.022, 'catBlack', s * 0.082, 0.445, 0.202, [0.84, 1.28, 0.69], {
      ...plain,
      rotation: [0, s * 0.38, -s * 0.24],
    });
    eyes.ball(0.006, 'cloud', s * 0.082, 0.455, 0.216, [1, 1, 1], plain, 0);
    head.beam(
      [s * 0.105, 0.405, 0.185],
      [s * 0.146, 0.424, 0.147],
      0.011,
      'red',
      0.002,
      plain,
    );
  }

  // Vary the radius along the curl so the brush ends in a lifted point.
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.106, -0.145),
    new THREE.Vector3(0.188, 0.096, -0.152),
    new THREE.Vector3(0.26, 0.104, 0.07),
    new THREE.Vector3(0.192, 0.09, 0.234),
    new THREE.Vector3(0.057, 0.145, 0.278),
  ]);
  const tail = new THREE.TubeGeometry(curve, 20, 0.1, 9, false);
  const vertices = tail.getAttribute('position');
  const point = new THREE.Vector3();
  for (let i = 0; i <= tail.parameters.tubularSegments; i++) {
    const t = i / tail.parameters.tubularSegments;
    const centre = curve.getPointAt(t);
    const width =
      (0.46 + 0.64 * Math.sin(Math.PI * t)) *
      (1 - THREE.MathUtils.smoothstep(t, 0.74, 1));
    for (let j = 0; j <= tail.parameters.radialSegments; j++) {
      const k = i * (tail.parameters.radialSegments + 1) + j;
      point.fromBufferAttribute(vertices, k).lerp(centre, 1 - width);
      vertices.setXYZ(k, point.x, point.y, point.z);
    }
  }
  tail.computeVertexNormals();
  b.part(tail, 'white', 0, 0, 0, plain);

  const body = chest.build(shared, ramp);
  const face = head.build(shared, ramp);
  const lids = eyes.build(shared, ramp);
  face.add(lids);
  root.add(b.build(shared, ramp), body, face);
  // The fox settles onto its forepaws and naps with its nose by its brush.
  function update(time: number) {
    const t = (time + 4) % 65;
    const nap =
      THREE.MathUtils.smoothstep(t, 17, 20) *
      (1 - THREE.MathUtils.smoothstep(t, 38, 41));
    const breath = 0.005 * Math.sin(time * 2);
    body.scale.y = 1 - 0.61 * nap + breath;
    body.position.z = 0.021 * nap;
    face.rotation.x = 0.24 * nap;
    face.rotation.y = 0.42 * nap + 0.08 * Math.sin(time * 0.8) * (1 - nap);
    face.position.set(0.035 * nap, breath - 0.239 * nap, 0.018 * nap);
    lids.scale.y = 1 - 0.89 * nap;
    lids.position.y = 0.445 * (1 - lids.scale.y);
  }
  update(0);
  return { root, update };
}
