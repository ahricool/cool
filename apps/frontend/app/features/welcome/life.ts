import { createShrineFox } from './fox';
import { shrineSpirit } from './spirit';
import { windGlsl, gustPeriod } from './wind';
import type { LedgeLife } from './ledge';
import { plungePool, poolRadius } from './stream';
import { onSummit } from './summit';
import * as THREE from 'three';
import { cherryPetalStart, createCherrySwing } from './cherry';
import { createWaterSlimes } from './slimes';
import { createBasinWater } from './basin';
import type { Daylight } from './daylight';
import {
  bellRope,
  canopy,
  emaRack,
  groundAt,
  hall,
  isLawn,
  mound,
  office,
  storehouse,
  torii,
} from './layout';
import { palette, seeded, ToonBuilder, type SharedUniforms } from './toon';
import { canStand } from './walk';

/** Hanging paper, prayer plaques, the bell rope and festival lanterns. */
function buildDangling(shared: SharedUniforms, ramp: THREE.Texture) {
  const b = new ToonBuilder();
  const random = seeded(4242);
  const shide = (x: number, y: number, z: number, ry = 0) => {
    const dangle: [number, number, number, number] = [x, y, z, random() * 6];
    for (let i = 0; i < 4; i++)
      b.box(
        0.075,
        0.1,
        0.012,
        'white',
        x + (i % 2 ? 0.028 : -0.028) * Math.cos(ry),
        y - 0.06 - i * 0.085,
        z + (i % 2 ? -0.028 : 0.028) * Math.sin(ry),
        {
          rotation: [0, ry, (i % 2 ? -1 : 1) * 0.12],
          dangle,
          outline: i === 0,
        },
      );
  };
  for (const t of [-0.62, -0.22, 0.22, 0.62]) {
    const sag = 0.17 * (1 - t * t);
    shide(hall.x + t * canopy.half, canopy.top - 0.43 - sag, canopy.z + 0.09);
  }
  // A slim shimenawa across the torii with its own shide.
  for (const t of [-0.5, 0, 0.5])
    shide(
      t * torii.half,
      torii.height - 0.86 + Math.abs(t) * 0.05,
      torii.z + 0.1,
    );

  // Red-and-white bell rope with a tassel.
  const ropeHook: [number, number, number, number] = [
    bellRope.x,
    bellRope.top,
    bellRope.z,
    1.3,
  ];
  // Both strands and the fringe share one pivot as the rope swings.
  const { x: rx, z: rz, top, bottom } = bellRope;
  for (const side of [-1, 1]) {
    const points = Array.from({ length: 81 }, (_, i) => {
      const a = (i * Math.PI) / 8;
      return new THREE.Vector3(
        rx + side * 0.022 * Math.cos(a),
        top - ((top - bottom) * i) / 80,
        rz + side * 0.022 * Math.sin(a),
      );
    });
    b.part(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 80, 0.025, 7),
      side > 0 ? 'white' : 'red',
      0,
      0,
      0,
      { dangle: ropeHook, outline: false },
    );
  }
  b.cylinder(0.053, 0.048, 0.067, 'gold', rx, bottom, rz, 10, {
    dangle: ropeHook,
    outline: false,
  });
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const dx = Math.cos(a),
      dz = Math.sin(a);
    b.beam(
      [rx + dx * 0.024, bottom - 0.024, rz + dz * 0.024],
      [rx + dx * 0.06, bottom - 0.16 + (i % 3) * 0.008, rz + dz * 0.06],
      0.016,
      i % 3 ? 'red' : 'redDark',
      0.018,
      { dangle: ropeHook, outline: false },
      5,
    );
  }

  // Ema plaques, each on its own hook.
  for (const [y, count] of [
    [1.18, 8],
    [0.82, 7],
  ] as const)
    for (let i = 0; i < count; i++) {
      const x =
        emaRack.x - 0.66 + (i * 1.32) / (count - 1) + (y < 1 ? 0.08 : 0);
      const z = emaRack.z + 0.06;
      const dangle: [number, number, number, number] = [
        x,
        y - 0.02,
        z,
        random() * 6,
      ];
      const shape = new THREE.Shape([
        new THREE.Vector2(-0.075, -0.06),
        new THREE.Vector2(0.075, -0.06),
        new THREE.Vector2(0.075, 0.03),
        new THREE.Vector2(0, 0.065),
        new THREE.Vector2(-0.075, 0.03),
      ]);
      b.part(
        new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false }),
        'woodLight',
        x,
        y - 0.12,
        z,
        { dangle },
      );
      b.box(
        0.07,
        0.045,
        0.006,
        i % 3 === 0 ? 'red' : i % 3 === 1 ? 'blossomDeep' : 'navy',
        x,
        y - 0.13,
        z + 0.022,
        { dangle, outline: false },
      );
      for (const side of [-1, 1])
        b.beam(
          [x + side * 0.028, y, z],
          [x, y - 0.078, z + 0.021],
          0.005,
          'red',
          0.005,
          { dangle, outline: false },
          5,
        );
    }

  // Festival paper lanterns under the eaves.
  const chochin = (x: number, y: number, z: number) => {
    const dangle: [number, number, number, number] = [
      x,
      y + 0.24,
      z,
      random() * 6,
    ];
    const profile = Array.from({ length: 25 }, (_, i) => {
      const t = i / 12 - 1;
      return new THREE.Vector2(
        0.13 * Math.sqrt(1 - 0.75 * t * t) + (i % 2) * 0.005,
        t * 0.16,
      );
    });
    b.part(new THREE.LatheGeometry(profile, 16), 'lantern', x, y, z, {
      dangle,
    });
    for (const dy of [-0.16, 0.16])
      b.cylinder(0.075, 0.075, 0.04, 'roofEdge', x, y + dy, z, 10, {
        dangle,
        outline: false,
      });
    b.box(0.012, 0.08, 0.012, 'roofEdge', x, y + 0.21, z, {
      dangle,
      outline: false,
    });
    for (const dy of [-0.107, 0.107])
      b.cylinder(0.113, 0.113, 0.012, 'redDark', x, y + dy, z, 16, {
        dangle,
        outline: false,
      });
    b.cylinder(0.037, 0.022, 0.062, 'gold', x, y - 0.205, z, 8, {
      dangle,
      outline: false,
    });
  };
  chochin(hall.x - 1.62, canopy.top - 0.42, canopy.z - 0.2);
  chochin(hall.x + 1.62, canopy.top - 0.42, canopy.z - 0.2);
  chochin(
    office.x + 0.72,
    office.base + 1.55,
    office.z + office.depth / 2 + 0.16,
  );
  for (const side of [-1, 1]) {
    const x = hall.x + side * 1.21,
      z = hall.z - hall.depth / 2 - 0.28;
    b.box(0.05, 0.21, 0.05, 'woodDark', x, hall.floor + 1.69, z);
    chochin(x, hall.floor + 1.36, z);
  }
  chochin(storehouse.x + 0.42, 1.38, storehouse.z + 0.95);

  // Glass wind chime with its paper tanzaku.
  const chime: [number, number, number, number] = [
    office.x - 0.65,
    office.base + 1.66,
    office.z + office.depth / 2 + 0.16,
    2.2,
  ];
  b.ball(
    0.06,
    'water',
    chime[0],
    chime[1] - 0.07,
    chime[2],
    [1, 0.9, 1],
    { dangle: chime },
    2,
  );
  b.box(
    0.04,
    0.16,
    0.006,
    'blossomLight',
    chime[0],
    chime[1] - 0.22,
    chime[2],
    { dangle: chime, outline: false },
  );

  const root = b.build(shared, ramp);
  root.name = 'dangling';
  root.traverse((object) => {
    object.castShadow = false;
  });
  return root;
}

/** Instanced tufts that ripple with the breeze. */
function buildGrass(
  shared: SharedUniforms,
  ramp: THREE.Texture,
  count: number,
  ledges: THREE.Vector3[],
) {
  // Splayed blades bend at the shoulder. The pale tips sway most in wind.
  const positions: number[] = [],
    normals: number[] = [],
    colors: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const x = Math.cos(a),
      z = Math.sin(a);
    const h = 0.21 - i * 0.014;
    const reach = 0.044 + i * 0.017;
    const edge = (t: number, w: number) => [
      x * reach * (0.14 + t * t) - z * w,
      t * h,
      z * reach * (0.14 + t * t) + x * w,
    ];
    const l = edge(0, -0.019),
      r = edge(0, 0.019);
    const a1 = edge(0.6, -0.014),
      a2 = edge(0.6, 0.014);
    positions.push(
      ...l,
      ...r,
      ...a1,
      ...r,
      ...a2,
      ...a1,
      ...a1,
      ...a2,
      ...edge(1, 0),
    );
    for (const t of [0, 0, 0.6, 0, 0.6, 0.6, 0.6, 0.6, 1]) {
      normals.push(0, 1, 0);
      colors.push(0.44 + t * 0.81, 0.64 + t * 0.49, 0.56 + t * 0.33);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.MeshToonMaterial({
    gradientMap: ramp,
    side: THREE.DoubleSide,
    vertexColors: true,
  });
  material.name = 'grass-tufts';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = shared.time;
    shader.vertexShader =
      `uniform float time;\n${windGlsl}\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vec2 root = instanceMatrix[3].xz;
      float bend = position.y / 0.17;
      // Undo each tuft's random yaw so gusts bend them in one world direction.
      mat2 axes = mat2(instanceMatrix[0].xz, instanceMatrix[2].xz);
      vec2 localWind = vec2(.052,.068) * axes / length(instanceMatrix[0].xz);
      transformed.xz += localWind * breeze(root) * bend*bend;
      transformed.x += sin(time * 1.9 + root.x * 1.3 + root.y * 0.7) * 0.04 * bend;
      transformed.z += cos(time * 1.6 + root.x * 0.6) * 0.025 * bend;`,
      );
  };
  material.customProgramCacheKey = () => 'welcome-grass';
  const grass = new THREE.InstancedMesh(
    geometry,
    material,
    count + ledges.length,
  );
  grass.name = 'grass';
  // Double-sided tufts sampling a PCF map is fill-rate with almost no silhouette.
  const random = seeded(99);
  const dummy = new THREE.Object3D();
  const tones = [
    palette.grassDeep,
    palette.grass,
    palette.leafLight,
    palette.moss,
  ];
  const color = new THREE.Color();
  let placed = 0;
  function place(x: number, y: number, z: number, s: number) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, random() * Math.PI, 0);
    dummy.scale.set(s, s * (0.8 + random() * 0.5), s);
    dummy.updateMatrix();
    grass.setMatrixAt(placed, dummy.matrix);
    grass.setColorAt(
      placed,
      color.setHex(tones[Math.floor(random() * tones.length)]!),
    );
    placed++;
  }
  for (let attempt = 0; placed < count && attempt < count * 20; attempt++) {
    const x = random() * 22 - 12,
      z = (random() - 0.5) * 17;
    if (!isLawn(x, z)) continue;
    const onMound = Math.hypot(x - mound.x, z - mound.z) < 1.5;
    const y = onMound
      ? mound.top * (1 - Math.hypot(x - mound.x, z - mound.z) / 1.75) * 0.95
      : groundAt(x, z);
    const s = 0.7 + random() * 0.7;
    place(x, y, z, s);
  }
  // Taller tufts stay legible against the cliff from across the valley.
  for (const p of ledges) place(p.x, p.y - 0.015, p.z, 1.25 + random() * 1.1);
  grass.count = placed;
  return grass;
}

/** Petals released from the sakura canopies, tumbling down to the ground. */
function buildPetals(count: number) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.04);
  shape.quadraticCurveTo(0.04, -0.01, 0.02, 0.035);
  shape.lineTo(0, 0.02);
  shape.lineTo(-0.02, 0.035);
  shape.quadraticCurveTo(-0.04, -0.01, 0, -0.04);
  const capacity = count * 3;
  const petals = new THREE.InstancedMesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshLambertMaterial({
      side: THREE.DoubleSide,
      emissive: palette.blossomLight,
      emissiveIntensity: 0.25,
    }),
    capacity,
  );
  petals.name = 'falling-petals';
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  petals.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const starts = Array.from({ length: capacity }, (_, i) => {
    const { position, color } = cherryPetalStart(i < count ? i : 2 * i);
    petals.setColorAt(i, tint.setHex(color));
    return position;
  });
  return {
    petals,
    update(time: number) {
      for (let i = 0; i < count; i++) {
        const start = starts[i]!;
        const seed = i * 12.9898;
        const period = 9 + (i % 7) * 1.3;
        const progress = (((time / period + ((i * 0.618) % 1)) % 1) + 1) % 1;
        const x = start.x + progress * 1.6 + Math.sin(time * 0.8 + seed) * 0.25;
        const z = start.z + progress * 0.9 + Math.cos(time * 0.6 + seed) * 0.2;
        const ground = onSummit(x, z) ? groundAt(x, z) + 0.03 : -8;
        const y = Math.max(
          ground,
          start.y - progress * (start.y - ground + 0.2),
        );
        const fade = Math.min(1, progress * 12, (1 - progress) * 10);
        dummy.position.set(x, y, z);
        dummy.rotation.set(
          time * 1.3 + seed,
          time * 0.9 + i,
          time * 0.7 + seed * 0.5,
        );
        dummy.scale.setScalar(fade);
        dummy.updateMatrix();
        petals.setMatrixAt(i, dummy.matrix);
      }
      // The gust lifts petals over the court before they sink beyond the rim.
      const elapsed = (time + gustPeriod - 5) % gustPeriod;
      petals.count = elapsed < 19 ? capacity : count;
      for (let i = count; i < petals.count; i++) {
        const start = starts[i]!;
        const phase = i * 2.39996;
        const t = THREE.MathUtils.clamp(
          (elapsed - ((i * 0.618) % 1) * 3.6) / (12 + (i % 7) * 0.5),
          0,
          1,
        );
        const arch = Math.sin(t * Math.PI);
        dummy.position.set(
          start.x +
            t * (10 + 4 * Math.cos(phase)) +
            arch * Math.sin(time * 0.86 + phase),
          start.y * (1 - 0.73 * t) +
            arch * (0.38 * Math.sin(phase + time) + 1.4) -
            10 * t ** 5,
          start.z +
            t * (19 + 3 * Math.sin(phase)) +
            arch * Math.sin(time * 0.66 + phase),
        );
        dummy.rotation.set(time * 2 + phase, phase + time, time * 0.87);
        dummy.scale.setScalar(Math.min(1.25, t * 17, (1 - t) * 10));
        dummy.updateMatrix();
        petals.setMatrixAt(i, dummy.matrix);
      }
      petals.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Faint drifting spirit lights: barely there by day, gentle fireflies at night. */
function buildMotes(shared: SharedUniforms, count: number) {
  const random = seeded(31);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (random() - 0.5) * 10;
    positions[i * 3 + 1] = 0.5 + random() * 3.2;
    positions[i * 3 + 2] = (random() - 0.55) * 10;
    seeds[i] = random() * 100;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const uniforms = {
    time: shared.time,
    strength: { value: 0.4 },
    scale: { value: 1 },
  };
  const motes = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      name: 'motes',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float time;
        uniform float scale;
        varying float twinkle;
        void main() {
          vec3 p = position;
          p.x += sin(time * 0.21 + seed) * 0.6;
          p.y += sin(time * 0.33 + seed * 1.7) * 0.35;
          p.z += cos(time * 0.17 + seed * 0.9) * 0.6;
          twinkle = 0.55 + 0.45 * sin(time * 1.3 + seed * 3.1);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = scale * 34.0 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float strength;
        varying float twinkle;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vec3(1.0, 0.93, 0.7) * a * a * strength * twinkle, 1.0);
        }`,
    }),
  );
  motes.name = 'motes';
  motes.frustumCulled = false;
  return { motes, uniforms };
}

/**
 * Fireflies over the court, ledges and plunge pool: each wanders slowly near the
 * ground and flashes yellow-green every few seconds, a soft glow between.
 */
function buildFireflies(
  shared: SharedUniforms,
  courtCount: number,
  ledges: THREE.Vector3[],
) {
  const poolAngles = [2.36, 0.76];
  const count = courtCount + ledges.length + poolAngles.length;
  // Keep the two pond lights and three courtyard lights first so daylight
  // can skip drawing the rest of the swarm without rebuilding its geometry.
  const dayCount = poolAngles.length + 3;
  const activeByDay = new Float32Array(count);
  activeByDay.fill(1, 0, dayCount);
  const random = seeded(77);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < courtCount; i++) {
    // Over open ground, never inside a building or tree, and low above it.
    let x: number, z: number;
    do {
      x = (random() - 0.5) * 11;
      z = -5.5 + random() * 11;
    } while (!canStand(x, z));
    const index = poolAngles.length + i;
    positions.set([x, groundAt(x, z) + 0.3 + random() * 0.8, z], index * 3);
    seeds[index] = random() * 100;
  }
  ledges.forEach((p, i) => {
    const index = poolAngles.length + courtCount + i;
    p.toArray(positions, index * 3);
    seeds[index] = random() * 100;
  });
  poolAngles.forEach((angle, index) => {
    const radius = poolRadius(plungePool, angle) - 0.48;
    positions.set(
      [
        plungePool.x + Math.cos(angle) * radius,
        plungePool.y + 0.7,
        plungePool.z + Math.sin(angle) * radius,
      ],
      index * 3,
    );
    seeds[index] = random() * 100;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute(
    'activeByDay',
    new THREE.BufferAttribute(activeByDay, 1),
  );
  const uniforms = {
    time: shared.time,
    dayGlow: { value: 0 },
    strength: { value: 0 },
    scale: { value: 1 },
  };
  const fireflies = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      name: 'fireflies',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float time;
        uniform float scale;
        attribute float activeByDay;
        uniform float dayGlow;
        uniform float strength;
        varying float glow;
        void main() {
          vec3 p = position;
          // Lazy loops with a little wobble on top.
          p.x += sin(time * 0.23 + seed) * 0.7 + sin(time * 1.1 + seed * 2.3) * 0.08;
          p.z += cos(time * 0.19 + seed * 1.3) * 0.7 + cos(time * 0.9 + seed) * 0.08;
          p.y += sin(time * 0.37 + seed * 0.7) * 0.25;
          // A short flash every three to five seconds, a soft glow between.
          float period = 3.0 + fract(seed * 0.37) * 2.0;
          float phase = fract(time / period + fract(seed * 0.61));
          float flash = (phase - 0.2) * 5.0;
          glow = 0.35 + 0.65 * exp(-flash * flash);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          // Never shrinks below a few pixels, so they still read from afar.
          gl_PointSize = scale * max(120.0 + glow * 160.0, (6.0 + glow * 6.0) * -mv.z) / -mv.z;
          glow *= max(strength, activeByDay * dayGlow);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float glow;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          // Bright core, soft halo.
          float a = 1.0 - smoothstep(0.0, 0.5, d);
          float core = 1.0 - smoothstep(0.0, 0.12, d);
          vec3 light = vec3(0.8, 1.0, 0.42) * (a * a * 0.5 + a * 0.35 + core * 1.5);
          gl_FragColor = vec4(light * glow, 1.0);
        }`,
    }),
  );
  fireflies.name = 'fireflies';
  fireflies.frustumCulled = false;
  return {
    fireflies,
    setGlow(
      light: Pick<Daylight, 'fireflies' | 'clearSky'>,
      pixelRatio: number,
    ) {
      uniforms.strength.value = light.fireflies;
      uniforms.scale.value = pixelRatio;
      uniforms.dayGlow.value = light.clearSky * 0.56;
      fireflies.visible = light.clearSky > 0.01;
      geometry.setDrawRange(0, light.fireflies > 0 ? count : dayCount);
    },
  };
}

export function createGardenLife(
  shared: SharedUniforms,
  ramp: THREE.Texture,
  mobile: boolean,
  ledges: LedgeLife,
) {
  const root = new THREE.Group();
  root.name = 'welcome-life';
  const falling = buildPetals(mobile ? 36 : 72);
  const { motes, uniforms } = buildMotes(shared, mobile ? 26 : 48);
  const flies = buildFireflies(shared, mobile ? 6 : 10, ledges.fireflies);
  const basin = createBasinWater(shared, ramp);
  const slimes = createWaterSlimes(shared);
  const swing = createCherrySwing(shared, ramp);
  const fox = createShrineFox(shared, ramp);
  const spirit = shrineSpirit(shared, ramp);
  root.add(
    buildDangling(shared, ramp),
    buildGrass(shared, ramp, mobile ? 260 : 520, ledges.grass),
    falling.petals,
    motes,
    flies.fireflies,
    basin.root,
    slimes.root,
    swing.root,
    fox.root,
    spirit.root,
  );
  return {
    root,
    /** Spirit motes and fireflies, sized for the pixel ratio. */
    setGlow(
      light: Pick<Daylight, 'motes' | 'fireflies' | 'clearSky'>,
      pixelRatio: number,
    ) {
      uniforms.strength.value = light.motes;
      uniforms.scale.value = pixelRatio;
      flies.setGlow(light, pixelRatio);
    },
    update(time: number, day = 1) {
      falling.update(time);
      basin.update(time);
      slimes.update(time);
      swing.update(time);
      fox.update(time);
      spirit.update(day);
    },
  };
}
