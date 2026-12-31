import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  addRock,
  rockFaces,
  type Rock,
} from '../../apps/frontend/app/features/welcome/rock';
import {
  createDaylight,
  daylightAt,
} from '../../apps/frontend/app/features/welcome/daylight';
import {
  groundAt,
  hokora,
  cherrySwing,
  sakuraTrees,
  waterSlimes,
  isLawn,
  obstacles,
  valley,
  lookout,
  roamSpots,
  stairs,
  terrace,
} from '../../apps/frontend/app/features/welcome/layout';
import {
  canStand,
  routeBetween,
  surfaceAt,
} from '../../apps/frontend/app/features/welcome/walk';
import {
  bankPoint,
  brook,
  onSummit,
  nearWater,
  spring,
  summitRocks,
  summitTrees,
} from '../../apps/frontend/app/features/welcome/summit';
import {
  dressLedge,
  type LedgeLife,
} from '../../apps/frontend/app/features/welcome/ledge';
import { createGardenLife } from '../../apps/frontend/app/features/welcome/life';
import { createLandscape } from '../../apps/frontend/app/features/welcome/landscape';
import { createGroundPicker } from '../../apps/frontend/app/features/welcome/picking';
import { createPondReflections } from '../../apps/frontend/app/features/welcome/pond';
import { createMenuLighting } from '../../apps/frontend/app/features/welcome/menu';
import { createCherrySwing } from '../../apps/frontend/app/features/welcome/cherry';
import { createSky } from '../../apps/frontend/app/features/welcome/sky';
import { poolBamboo } from '../../apps/frontend/app/features/welcome/mountain';
import { createClouds } from '../../apps/frontend/app/features/welcome/clouds';
import { createWaterSlimes } from '../../apps/frontend/app/features/welcome/slimes';
import { createSnow } from '../../apps/frontend/app/features/welcome/snow';
import {
  ToonBuilder,
  createRamp,
  createSharedUniforms,
} from '../../apps/frontend/app/features/welcome/toon';
import {
  fitWelcomeCamera,
  welcomeViews,
} from '../../apps/frontend/app/features/welcome/camera';
import { createSparkle } from '../../apps/frontend/app/features/welcome/sparkle';
import type { ModelPose } from '../../apps/frontend/app/features/welcome/sparkle-model';
import {
  cascades,
  middlePool,
  plungePool,
  poolRadius,
  streamGeometry,
} from '../../apps/frontend/app/features/welcome/stream';
import {
  createWelcomeCamera,
  createWelcomeGarden,
  panWelcomeCamera,
  welcomeFocus,
  welcomeCameraLimits,
  welcomePixelRatio,
} from '../../apps/frontend/app/features/welcome/world';

function release(world: THREE.Group) {
  const textures = new Set<THREE.Texture>();
  for (const object of world.children) {
    const mesh = object as THREE.Mesh;
    mesh.geometry.dispose();
    const material = mesh.material as THREE.Material;
    if (material instanceof THREE.MeshToonMaterial && material.gradientMap)
      textures.add(material.gradientMap);
    material.dispose();
  }
  textures.forEach((texture) => texture.dispose());
}

const fills = (world: THREE.Group) =>
  world.children.filter(
    (object): object is THREE.Mesh =>
      object instanceof THREE.Mesh &&
      object.material instanceof THREE.MeshToonMaterial,
  );

test('batched fans share source vertices without accumulating transforms or indices', () => {
  const builder = new ToonBuilder();
  const triangle = new THREE.BufferGeometry();
  const data = new THREE.InterleavedBuffer(
    new Float32Array([0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1]),
    6,
  );
  triangle.setAttribute(
    'position',
    new THREE.InterleavedBufferAttribute(data, 3, 0),
  );
  triangle.setAttribute(
    'normal',
    new THREE.InterleavedBufferAttribute(data, 3, 3),
  );
  triangle.setIndex([0, 1, 2]);
  for (const x of [2, 5])
    builder.part(triangle, 'blossom', x, 0, 0, {
      outline: false,
      scale: [2, 1, 1],
    });
  const [batch] = builder.batches();
  assert.deepEqual(
    batch!.position,
    new Float32Array([2, 0, 0, 4, 0, 0, 2, 1, 0, 5, 0, 0, 7, 0, 0, 5, 1, 0]),
  );
  assert.deepEqual(batch!.index, new Uint16Array([0, 1, 2, 3, 4, 5]));
  assert.equal(triangle.getAttribute('position').getX(1), 1);
  assert.deepEqual(builder.batches(), []);
});

test('ground picking preserves the nearest front face across indexed and plain batches', () => {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8, 17, 17));
  const roof = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2).translate(0, 0, 2).toNonIndexed(),
  );
  const meshes = [floor, roof];
  const pick = createGroundPicker(meshes);
  const raycaster = new THREE.Raycaster();
  for (const [x, y, z] of [
    [0.1, 0.2, 5], // occluded by roof
    [1.6, 3.7, 5],
    [-3.9, -3.9, 5], // last partial block
    [5, 5, 5], // off the ground
    [0, 0, -5], // back faces
  ] as const) {
    raycaster.set(
      new THREE.Vector3(x, y, z),
      new THREE.Vector3(0, 0, -Math.sign(z)),
    );
    const expected = raycaster.intersectObjects(meshes, false)[0]?.point;
    assert.deepEqual(pick(raycaster.ray), expected);
  }
});

test('welcome garden has finite geometry in toon and ink batches', () => {
  const world = createWelcomeGarden();
  try {
    assert.ok(world.children.length > 0);

    for (const object of world.children) {
      assert.ok(object instanceof THREE.Mesh);
      const position = object.geometry.getAttribute('position');
      const indices = object.geometry.index;
      assert.equal((indices?.count ?? position.count) % 3, 0);
      if (indices) {
        for (const index of indices.array) assert.ok(index < position.count);
      }
      for (let i = 0; i < position.count; i++)
        assert.ok(
          [position.getX(i), position.getY(i), position.getZ(i)].every(
            Number.isFinite,
          ),
        );
      // Every ink hull carries smoothed normals to extrude along.
      if (object.material instanceof THREE.ShaderMaterial)
        assert.ok(object.geometry.getAttribute('smoothNormal'));
    }
    for (const mesh of fills(world)) {
      const position = mesh.geometry.getAttribute('position');
      const normal = mesh.geometry.getAttribute('normal');
      assert.equal(position.count, normal.count);
      for (let i = 0; i < position.count; i++) {
        const length = Math.hypot(
          normal.getX(i),
          normal.getY(i),
          normal.getZ(i),
        );
        assert.ok(Math.abs(length - 1) < 0.001);
      }
    }
    const bounds = new THREE.Box3().setFromObject(world);
    // The old cherry is the only tall flowering tree behind the west court.
    const crown = new THREE.Box3();
    const cap = new THREE.Box3();
    const point = new THREE.Vector3();
    for (const mesh of fills(world)) {
      if (mesh.name !== 'blossom') continue;
      const positions = mesh.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i);
        if (point.y <= 3.5 || point.x >= 0) continue;
        crown.expandByPoint(point);
        if (point.y > 8.5) cap.expandByPoint(point);
      }
    }
    const base = crown.getSize(new THREE.Vector3());
    const top = cap.getSize(new THREE.Vector3());
    for (const size of [base, top])
      assert.ok(
        Math.abs(size.z / size.x - 1) < 0.12,
        'round crown in plan view',
      );
    assert.ok(
      top.x < base.x * 0.7 && top.z < base.z * 0.7,
      'crown tapers toward the top',
    );
    assert.ok(
      crown.max.y > 9.6 && crown.max.y < 9.8,
      'rounded top of the old cherry',
    );
    assert.ok(crown.max.x > -1.8, 'east fork extends over the roof');
    assert.ok(
      Math.abs(crown.getCenter(point).x - sakuraTrees[0]!.x) < 0.6,
      'balanced crown',
    );
    assert.ok(bounds.min.z <= lookout.end, 'deck projects beyond rear wall');
  } finally {
    release(world);
  }
});

test('the small swing hangs to the right of the old cherry and clears the terrace', () => {
  const swing = createCherrySwing(createSharedUniforms(), createRamp());
  const anchor = swing.root.position.clone();
  const { x, z, seat, amplitude } = cherrySwing;
  try {
    assert.ok(x > sakuraTrees[0]!.x && onSummit(x, z));
    assert.ok(!canStand(x, z));
    const rest = new THREE.Box3().setFromObject(swing.root);
    assert.ok(rest.max.x - rest.min.x <= 1.01);
    const quarterPeriod = (Math.PI / 2) * Math.sqrt((anchor.y - seat) / 9.81);
    for (const direction of [1, -1]) {
      swing.update(quarterPeriod * (direction === 1 ? 1 : 3));
      assert.deepEqual(swing.root.position, anchor);
      assert.ok(Math.abs(swing.root.rotation.x - direction * amplitude) < 1e-6);
      const bounds = new THREE.Box3().setFromObject(swing.root);
      assert.ok(bounds.min.y > groundAt(x, z) && bounds.max.x < -terrace.half);
      assert.ok(!canStand(x, bounds.min.z) && !canStand(x, bounds.max.z));
    }
    swing.update(0);
    assert.equal(swing.root.rotation.x, 0);
  } finally {
    release(swing.root);
  }
});

test('procedural foliage and garden details are reproducible between visits', () => {
  const first = createWelcomeGarden();
  const second = createWelcomeGarden();
  try {
    assert.equal(first.children.length, second.children.length);
    first.children.forEach((object, index) => {
      const a = object as THREE.Mesh;
      const b = second.children[index] as THREE.Mesh;
      assert.equal(a.name, b.name);
      assert.deepEqual(
        a.geometry.getAttribute('position').array,
        b.geometry.getAttribute('position').array,
      );
    });
  } finally {
    release(first);
    release(second);
  }
});

test('initial desktop and portrait views keep the entire hilltop shrine clear of viewport edges', () => {
  const world = createWelcomeGarden();
  try {
    for (const [width, height] of [
      [1440, 900],
      [1000, 800],
      [800, 800],
      [390, 844],
      [320, 844],
      [844, 390],
    ]) {
      const camera = createWelcomeCamera(width! / height!);
      const point = new THREE.Vector3();
      for (const mesh of fills(world)) {
        const projected = new THREE.Box3();
        const positions = mesh.geometry.getAttribute('position');
        for (let i = 0; i < positions.count; i++)
          projected.expandByPoint(
            point.fromBufferAttribute(positions, i).project(camera),
          );
        // The taller cherry blossoms keep 4% headroom in landscape views.
        const topLimit =
          mesh.name === 'blossom' && width! > height! ? 0.92 : 0.88;
        assert.ok(
          projected.min.x > -0.92 && projected.max.x < 0.92,
          `${width}×${height}: horizontal framing`,
        );
        assert.ok(
          projected.min.y > -0.88 && projected.max.y < topLimit,
          `${width}×${height}: vertical framing for ${mesh.name}`,
        );
        assert.ok(projected.min.z > -1 && projected.max.z < 1);
      }
    }
  } finally {
    release(world);
  }
});

test('the entrance starts at the zoom limit on the original courtyard sight line', () => {
  const camera = createWelcomeCamera(16 / 9);
  const original = new THREE.Vector3(10.8, 9.4, 31.4).sub(welcomeFocus);
  const offset = camera.position.clone().sub(welcomeFocus);
  assert.ok(offset.angleTo(original) < 1e-6);
  assert.ok(Math.abs(offset.length() - welcomeCameraLimits.maxDistance) < 1e-6);
  assert.deepEqual(welcomeFocus.toArray(), [0, 0.88, 1.5]);
  assert.ok(Math.abs(camera.fov - 38) < 1e-6);
  assert.ok(
    camera
      .getWorldDirection(new THREE.Vector3())
      .angleTo(welcomeFocus.clone().sub(camera.position)) < 1e-6,
  );
});

test('the panorama frames the shrine and plunge pool at the zoom limit', () => {
  const [eye, target, framing] = welcomeViews['0']!;
  assert.equal(welcomeCameraLimits.maxDistance, (43 * 2) / 3);
  const focus = new THREE.Vector3(...target);
  for (const aspect of [16 / 9, 9 / 16]) {
    const camera = createWelcomeCamera(aspect);
    fitWelcomeCamera(camera, aspect, framing);
    camera.position
      .set(...eye)
      .sub(focus)
      .clampLength(
        welcomeCameraLimits.minDistance,
        welcomeCameraLimits.maxDistance,
      )
      .add(focus);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    for (const point of [
      new THREE.Vector3(0, 6, -4),
      ...Array.from({ length: 72 }, (_, i) => {
        const angle = (i * Math.PI) / 36;
        const radius = poolRadius(plungePool, angle);
        return new THREE.Vector3(
          plungePool.x + Math.cos(angle) * radius,
          plungePool.y,
          plungePool.z + Math.sin(angle) * radius,
        );
      }),
    ]) {
      point.project(camera);
      assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1);
    }
  }
});

test('the rear, falls and overhead presets keep the old cherry in frame', () => {
  const tree = sakuraTrees[0]!;
  for (const key of ['3', '4', '5']) {
    const [eye, target, framing] = welcomeViews[key]!;
    const focus = new THREE.Vector3(...target);
    for (const aspect of [16 / 9, 9 / 16]) {
      const camera = createWelcomeCamera(aspect);
      fitWelcomeCamera(camera, aspect, framing);
      camera.position
        .set(...eye)
        .sub(focus)
        .setLength(welcomeCameraLimits.maxDistance)
        .add(focus);
      camera.lookAt(focus);
      camera.updateMatrixWorld();
      for (const [x, y, z] of [
        [0, 9.7, 0],
        [-5.5, 4, 0],
        [0, 4, -5.5],
      ] as const) {
        const p = new THREE.Vector3(tree.x + x, y, tree.z + z).project(camera);
        assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1, 'preset ' + key);
      }
    }
  }
});

test('stair endpoints stay within one tread of the adjoining surfaces', () => {
  for (const z of [terrace.front, stairs.front]) {
    const y = surfaceAt(0, z);
    for (const delta of [-1e-5, 1e-5])
      assert.ok(Math.abs(surfaceAt(0, z + delta) - y) <= 0.16);
  }
});

test('Sparkle roams open court ground and can always reach a nearby spot', () => {
  for (const [x, z] of roamSpots) {
    assert.ok(z > terrace.front + 1.2 && Math.abs(x) < 5.3, `${x}, ${z}`);
    assert.ok(groundAt(x, z) < 0.1);
    assert.ok(!isLawn(x, z) || groundAt(x, z) === 0);
    for (const obstacle of obstacles)
      assert.ok(
        Math.hypot(x - obstacle.x, z - obstacle.z) > obstacle.r,
        `spot ${x}, ${z} inside obstacle`,
      );
    assert.ok(
      roamSpots.some(([ox, oz]) => {
        const distance = Math.hypot(ox - x, oz - z);
        return distance > 0.8 && distance < 2.8;
      }),
      `spot ${x}, ${z} has no nearby target`,
    );
  }
  // Raised terrace and paving are reported so feet and litter stay on the surface.
  assert.equal(groundAt(0, -3), terrace.top);
  assert.ok(groundAt(0, 3) > groundAt(-2.5, 3));
});

test('solar cycle is continuous across midnight and lights the night without daylight', () => {
  const midnight = daylightAt(0),
    next = daylightAt(24),
    noon = daylightAt(12);
  assert.deepEqual(midnight, next);
  assert.deepEqual(daylightAt(-1), daylightAt(23));
  assert.deepEqual(daylightAt(Number.NaN), daylightAt(10.5));
  assert.equal(midnight.sunIntensity, 0);
  assert.ok(midnight.moonIntensity > 0 && midnight.lampIntensity > 0);
  assert.ok(midnight.stars > 0.9 && noon.stars === 0);
  assert.ok(
    noon.sunIntensity > 1.2 &&
      noon.ambientIntensity > midnight.ambientIntensity,
  );
  assert.equal(noon.lampIntensity, 0);
  // Dusk is warm at the horizon rather than a grey blend of day and night.
  const dusk = daylightAt(17.6);
  assert.ok(dusk.haze > 0.5 && dusk.skyHorizon.r > dusk.skyHorizon.b);
  assert.ok(
    daylightAt(8).sunPosition.x < 0 && daylightAt(16).sunPosition.x > 0,
  );
  for (let hour = 0; hour < 24; hour += 0.1) {
    const state = daylightAt(hour),
      following = daylightAt(hour + 0.1);
    assert.ok(Math.abs(state.sunIntensity - following.sunIntensity) < 0.2);
    assert.ok(state.sunPosition.toArray().every(Number.isFinite));
  }
});

test('daylight separates morning, afternoon, dusk and clear starry nights', () => {
  assert.ok(daylightAt(7).morning > 0.9);
  assert.ok(daylightAt(14).afternoon > 0.9);
  assert.equal(daylightAt(14, 1).afternoon, 0);
  assert.equal(daylightAt(17).morning, 0);
  const sky = createSky(createSharedUniforms(), false);
  const dome = sky.root.children[0] as THREE.Mesh<
    THREE.BufferGeometry,
    THREE.ShaderMaterial
  >;
  const night = dome.material.uniforms.night!;
  try {
    sky.setDaylight(daylightAt(17));
    assert.ok(dome.material.uniforms.evening!.value > 0);
    sky.setDaylight(daylightAt(23));
    assert.equal(night.value, 1);
    assert.equal(dome.material.uniforms.evening!.value, 0);
    sky.setDaylight(daylightAt(0, 1));
    assert.equal(night.value, 0);
    sky.setDaylight(daylightAt(1));
    assert.equal(night.value, 1);
    sky.setDaylight(daylightAt(11));
    assert.equal(night.value, 0);
  } finally {
    sky.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
});

test('the shrine fox stays nearby, the seated statue glows at night and a gust carries extra petals', () => {
  const ramp = createRamp();
  const life = createGardenLife(createSharedUniforms(), ramp, false, {
    grass: [],
    fireflies: [],
  });
  const fox = life.root.getObjectByName('shrine-fox')!;
  const statue = life.root.getObjectByName('fox-statue');
  assert.ok(statue instanceof THREE.Group);
  const stone = fills(statue)[0]!;
  assert.ok(stone.material instanceof THREE.MeshToonMaterial);
  const petals = life.root.getObjectByName(
    'falling-petals',
  ) as THREE.InstancedMesh;
  try {
    life.update(0);
    const daylight = stone.material.emissiveIntensity;
    assert.ok(daylight > 0);
    statue.updateWorldMatrix(true, true);
    const pose = statue.matrixWorld.clone();
    const bounds = new THREE.Box3().setFromObject(statue, true);
    assert.ok(
      Math.abs(bounds.min.y - (hokora.y + 0.4225 * hokora.scale)) < 1e-5,
    );
    const calm = petals.count;
    life.update(11);
    assert.ok(petals.count > calm);
    for (const t of [22, 30, 40, 57, 65, 80, 89]) {
      life.update(t, 0);
      assert.ok(fox.visible && fox.scale.x === 0.75);
      assert.equal(fox.position.y, hokora.y);
      statue.updateWorldMatrix(true, false);
      assert.ok(statue.matrixWorld.equals(pose));
      assert.ok(stone.material.emissiveIntensity > daylight);
    }
    life.update(30);
    assert.equal(stone.material.emissiveIntensity, daylight);
    assert.equal(petals.count, calm);
  } finally {
    life.root.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    ramp.dispose();
  }
});

test('ema, shared cords and white cloth follow daylight without accumulating tint', () => {
  const scene = new THREE.Scene();
  const chain = new THREE.Group();
  const blossom = new THREE.MeshToonMaterial({ color: 0xffbfd5 });
  const petals = new THREE.MeshToonMaterial({ emissive: 0xffdde9 });
  const wood = new THREE.MeshBasicMaterial();
  const cord = new THREE.MeshBasicMaterial({ color: 0xbf2a4f });
  const cloth = new THREE.MeshMatcapMaterial();
  const icon = new THREE.MeshToonMaterial({ emissive: 0xffbbcc });
  const geometry = new THREE.PlaneGeometry();
  scene.add(
    chain,
    new THREE.Mesh(geometry, blossom),
    new THREE.InstancedMesh(geometry, petals, 8),
  );
  chain.add(
    new THREE.Mesh(geometry, [wood, cord]),
    new THREE.Mesh(geometry, [cloth, cord, icon]),
  );
  const setDaylight = createMenuLighting(chain);
  const colors = [wood.color, cord.color, cloth.color, icon.emissive];
  const original = colors.map((c) => c.clone());
  setDaylight(daylightAt(0));
  assert.equal(blossom.color.getHex(), 0xffbfd5);
  assert.equal(petals.emissive.getHex(), 0xffdde9);
  assert.ok(cloth.color.r < cloth.color.b && cloth.color.b < 0.6);
  assert.ok(colors.every((color, i) => color.r < original[i]!.r));
  const night = colors.map((c) => c.clone());
  setDaylight(daylightAt(24));
  assert.deepEqual(colors, night);
  setDaylight(daylightAt(17.5));
  assert.ok(cloth.color.r > cloth.color.b);
  setDaylight(daylightAt(12, 1));
  assert.ok(wood.color.r > night[0]!.r && wood.color.r < 1);
  setDaylight(daylightAt(12));
  assert.deepEqual(colors, original);
  geometry.dispose();
  for (const material of [wood, cord, cloth, icon, blossom, petals])
    material.dispose();
});

test('only three courtyard and two pool fireflies draw by day, with rain shelter at any hour', () => {
  for (const mobile of [true, false]) {
    const ramp = createRamp();
    const life = createGardenLife(createSharedUniforms(), ramp, mobile, {
      grass: [],
      fireflies: [new THREE.Vector3(2, -8, 3)],
    });
    try {
      const swarm = life.root.getObjectByName('fireflies');
      assert.ok(swarm instanceof THREE.Points);
      const geometry = swarm.geometry as THREE.BufferGeometry;
      const positions = geometry.getAttribute('position');
      const day = geometry.getAttribute('activeByDay');
      for (const hour of [12, 0, 12]) {
        life.setGlow(daylightAt(hour), 1);
        assert.ok(swarm.visible);
        assert.equal(
          geometry.drawRange.count,
          hour === 12 ? 5 : positions.count,
        );
        life.setGlow(daylightAt(hour, 1), 1);
        assert.ok(!swarm.visible);
      }
      assert.equal(positions.count, (mobile ? 6 : 10) + 2 + 1);
      let pond = 0;
      for (let i = 0; i < positions.count; i++) {
        assert.equal(day.getX(i), Number(i < 5));
        if (i >= 5 || positions.getY(i) >= 0) continue;
        assert.ok(Math.abs(positions.getY(i) - plungePool.y - 0.7) < 0.001);
        pond++;
      }
      assert.equal(pond, 2);
    } finally {
      life.root.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      ramp.dispose();
    }
  }
});

test('the full moon is independent of the real clock and fades with cloud cover', (t) => {
  const sky = createSky(createSharedUniforms(), true);
  const dome = sky.root.children[0] as THREE.Mesh<
    THREE.BufferGeometry,
    THREE.ShaderMaterial
  >;
  const { uniforms } = dome.material;
  const filter = new THREE.ShaderMaterial();
  const camera = new THREE.PerspectiveCamera();
  try {
    sky.configureBloom(filter, camera);
    // Keep live references as the camera orbits, resizes and the sky changes.
    assert.equal(filter.uniforms.cameraWorld!.value, camera.matrixWorld);
    assert.equal(
      filter.uniforms.fromClip!.value,
      camera.projectionMatrixInverse,
    );
    assert.equal(filter.uniforms.moon, uniforms.moon);
    assert.equal(filter.uniforms.moonShown, uniforms.moonShown);

    // At a fixed scene hour even a different real date must give the same sky.
    let now = 0;
    t.mock.method(Date, 'now', () => now);
    sky.setDaylight(daylightAt(0));
    sky.update(0, 0, 1);
    const midnight = THREE.UniformsUtils.clone(uniforms);
    now = (15 * 24 + 4) * 3_600_000;
    sky.setDaylight(daylightAt(0));
    sky.update(0, 0, 1);
    assert.deepEqual(uniforms, midnight);

    const bearing = (v: THREE.Vector3) => Math.atan2(v.x, v.z);
    for (const hour of [19, 22, 0, 2, 5, 24]) {
      for (const cloud of [0, 0.5, 1]) {
        const state = daylightAt(hour, cloud);
        sky.setDaylight(state);
        sky.update(0, hour, state.clearSky);
        assert.equal(uniforms.moonShown!.value, 1 - cloud);
        assert.ok(
          Math.abs(
            bearing(state.moonPosition) - bearing(uniforms.moon!.value),
          ) < 1e-10,
        );
      }
    }
    sky.setDaylight(daylightAt(12));
    sky.update(0, 12, 1);
    assert.equal(uniforms.moonShown!.value, 0);
    const peak = (direction: THREE.Vector3) => Math.asin(direction.y);
    assert.ok(Math.abs(peak(midnight.moon!.value) - 0.27) < 0.001);
    assert.ok(Math.abs(peak(uniforms.sun!.value) - 0.3) < 0.001);
  } finally {
    filter.dispose();
    sky.root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        child.material.dispose();
      }
    });
  }
});

test('sun and moon move between lighting ticks and stop at a held hour', () => {
  const sky = createSky(createSharedUniforms(), true);
  const dome = sky.root.children.find((child) => child instanceof THREE.Mesh);
  assert.ok(
    dome instanceof THREE.Mesh && dome.material instanceof THREE.ShaderMaterial,
  );
  const { uniforms } = dome.material;
  try {
    for (const [body, hour] of [
      ['sun', 12],
      ['moon', 24],
    ] as const) {
      sky.setDaylight(daylightAt(hour));
      const direction = uniforms[body]!.value as THREE.Vector3;
      const step = 24 / 600 / 30;
      sky.update(0, hour - step, 1);
      const before = direction.clone();
      sky.update(1 / 30, hour, 1);
      const middle = direction.clone();
      sky.update(2 / 30, (hour + step) % 24, 1);
      assert.ok(before.x < middle.x && middle.x < direction.x);
      assert.ok(
        Math.abs(before.distanceTo(middle) - middle.distanceTo(direction)) <
          1e-8,
      );
      const held = direction.clone();
      sky.update(1, (hour + step) % 24, 0);
      assert.ok(direction.equals(held));
      assert.equal(uniforms[body + 'Shown']!.value, 0);
    }
  } finally {
    sky.root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        child.material.dispose();
      }
    });
  }
});

test('the cat cloud stays fixed while the drifting banks share its sky lighting', () => {
  for (const mobile of [true, false]) {
    const { root, update, setDaylight } = createClouds(
      createSharedUniforms(),
      mobile,
    );
    try {
      const cat = root.getObjectByName('cat-cloud');
      assert.ok(cat instanceof THREE.Mesh);
      const profiles = cat.geometry.getAttribute('profile');
      const kinds = cat.geometry.getAttribute('kind');
      const head = Array.from({ length: kinds.count }, (_, i) => i).find(
        (i) => kinds.getX(i) === 2,
      );
      assert.ok(head !== undefined);
      assert.equal(profiles.getX(head), 22);
      cat.updateMatrixWorld();
      const initial = cat.matrixWorld.clone();
      update(10);
      cat.updateMatrixWorld();
      assert.ok(cat.matrixWorld.equals(initial));
      const angles = root.children
        .filter((layer) => layer !== cat)
        .map((layer) => layer.rotation.y);
      assert.ok(angles.every((angle) => angle !== 0));
      assert.ok(new Set(angles).size > 1);
      update(0);
      assert.ok(root.children.every((layer) => layer.rotation.y === 0));
      for (const layer of root.children) {
        assert.ok(layer instanceof THREE.Mesh);
        assert.ok(layer.material instanceof THREE.ShaderMaterial);
        const geometry: THREE.BufferGeometry = layer.geometry;
        const positions = geometry.getAttribute('position');
        assert.equal(geometry.getAttribute('profile').count, positions.count);
        assert.ok(geometry.index);
        for (const index of geometry.index.array)
          assert.ok(index < positions.count);
        const light = layer.material.uniforms.light!.value as THREE.Color;
        const direction = layer.material.uniforms.keyLight!
          .value as THREE.Vector3;
        const noon = daylightAt(12);
        setDaylight(noon);
        assert.ok(direction.angleTo(noon.sunPosition) < 1e-6);
        const clear = light.clone();
        setDaylight(daylightAt(12, 1));
        const cloudy = light.clone();
        const midnight = daylightAt(0);
        setDaylight(midnight);
        assert.ok(direction.angleTo(midnight.moonPosition) < 1e-6);
        assert.ok(light.r < cloudy.r && cloudy.r < clear.r);
        const night = light.clone();
        setDaylight(daylightAt(0, 1));
        assert.ok(light.b < night.b, 'wet weather also dims moonlit clouds');
        setDaylight(daylightAt(24));
        assert.deepEqual(light, night);
      }
    } finally {
      release(root);
    }
  }
});

test('snow covers the summit and valley and disappears when the weather clears', () => {
  for (const mobile of [true, false]) {
    const { flakes, update } = createSnow(mobile);
    const { geometry, material } = flakes;
    try {
      assert.equal(flakes.visible, false);
      geometry.computeBoundingBox();
      assert.ok(geometry.boundingBox!.min.y < valley.floor);
      assert.ok(geometry.boundingBox!.max.y > 10);
      update(2, 0.5, 0, 800);
      assert.equal(flakes.visible, true);
      assert.equal(material.uniforms.strength!.value, 0.5);
      assert.equal(material.uniforms.day!.value, 0);
      update(3, 1, 1, 720);
      assert.equal(material.uniforms.time!.value, 3);
      assert.equal(material.uniforms.height!.value, 720);
      update(4, 0, 1, 720);
      assert.equal(flakes.visible, false);
    } finally {
      geometry.dispose();
      material.dispose();
    }
  }
});

test('welcome pixel ratio stays modest so a fullscreen canvas does not shade 4K', () => {
  assert.equal(welcomePixelRatio(2, false), 1.25);
  assert.equal(welcomePixelRatio(2, true), 1);
  assert.equal(welcomePixelRatio(1, false), 1);
});

test('daylight keeps the light counts stable and caches shadows between sun movements', () => {
  const scene = new THREE.Scene();
  const renderer = { shadowMap: { needsUpdate: false } };
  const light = createDaylight(
    scene,
    renderer as unknown as THREE.WebGLRenderer,
  );
  const lamps = scene.children.filter(
    (object): object is THREE.PointLight => object instanceof THREE.PointLight,
  );
  assert.equal(lamps.length, 4);
  light.setHour(10.5);
  light.flicker(1);
  assert.ok(lamps.every((lamp) => lamp.visible && lamp.intensity === 0));
  renderer.shadowMap.needsUpdate = false;
  light.setHour(10.51);
  assert.equal(renderer.shadowMap.needsUpdate, false);
  light.setHour(16);
  assert.equal(renderer.shadowMap.needsUpdate, true);
  light.setHour(0);
  assert.ok(lamps.every((lamp) => lamp.visible && lamp.intensity > 0));
  assert.equal(light.state.sunIntensity, 0);
});

test('time scrubbing never changes shader light counts across twilight and weather', () => {
  const scene = new THREE.Scene();
  const renderer = { shadowMap: { needsUpdate: false } };
  const light = createDaylight(
    scene,
    renderer as unknown as THREE.WebGLRenderer,
  );
  const directional = scene.children.filter(
    (o): o is THREE.DirectionalLight => o instanceof THREE.DirectionalLight,
  );
  const points = scene.children.filter((o) => o instanceof THREE.PointLight);
  for (const wet of [0, 0.5, 1]) {
    for (let i = 0; i <= 240; i++) {
      light.setHour(i / 10, wet);
      light.flicker(i);
      assert.equal(directional.filter((l) => l.visible).length, 2);
      assert.equal(points.filter((l) => l.visible).length, 4);
      assert.equal(directional.filter((l) => l.castShadow).length, 1);
      if (wet === 1) assert.equal(directional[0]!.shadow.intensity, 0);
    }
  }
  light.dispose();
});

test('scrubbing throttles shared shadows but flushes on caster changes and release', () => {
  const scene = new THREE.Scene();
  const renderer = { shadowMap: { needsUpdate: false } };
  const light = createDaylight(
    scene,
    renderer as unknown as THREE.WebGLRenderer,
  );
  function draw(now: number, dragging = true) {
    const deferred = light.prepareShadow(now, dragging);
    const refresh = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = false;
    return { deferred, refresh };
  }
  light.setHour(12);
  assert.ok(draw(0).refresh);
  light.setHour(14);
  assert.ok(draw(17).deferred);
  renderer.shadowMap.needsUpdate = true; // character also moved
  assert.equal(draw(50).refresh, false);
  assert.ok(draw(100).refresh);
  light.setHour(22);
  assert.ok(draw(117).refresh);
  light.setHour(23);
  assert.ok(draw(134).deferred);
  assert.ok(draw(150, false).refresh);
  assert.deepEqual(draw(170, false), { deferred: false, refresh: false });
  light.dispose();
});

test('moonlight reuses the sun shadow map and fades at dawn and under clouds', () => {
  const scene = new THREE.Scene();
  const renderer = { shadowMap: { needsUpdate: false } };
  const light = createDaylight(
    scene,
    renderer as unknown as THREE.WebGLRenderer,
  );
  const lights = scene.children.filter(
    (l): l is THREE.DirectionalLight => l instanceof THREE.DirectionalLight,
  );
  const casters = () =>
    lights.filter((l) => l.visible && l.castShadow && l.shadow.intensity > 0);
  light.setHour(12);
  const sun = casters()[0]!;
  const dayRadius = sun.shadow.radius;
  renderer.shadowMap.needsUpdate = false;
  light.setHour(0);
  assert.equal(casters().length, 1);
  const moon = casters()[0]!;
  assert.notEqual(sun, moon);
  assert.equal(sun.shadow, moon.shadow);
  assert.equal(renderer.shadowMap.needsUpdate, true);
  assert.ok(moon.shadow.radius > dayRadius);
  const strength = moon.shadow.intensity;
  assert.ok(strength > 0 && strength < 1);
  renderer.shadowMap.needsUpdate = false;
  light.setHour(0.01);
  assert.equal(renderer.shadowMap.needsUpdate, false);
  light.setHour(5);
  assert.equal(renderer.shadowMap.needsUpdate, true);
  assert.ok(moon.shadow.intensity > 0 && moon.shadow.intensity < strength);
  light.setHour(0, 0.5);
  assert.equal(moon.shadow.intensity, strength / 2);
  light.setHour(0, 1);
  assert.equal(casters().length, 0);
  renderer.shadowMap.needsUpdate = false;
  light.setHour(0);
  assert.equal(renderer.shadowMap.needsUpdate, true);
  light.setHour(12);
  assert.equal(casters().length, 1);
  assert.equal(casters()[0], sun);
  assert.equal(sun.shadow.intensity, 1);
  assert.equal(sun.shadow.radius, dayRadius);
  // Both lights are visible in twilight, but must never write the same depth map.
  for (const transition of [6, 18]) {
    for (let minute = -60; minute <= 60; minute++) {
      light.setHour(transition + minute / 60);
      assert.ok(casters().length <= 1);
    }
  }
  light.dispose();
});

function releaseSparkle(root: THREE.Group) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    const material = object.material as THREE.Material;
    for (const value of Object.values(material))
      if (value instanceof THREE.Texture) value.dispose();
    material.dispose();
  });
}

test('Sparkle keeps a faint contact blob that casts no shadow itself', () => {
  const sparkle = createSparkle(true);
  try {
    const blob = sparkle.root.getObjectByName('sparkle-contact');
    assert.ok(blob instanceof THREE.Mesh);
    assert.equal(blob.castShadow, false);
    assert.equal(blob.visible, false);
  } finally {
    releaseSparkle(sparkle.root);
  }
});

test('clicking at her feet lets Sparkle lower her hand after the route ends', (t) => {
  const sparkle = createSparkle(true);
  t.after(() => releaseSparkle(sparkle.root));
  let pose: ModelPose;
  sparkle.attachModel({
    root: new THREE.Group(),
    pose(next) {
      pose = next;
    },
    dispose() {},
  });
  const light = daylightAt(12);
  let frame = 0;
  function tick() {
    sparkle.update(1 / 30, ++frame / 30, light);
    return pose;
  }
  while (frame < 41) tick();
  const raised = tick();
  assert.equal(raised.gesture, 'petal');
  assert.ok(sparkle.goTo(raised.x, raised.z));
  const arrived = tick();
  assert.equal(arrived.remaining, 0);
  assert.equal(arrived.gesture, 'petal');
  assert.ok(arrived.gestureWeight > 0.95);
  let weight = arrived.gestureWeight;
  for (let i = 0; i < 20; i++) {
    const next = tick();
    assert.ok(next.gestureWeight <= weight);
    weight = next.gestureWeight;
  }
  assert.equal(weight, 0);
});

test('two descending water ribbons meet their pools with continuous arc length', () => {
  assert.equal(cascades.length, 2);
  for (const [i, pool] of [middlePool, plungePool].entries()) {
    const rows = cascades[i]!;
    const [x, y, z] = rows.at(-1)!;
    const [lipX, lipY, lipZ, width] = rows.at(-2)!;
    assert.deepEqual([x, z, rows.at(-1)![3]], [lipX, lipZ, width]);
    assert.ok(lipY - y > 7);
    assert.ok(Math.hypot(x - pool.x, z - pool.z) < pool.r && y <= pool.y);
    assert.ok(Math.abs(rows[0]![1] - (i ? middlePool.y : 0)) < 0.1);
    const geometry = streamGeometry(rows);
    const pos = geometry.getAttribute('position'),
      uv = geometry.getAttribute('uv');
    assert.equal(pos.count, uv.count);
    assert.ok(pos.count > rows.length * 13);
    assert.ok(Math.abs(pos.getY(pos.count - 1) - y) < 1e-5);
    for (let j = 0; j < pos.count; j++) {
      assert.ok(
        [pos.getX(j), pos.getY(j), pos.getZ(j), uv.getY(j)].every(
          Number.isFinite,
        ),
      );
      if (j > 0) {
        assert.ok(pos.getY(j) <= pos.getY(j - 1));
        assert.ok(uv.getY(j) >= uv.getY(j - 1));
      }
    }
    assert.ok(uv.getY(pos.count - 1) > 9);
    geometry.dispose();
  }
});

test('slimes hop above dry ground and leave the water and walking route clear', () => {
  const { root, update } = createWaterSlimes(createSharedUniforms());
  try {
    const bodies = root.children.filter(
      (child) =>
        child instanceof THREE.Mesh && child.material.name === 'water-slime',
    );
    assert.equal(bodies.length, waterSlimes.length);
    for (const { x, z, r } of waterSlimes) {
      assert.ok(onSummit(x, z, r) && !nearWater(x, z, r));
      assert.ok(!canStand(x, z) && !isLawn(x, z));
    }
    const peaks = bodies.map(() => 0);
    for (let frame = 0; frame < 120; frame++) {
      update(frame / 24);
      bodies.forEach(({ position, scale }, i) => {
        const { x, z, r } = waterSlimes[i]!;
        const height = position.y - groundAt(x, z);
        assert.ok(height >= 0);
        peaks[i] = Math.max(peaks[i]!, height);
        assert.ok(Math.abs(scale.x * scale.y * scale.z - r ** 3) < 1e-7);
      });
    }
    assert.ok(peaks.every((h) => h > 0));
  } finally {
    release(root);
  }
});

test('the spring and new planting sit on solid ground clear of the walking route', () => {
  for (let i = 0; i < 72; i++) {
    const { x, z } = bankPoint((i * Math.PI) / 36);
    assert.ok(onSummit(x, z, 0.14));
    assert.ok(!canStand(x, z));
  }
  assert.ok(!canStand(spring.x, spring.z));
  assert.deepEqual(cascades[0]!.slice(0, brook.length), brook);
  for (const [x, , z] of brook) assert.ok(!canStand(x, z));
  for (const [, x, z] of summitTrees) {
    assert.ok(onSummit(x, z, 0.18) && !nearWater(x, z, 0.1) && !canStand(x, z));
  }
  for (const [x, z] of summitRocks)
    assert.ok(onSummit(x, z) && !canStand(x, z));
  for (const [x, z] of [
    [-6, 4.25],
    [0, 7],
    [7, 0],
  ] as const)
    assert.ok(routeBetween(0, 3.4, x, z).length > 0);
});

test('cliffs have distinct, repeatable shapes with watertight outward faces', () => {
  const shapes = new Set<string>();
  for (let x = 0; x < 16; x++) {
    const rock: Rock = {
      crown: [x, -2, 8],
      foot: [x + 1, -18, 9],
      width: 1.6,
      depth: 1.4,
      facing: 0.26,
      tilt: [0.4, -0.28],
      grass: false,
    };
    const faces = rockFaces(rock);
    assert.deepEqual(rockFaces(rock), faces);
    const points = [...new Set(faces.flat())];
    const centre = new THREE.Vector3();
    for (const p of points) centre.add(p);
    centre.divideScalar(points.length);
    const edges = new Set<string>();
    for (const face of faces) {
      if (!face.length) continue;
      assert.ok(face.length >= 3);
      const normal = THREE.Triangle.getNormal(
        face[0]!,
        face[1]!,
        face[2]!,
        new THREE.Vector3(),
      );
      assert.ok(normal.dot(face[0]!.clone().sub(centre)) > 0);
      for (const [i, point] of face.entries()) {
        const a = points.indexOf(point);
        const b = points.indexOf(face[(i + 1) % face.length]!);
        assert.ok(!edges.has(a + ':' + b));
        edges.add(a + ':' + b);
      }
    }
    for (const edge of edges)
      assert.ok(edges.has(edge.split(':').reverse().join(':')));
    shapes.add(
      faces
        .map((face) => face.length)
        .filter(Boolean)
        .sort()
        .join(','),
    );
  }
  assert.ok(shapes.size > 1);
});

test('a rock bed keeps its broad planting surface with or without turf', () => {
  const bed: Rock = {
    crown: [4, -12, 10],
    foot: [4.3, -16, 9.7],
    width: 3.6,
    depth: 2.3,
    facing: 0.28,
    tilt: [-0.25, -0.27],
    grass: false,
    bedded: true,
  };
  const faces = rockFaces(bed);
  assert.deepEqual(rockFaces({ ...bed, grass: true }), faces);
  const top = faces[0]!;
  const centre = new THREE.Vector3(...bed.crown);
  const area = top.reduce((sum, point, i) => {
    const next = top[(i + 1) % top.length]!;
    return sum + new THREE.Triangle(centre, point, next).getArea();
  }, 0);
  assert.ok(area > bed.width * bed.depth);
});

test('grass and fireflies follow sloping ledges on the west face', () => {
  const builder = new ToonBuilder();
  const life: LedgeLife = { grass: [], fireflies: [] };
  const height = (x: number, z: number) => -14 + 0.2 * x - 0.1 * z;
  const corner = (x: number, z: number) =>
    new THREE.Vector3(x, height(x, z), z);
  // Fireflies settle on a subset of the shelves.
  for (const z of [-9, -4, 1, 6]) {
    const cap = [
      corner(-13, z),
      corner(-13, z + 4),
      corner(-8, z + 4),
      corner(-8, z),
    ];
    dressLedge(builder, life, cap, -Math.PI / 2, z < 0);
  }
  const ledge = builder.build(createSharedUniforms());
  try {
    assert.ok(life.grass.length && life.fireflies.length);
    for (const { x, y, z } of life.grass) {
      assert.ok(x > -13 && x < -8 && z > -9 && z < 10 && (z + 9) % 5 < 4);
      assert.ok(Math.abs(y - height(x, z)) < 1e-6);
    }
    for (const { x, y, z } of life.fireflies) {
      const clearance = y - height(x, z);
      assert.ok(clearance > 0.25 && clearance < 1.5);
    }
  } finally {
    release(ledge);
  }
});

test('rounded cliff edges meet the flat faces and turf without gaps or flipped triangles', () => {
  const builder = new ToonBuilder();
  addRock(
    builder,
    {
      crown: [2, -2, 8],
      foot: [3, -18, 9],
      width: 1.6,
      depth: 1.4,
      facing: 0.26,
      tilt: [0.4, -0.28],
      grass: true,
    },
    'crag',
  );
  const rock = builder.build(createSharedUniforms());
  try {
    const edges = new Set<string>();
    const normals = new Map<string, THREE.Vector3>();
    let rounded = false;
    for (const mesh of fills(rock)) {
      const pos = mesh.geometry.getAttribute('position');
      const normal = mesh.geometry.getAttribute('normal');
      for (let i = 0; i < pos.count; i += 3) {
        const triangle = new THREE.Triangle().setFromAttributeAndIndices(
          pos,
          i,
          i + 1,
          i + 2,
        );
        const outward = triangle.getNormal(new THREE.Vector3());
        const points = [triangle.a, triangle.b, triangle.c];
        for (const [j, point] of points.entries()) {
          const n = new THREE.Vector3().fromBufferAttribute(normal, i + j);
          assert.ok(n.dot(outward) > 0);
          const key = point.toArray().join();
          if (normals.has(key)) assert.deepEqual(normals.get(key), n);
          normals.set(key, n);
          if (j && !n.equals(normals.get(triangle.a.toArray().join())!))
            rounded = true;
          const edge = key + '|' + points[(j + 1) % 3]!.toArray().join();
          assert.ok(!edges.has(edge));
          edges.add(edge);
        }
      }
    }
    assert.ok(rounded);
    for (const edge of edges)
      assert.ok(edges.has(edge.split('|').reverse().join('|')));
  } finally {
    release(rock);
  }
});

test('the pond mirrors a shifted camera only while visible from above', () => {
  const reflection = createPondReflections(false);
  const garden = new THREE.Group();
  const tree = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshToonMaterial(),
  );
  garden.add(tree);
  reflection.includeGarden(garden);
  const pools = [spring, middlePool, plungePool].map((basin) => {
    const material = new THREE.MeshToonMaterial();
    const uniforms = reflection.register(basin, material);
    return { basin, material, uniforms };
  });
  const clipping: THREE.Plane[] = [];
  const scene = new THREE.Scene();
  const camera = createWelcomeCamera(16 / 9);
  const { x, y, z } = plungePool;
  const water = new THREE.Vector3(x, y, z);
  const previous = new THREE.WebGLRenderTarget(1, 1);
  let active: THREE.WebGLRenderTarget | null = previous;
  let passes = 0;
  const renderer = {
    shadowMap: { enabled: true },
    clippingPlanes: clipping,
    getRenderTarget: () => active,
    setRenderTarget(target: THREE.WebGLRenderTarget | null) {
      active = target;
    },
    render(_scene: THREE.Scene, mirror: THREE.Camera) {
      passes++;
      assert.equal(renderer.shadowMap.enabled, false);
      const pool = pools.find(
        (p) => p.uniforms.pondMirror.value === active?.texture,
      );
      assert.ok(pool);
      assert.equal(mirror.layers.test(tree.layers), pool.basin === spring);
      const { x, y, z } = pool.basin;
      assert.equal(renderer.clippingPlanes[0]!.constant, -y);
      mirror.updateMatrixWorld();
      const point = new THREE.Vector3(x + 1, y, z + 2);
      const a = point.clone().project(camera);
      const b = point.project(mirror);
      assert.ok(Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y + b.y) < 1e-6);
    },
  } as unknown as THREE.WebGLRenderer;
  try {
    camera.position.set(0, 4, 30);
    camera.lookAt(0, 4, 60);
    reflection.render(renderer, scene, camera);
    assert.equal(passes, 0);
    camera.position.set(x - 4, y + 8, z + 11);
    camera.lookAt(water);
    reflection.render(renderer, scene, camera);
    assert.equal(passes, 1);
    assert.equal(active, previous);
    assert.equal(renderer.clippingPlanes, clipping);
    assert.equal(renderer.shadowMap.enabled, true);
    camera.position.y = y - 1;
    camera.lookAt(water);
    reflection.render(renderer, scene, camera);
    assert.equal(passes, 1);
    assert.ok(pools.every((p) => !p.uniforms.mirrorEnabled.value));
    fitWelcomeCamera(camera, 16 / 9, 'panorama');
    camera.position.set(-14, 6, 39);
    camera.lookAt(-10, -15, 10);
    reflection.render(renderer, scene, camera);
    assert.equal(passes, 4);
    assert.ok(pools.every((p) => p.uniforms.mirrorEnabled.value));
    // Only the canopy can reuse a recent frame while the camera is still.
    reflection.render(renderer, scene, camera, 1);
    reflection.render(renderer, scene, camera, 1.04);
    assert.equal(passes, 9);
    camera.position.x += 0.1;
    reflection.render(renderer, scene, camera, 1.08);
    assert.equal(passes, 12);
  } finally {
    release(garden);
    for (const { material } of pools) material.dispose();
    previous.dispose();
  }
});

test('the summit stands above the valley with a waterfall and no trail lights', () => {
  const ramp = createRamp();
  const { root, peak } = createLandscape(createSharedUniforms(), ramp, true);
  try {
    const source = root.getObjectByName('summit-spring');
    assert.ok(source instanceof THREE.Mesh);
    const [sx, sy, sz] = cascades[0]![0]!;
    source.updateWorldMatrix(true, false);
    const inlet = new THREE.Raycaster(
      new THREE.Vector3(sx, 1, sz),
      new THREE.Vector3(0, -1, 0),
    );
    const pool = inlet.intersectObject(source)[0]!;
    assert.ok(Math.abs(pool.point.y - sy) < 0.01);
    assert.ok(root.getObjectByName('waterfall'));
    const cliff = peak.getObjectByName('cliff');
    assert.ok(cliff instanceof THREE.Mesh);
    assert.ok(cliff.layers.isEnabled(1));
    assert.ok(root.getObjectByName('mountain-mist')?.layers.isEnabled(1));
    assert.equal(
      root.getObjectByName('plunge-pool')?.layers.isEnabled(1),
      false,
    );
    const faces = cliff.geometry.getAttribute('cliffFace');
    assert.equal(faces.itemSize, 4);
    assert.equal(faces.count, cliff.geometry.getAttribute('position').count);
    assert.ok(faces.count > 0 && faces.count % 3 === 0);
    // A planar face now fans out into one or more triangles. All triangles
    // in a face share the same scale and weathering pattern.
    const normals = cliff.geometry.getAttribute('normal');
    const n = new THREE.Vector3(),
      other = new THREE.Vector3();
    const faceSizes = new Set<number>();
    let size = 0;
    for (let i = 0; i < faces.count; i += 3) {
      assert.ok(faces.getZ(i) > 0 && Number.isFinite(faces.getZ(i)));
      assert.ok(faces.getW(i) >= 0 && faces.getW(i) <= 1);
      if (i && faces.getW(i) !== faces.getW(i - 3)) {
        faceSizes.add(size);
        size = 0;
      }
      if (size) {
        assert.equal(faces.getZ(i), faces.getZ(i - 3));
      }
      // Only the flat centre contributes to the polygon size. The curved
      // border shares its texture coordinates but has varying normals.
      n.fromBufferAttribute(normals, i);
      if (
        n.equals(other.fromBufferAttribute(normals, i + 1)) &&
        n.equals(other.fromBufferAttribute(normals, i + 2))
      )
        size++;
      for (let k = 0; k < 3; k++) {
        assert.ok(faces.getX(i + k) >= 0 && faces.getX(i + k) <= 1);
        assert.ok(faces.getY(i + k) >= 0 && faces.getY(i + k) <= 1);
        assert.equal(faces.getZ(i + k), faces.getZ(i));
        assert.equal(faces.getW(i + k), faces.getW(i));
      }
    }
    faceSizes.add(size);
    assert.ok(
      faceSizes.has(1) && faceSizes.has(2) && Math.max(...faceSizes) >= 3,
    );
    // Check the actual irregular pool meshes, including both edges of each sheet.
    for (const [i, waterfall] of cascades.entries()) {
      const basin = root.getObjectByName(
        i === 0 ? 'middle-pool' : 'plunge-pool',
      );
      assert.ok(basin instanceof THREE.Mesh);
      basin.updateWorldMatrix(true, false);
      const [x, y, z, w] = waterfall.at(-2)!;
      const bottom = waterfall.at(-1)![1];
      for (const side of [-1, 0, 1]) {
        const stream = new THREE.Raycaster(
          new THREE.Vector3(x + side * w, y, z + (1 - side * side) * w * 0.16),
          new THREE.Vector3(0, -1, 0),
          0,
          y - bottom - 0.4,
        );
        assert.equal(stream.intersectObject(cliff).length, 0);
        stream.far = y - bottom;
        const hit = stream.intersectObject(basin)[0];
        assert.ok(hit && Math.abs(hit.point.y - basin.position.y) < 0.001);
      }
    }
    assert.equal(root.getObjectByName('trail-lights'), undefined);
    assert.ok(new THREE.Box3().setFromObject(peak).min.y <= valley.bottom);
    const ground = fills(peak);
    const ray = new THREE.Raycaster(
      new THREE.Vector3(0, 2, 5.5),
      new THREE.Vector3(0, -1, 0),
    );
    // Both bamboo stands have solid ground outside the middle pool's shoreline.
    for (const { x, z } of poolBamboo) {
      const dx = x - middlePool.x,
        dz = z - middlePool.z;
      assert.ok(
        Math.hypot(dx, dz) > poolRadius(middlePool, Math.atan2(dz, dx)),
      );
      ray.ray.origin.set(x, middlePool.y, z);
      assert.ok(
        ray
          .intersectObjects(ground, false)
          .some(
            (hit) => Math.abs(hit.point.y - (middlePool.y - 0.045)) < 0.001,
          ),
      );
    }
    // The companion summit supports all four posts of the open shrine.
    const shrine = new THREE.Matrix4()
      .makeRotationY(hokora.yaw)
      .scale(new THREE.Vector3().setScalar(hokora.scale))
      .setPosition(hokora.x, hokora.y, hokora.z);
    for (const [x, z] of [
      [-0.62, -0.5],
      [0.62, -0.5],
      [-0.62, 0.57],
      [0.62, 0.57],
    ] as const) {
      ray.ray.origin.set(x, 0.04, z).applyMatrix4(shrine);
      const turf = ray.intersectObjects(ground, false)[0];
      assert.ok(turf && Math.abs(turf.point.y - hokora.y) < 0.001);
    }
    ray.ray.origin.set(0, 3, -0.12).applyMatrix4(shrine);
    const ridge = ray.intersectObjects(ground, false)[0]!;
    assert.ok(Math.abs(ridge.point.y - hokora.y - 1) < 0.05);
    // From the open front the ray reaches the back wall unimpeded.
    const porch = new THREE.Raycaster(
      new THREE.Vector3(0, 0.74, 1).applyMatrix4(shrine),
      new THREE.Vector3(0, 0, -1).transformDirection(shrine),
    );
    const wall = porch.intersectObjects(ground, false)[0]!;
    assert.ok(Math.abs(wall.distance / hokora.scale - 1.465) < 0.01);
    ray.ray.origin.set(0, 2, 5.5);
    // The southern promontory extends beyond the paving, then drops away.
    assert.equal(ray.intersectObjects(ground, false)[0]!.point.y, 0);
    ray.ray.origin.z = 9.5;
    assert.ok(ray.intersectObjects(ground, false)[0]!.point.y < -1);
  } finally {
    root.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    ramp.dispose();
  }
});

test('the rear lookout connects to the torii and the former descent is off limits', () => {
  assert.ok(canStand(0, -9));
  assert.ok(!canStand(0, -10));
  assert.ok(!canStand(middlePool.x, middlePool.z));
  assert.ok(!canStand(0, 10));
  for (const [x, z] of [
    [0, 8.5],
    [4.9, 8.5],
    [10.9, -1.45],
    [-1.3, -13.28],
    [-14.72, 4.1],
    [0.8, 23.3],
  ] as const) {
    assert.ok(!canStand(x, z));
    assert.deepEqual(routeBetween(0, 3.4, x, z), []);
  }
  const waypoints = routeBetween(0, -9, 0, 5.5);
  assert.ok(waypoints.length > 3);
  let from = { x: 0, z: -9 };
  let height = terrace.top;
  for (const to of waypoints) {
    const n = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.025);
    for (let i = 1; i <= n; i++) {
      const x = from.x + ((to.x - from.x) * i) / n,
        z = from.z + ((to.z - from.z) * i) / n;
      const next = surfaceAt(x, z);
      assert.ok(
        Math.abs(next - height) <= 0.16,
        'unexpected height change at ' + x + ',' + z,
      );
      height = next;
    }
    from = to;
  }
  assert.equal(height, groundAt(0, 5.5));
  assert.ok(routeBetween(0, 5.5, 0, -9).length);
});

test('vertical camera pan keeps the orbit offset and reaches the foot of the mountain', () => {
  const camera = createWelcomeCamera();
  const target = welcomeFocus.clone();
  const offset = camera.position.clone().sub(target);
  for (let i = 0; i < 40; i++) panWelcomeCamera(camera, target, 0, 0, 0.1, -1);
  assert.equal(target.y, valley.floor);
  assert.ok(camera.position.clone().sub(target).distanceTo(offset) < 1e-5);
  assert.ok(panWelcomeCamera(camera, target, 0, 0, 0.1, 1));
  assert.ok(target.y > valley.floor);
});

test('WASD camera pan translates camera and orbit target along horizontal heading within bounds', () => {
  const camera = createWelcomeCamera(16 / 9);
  const target = welcomeFocus.clone();
  const initialOffset = camera.position.clone().sub(target);

  // W moves forward toward the initial focus (-X, -Z from initial camera position).
  assert.equal(panWelcomeCamera(camera, target, 1, 0, 0.1), true);
  assert.ok(target.x < welcomeFocus.x && target.z < welcomeFocus.z);
  // Camera-to-target offset is preserved so orbit distance and angle do not jump.
  assert.ok(
    camera.position.clone().sub(target).distanceTo(initialOffset) < 1e-6,
  );

  // D strafes right relative to the viewing direction (+X, -Z).
  const beforeRight = target.clone();
  assert.equal(panWelcomeCamera(camera, target, 0, 1, 0.1), true);
  assert.ok(target.x > beforeRight.x && target.z < beforeRight.z);

  // Repeated movement stays clamped within the meadow bounds.
  for (let i = 0; i < 100; i++) panWelcomeCamera(camera, target, 1, 1, 0.1);
  assert.ok(Math.abs(target.x) <= 42 && Math.abs(target.z) <= 42);
  assert.ok(target.x > 28);
});

test('the shrine preset can zoom in on the stone fox and pan in small steps', () => {
  const [eye, centre, framing] = welcomeViews['6']!;
  const target = new THREE.Vector3(...centre);
  const camera = createWelcomeCamera();
  fitWelcomeCamera(camera, 16 / 9, framing);
  camera.position
    .set(...eye)
    .sub(target)
    .setLength(welcomeCameraLimits.minDistance)
    .add(target);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  for (const y of [0.4225, 1.105]) {
    const p = new THREE.Vector3(
      hokora.x,
      hokora.y + y * hokora.scale,
      hokora.z,
    ).project(camera);
    assert.ok(Math.abs(p.x) < 0.1 && Math.abs(p.y) > 0.5 && Math.abs(p.y) < 1);
  }
  assert.ok(panWelcomeCamera(camera, target, 0, 1, 0.1));
  assert.ok(target.x > hokora.x && target.x < hokora.x + 0.05);
});
