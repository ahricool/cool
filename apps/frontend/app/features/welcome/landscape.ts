import * as THREE from 'three';
import type { Daylight } from './daylight';
import { groundAt, lanterns, valley } from './layout';
import { buildMountain, meadowDistance, meadowHeight } from './mountain';
import { cliffLighting } from './cliff';
import { createMountainMist } from './mist';
import { createPondReflections } from './pond';
import { createWaterfall } from './waterfall';
import { palette, seeded, ToonBuilder, type SharedUniforms } from './toon';

const color = (tone: keyof typeof palette) => new THREE.Color(palette[tone]);

// The same low, slowly drifting banks cross the meadow, trees and cliff faces.
const valleyMistGlsl = /* glsl */ `
  uniform vec3 mistTint;
  uniform float mistTime;
  uniform float afternoon;
  // A shared oblique projection makes shade travel across lawn and cliff.
  float cloudShade(vec3 p) {
    vec2 q=(p.xz+p.y*vec2(.6,.39))*.28 + mistTime*vec2(-.16,-.082);
    float bank=sin(q.x+.66*sin(q.y))+.74*cos(q.y*.83)+.32*sin(q.x*1.76+q.y*1.38);
    return 1. - afternoon*.26*smoothstep(.12,1.02,bank);
  }
  float valleyMist(vec3 p, float distanceToEye) {
    float low = smoothstep(18., 32., -p.y);
    vec2 q = p.xz + vec2(.23, -.08) * mistTime;
    float roll = sin(q.x * .19 + sin(q.y * .24)) + .6 * cos(q.y * .33 - .1 * q.x);
    float bank = 1. - smoothstep(0., 6.5, abs(p.y + 28.5 + roll * 2.1));
    float wisp = smoothstep(-1.6, 1.6, roll + sin(q.x * .32 - q.y * .17));
    float outer = smoothstep(18., 47., length(p.xz));
    float valley = 1. - smoothstep(44., 77., length(p.xz));
    return smoothstep(6., 40., distanceToEye) *
      (low * (.08 + .14 * outer) + valley * bank * (.06 + .25 * wisp));
  }
`;

interface HazeOptions {
  near: number;
  far: number;
  strength: number;
  mistTint: { value: THREE.Color };
  mistTime: SharedUniforms['time'];
  afternoon: { value: number };
  /** Sun-coloured edge light along the upper slopes of the ridges. */
  crest?: { value: THREE.Color };
}

/**
 * Cel material that fades into the horizon colour with distance, so the meadow
 * edge and far ridges melt into the sky dome like aerial perspective.
 */
function hazeMaterial(
  name: string,
  ramp: THREE.Texture,
  haze: { value: THREE.Color },
  { near, far, strength, crest, mistTint, mistTime, afternoon }: HazeOptions,
) {
  const material = new THREE.MeshToonMaterial({
    gradientMap: ramp,
    vertexColors: true,
  });
  material.name = name;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.haze = haze;
    shader.uniforms.mistTint = mistTint;
    shader.uniforms.mistTime = mistTime;
    shader.uniforms.afternoon = afternoon;
    if (crest) shader.uniforms.crest = crest;
    shader.vertexShader =
      `varying vec3 vHazeWorld;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vHazeWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    const fragment = `${valleyMistGlsl}
      uniform vec3 haze;\n${crest ? 'uniform vec3 crest;\n' : ''}varying vec3 vHazeWorld;
      ${shader.fragmentShader}`;
    shader.fragmentShader = fragment.replace(
      '#include <opaque_fragment>',
      `${
        crest
          ? `float crestEdge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.0);
        outgoingLight += crest * crestEdge * smoothstep(-9.0, 9.0, vHazeWorld.y);`
          : ''
      }
        outgoingLight *= cloudShade(vHazeWorld);
        outgoingLight = mix(outgoingLight, haze,
          smoothstep(${near.toFixed(1)}, ${far.toFixed(1)}, length(vHazeWorld.xz)) * ${strength.toFixed(2)});
        outgoingLight = mix(outgoingLight, mistTint, valleyMist(vHazeWorld, length(vViewPosition)));
        #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () =>
    `welcome-haze-${near}-${far}-${strength}-${!!crest}`;
  return material;
}

function lanternPools() {
  const glow = { value: 0 };
  const material = new THREE.ShaderMaterial({
    name: 'lantern-pool',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: { glow, warm: { value: new THREE.Color(0xffa850) } },
    vertexShader: /* glsl */ `
      varying vec2 local;
      void main() {
        local = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float glow;
      uniform vec3 warm;
      varying vec2 local;
      void main() {
        float falloff = 1.0 - smoothstep(0.0, 1.0, length(local) / 1.5);
        gl_FragColor = vec4(warm * falloff * falloff * glow, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const geometry = new THREE.CircleGeometry(1.5, 32);
  geometry.rotateX(-Math.PI / 2);
  const root = new THREE.Group();
  root.name = 'lantern-pools';
  for (const { x, z } of lanterns) {
    const pool = new THREE.Mesh(geometry, material);
    pool.position.set(x, groundAt(x, z) + 0.03, z);
    pool.renderOrder = 2;
    root.add(pool);
  }
  root.visible = false;
  return { root, glow };
}

// Both rings share their boundary vertices. The grass fades into the
// forest across the full slope and continues onto the flat valley floor.
function meadowRing(inner: number, outer: number, rings: number) {
  const field = new THREE.RingGeometry(inner, outer, 192, rings);
  field.rotateX(-Math.PI / 2);
  const position = field.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const grass = color('meadowDeep'),
    forest = color('forest');
  const shade = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i);
    position.setY(i, meadowHeight(x, z));
    const blend = THREE.MathUtils.smoothstep(meadowDistance(x, z), 15, 35);
    shade.lerpColors(grass, forest, blend).toArray(colors, i * 3);
  }
  field.computeVertexNormals();
  field.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  field.deleteAttribute('uv');
  return field;
}

/** An asymmetric ridgeline running across the horizon, with a lower shoulder. */
function mountainGeometry(
  random: () => number,
  radius: number,
  height: number,
  tint: THREE.Color,
) {
  const geometry = new THREE.PlaneGeometry(2, 2, 40, 12);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  const width = radius * (1.62 + random() * 0.95);
  const phase = random() * Math.PI * 2;
  const shape = random();
  const side = Math.cos(phase) < 0 ? -1 : 1;
  const shoulder = side * (0.28 + 0.18 * shape);
  const steepness = 1.5 + 4 * shape ** 2;
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i);
    const v = position.getZ(i);
    // Offset the summit away from the shoulder. Both ends meet the valley floor.
    const x = u + side * (0.08 + shape * 0.17) * (1 - u * u);
    const summit = (1 - x * x) ** steepness;
    const spur = Math.exp(-(((u - shoulder) / 0.28) ** 2)) * (1 - u * u);
    const ridge = summit + (1 - summit) * spur * (0.6 + 0.3 * Math.sin(phase));
    const rolls =
      0.91 +
      0.036 * Math.sin(12 * u + phase) +
      0.017 * Math.sin(23 * u - phase);
    const depth = v + (1 - v * v) * 0.19 * Math.sin(5 * u + phase);
    position.setXYZ(
      i,
      u * width,
      height * ridge * rolls * (1 - depth * depth) ** 2,
      v * radius,
    );
  }
  // Smooth normals on the indexed mesh give soft cel bands instead of facets.
  geometry.computeVertexNormals();
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  const colors = new Float32Array(flat.getAttribute('position').count * 3);
  const shade = new THREE.Color();
  for (let i = 0; i < colors.length / 3; i++) {
    const t = flat.getAttribute('position').getY(i) / height;
    // Forested lower slopes, lighter rock towards the summits.
    shade.copy(tint).offsetHSL(0, -0.05 * t, 0.08 * t);
    shade.toArray(colors, i * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return flat;
}

/** Summit, forested valley floor and distant ridges. */
export function createLandscape(
  shared: SharedUniforms,
  ramp: THREE.Texture,
  mobile: boolean,
) {
  const root = new THREE.Group();
  root.name = 'welcome-landscape';
  // The meadow edge meets the low mist; the ridges fade towards the horizon.
  const haze = { value: new THREE.Color(0xffd8e2) };
  const ridgeHaze = { value: new THREE.Color(0xf8e8cc) };
  const mistTint = { value: new THREE.Color() };
  const mist = { mistTint, mistTime: shared.time, afternoon: { value: 0 } };
  const morning = { value: 0 };
  const crest = { value: new THREE.Color() };
  const random = seeded(2024);

  // Inner disc sits in the sun shadow camera; the far field only needs colour.
  const split = 56;
  const paint = hazeMaterial('meadow', ramp, haze, {
    ...mist,
    near: 24,
    far: valley.radius,
    strength: 0.85,
  });
  const lawn = new THREE.Mesh(meadowRing(0, split, 80), paint);
  lawn.name = 'meadow';
  lawn.receiveShadow = true;
  const farLawn = new THREE.Mesh(meadowRing(split, valley.radius, 12), paint);
  farLawn.name = 'meadow-far';
  const pools = lanternPools();
  const b = new ToonBuilder();
  const ledges = buildMountain(b);
  const reflection = createPondReflections(mobile);
  const water = createWaterfall(b, shared, ramp, reflection);
  for (const part of water.children)
    if (part instanceof THREE.Mesh && part.material.name === 'cascade')
      reflection.include(part);
  const peak = b.build(shared, ramp);
  const cliffs = cliffLighting();
  peak.name = 'mountain';
  const wisps = createMountainMist(shared.time, mistTint, morning);
  root.add(lawn, farLawn, pools.root, peak, water, wisps);
  reflection.include(wisps);

  // Mist lies in the valley, leaving the high court clear. Fade the far
  // forest by altitude and distance so the cliffs stay distinct.
  for (const mesh of peak.children) {
    if (
      !(mesh instanceof THREE.Mesh) ||
      !(mesh.material instanceof THREE.MeshToonMaterial)
    )
      continue;
    const mat = mesh.material;
    const compile = mat.onBeforeCompile;
    const key = mat.customProgramCacheKey();
    const isCliff = mesh.geometry.hasAttribute('cliffFace');
    if (isCliff) reflection.include(mesh);
    mat.customProgramCacheKey = () => key + (isCliff ? '-cliff' : '-valley');
    mat.onBeforeCompile = (shader, renderer) => {
      compile.call(mat, shader, renderer);
      if (isCliff) cliffs.apply(shader);
      shader.uniforms.valleyHaze = haze;
      Object.assign(shader.uniforms, mist);
      shader.vertexShader =
        'varying vec3 mountainPoint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n mountainPoint=position;',
        );
      shader.fragmentShader =
        valleyMistGlsl +
        'uniform vec3 valleyHaze; varying vec3 mountainPoint;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        outgoingLight *= cloudShade(mountainPoint);
        float low=smoothstep(8.,37.,-mountainPoint.y);
        float farTrees=smoothstep(28.,52.,length(mountainPoint.xz));
        float distant=smoothstep(10.,38.,length(vViewPosition));
        outgoingLight=mix(outgoingLight,valleyHaze,low*distant*(.13+farTrees*.5));
        outgoingLight=mix(outgoingLight,mistTint,valleyMist(mountainPoint,length(vViewPosition)));
        #include <opaque_fragment>`,
        );
    };
  }
  // Two layers of ridges around the horizon: green near, blue-grey far.
  const ranges: THREE.BufferGeometry[] = [];
  const layers = [
    {
      count: mobile ? 9 : 13,
      distance: 86,
      spread: 8,
      height: [21, 31],
      radius: [12, 18],
      tint: color('mountain'),
    },
    {
      count: mobile ? 8 : 11,
      distance: 111,
      spread: 6,
      height: [26, 42],
      radius: [17, 26],
      tint: color('mountainFar'),
    },
  ];
  for (const layer of layers)
    for (let i = 0; i < layer.count; i++) {
      const a = ((i + random() * 0.6) / layer.count) * Math.PI * 2;
      const d = layer.distance + random() * layer.spread;
      const geometry = mountainGeometry(
        random,
        THREE.MathUtils.lerp(layer.radius[0]!, layer.radius[1]!, random()),
        THREE.MathUtils.lerp(layer.height[0]!, layer.height[1]!, random()),
        layer.tint
          .clone()
          .offsetHSL((random() - 0.5) * 0.03, 0, (random() - 0.5) * 0.04),
      );
      geometry.rotateY(Math.PI / 2 - a);
      geometry.translate(Math.cos(a) * d, valley.bottom - 0.6, Math.sin(a) * d);
      ranges.push(geometry);
    }
  const merged = mergeAll(ranges);
  const mountains = new THREE.Mesh(
    merged,
    hazeMaterial('mountains', ramp, ridgeHaze, {
      ...mist,
      near: 55,
      far: 124,
      strength: 0.9,
      crest,
    }),
  );
  mountains.name = 'mountains';
  root.add(mountains);
  reflection.include(mountains);

  return {
    root,
    peak,
    reflection,
    ledges,
    setDaylight(state: Daylight) {
      cliffs.update(state);
      morning.value = state.morning;
      mist.afternoon.value = state.afternoon;
      haze.value.copy(state.skyMist).lerp(state.skyTop, 0.52);
      mistTint.value.setRGB(1, 1, 1).lerp(state.skyMist, 1 - 0.78 * state.day);
      ridgeHaze.value.copy(state.skyHorizon).lerp(state.skyTop, 0.46);
      crest.value
        .copy(state.sunColor)
        .multiplyScalar(state.sunIntensity * 0.32);
    },
    /** Lamplight on the ground, 0 by day; follows the lantern flicker. */
    setLamps(intensity: number) {
      pools.glow.value = Math.min(1, intensity / 2.4) * 0.16;
      pools.root.visible = pools.glow.value > 0.005;
    },
  };
}

function mergeAll(pieces: THREE.BufferGeometry[]) {
  let count = 0;
  for (const piece of pieces) count += piece.getAttribute('position').count;
  const merged = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const array = new Float32Array(count * 3);
    let offset = 0;
    for (const piece of pieces) {
      const attribute = piece.getAttribute(name);
      array.set(attribute.array as Float32Array, offset);
      offset += attribute.count * 3;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(array, 3));
  }
  pieces.forEach((piece) => piece.dispose());
  return merged;
}
