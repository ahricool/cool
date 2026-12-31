import { windGlsl } from './wind';
import * as THREE from 'three';

/** Bright anime palette; shadows come from cool sky light, not darker albedo. */
export const palette = {
  grass: 0x9edb72,
  grassDeep: 0x74c262,
  moss: 0x8fc96a,
  gravel: 0xeedfc2,
  slab: 0xdcd5c6,
  slabDark: 0xc2baab,
  stone: 0xcfc6b6,
  stoneLight: 0xe6dfcf,
  stoneDark: 0xa99e93,
  mortar: 0x8e8782,
  soil: 0xa8744f,
  wood: 0xa4643c,
  woodLight: 0xd3965c,
  woodDark: 0x6b4130,
  red: 0xe8483c,
  swingRope: 0xff0827,
  redLight: 0xff7a5c,
  redDark: 0xbd3138,
  white: 0xfffaf0,
  paper: 0xfff4dc,
  roof: 0x55403e,
  roofLight: 0x7a5d56,
  roofEdge: 0x3a2b2e,
  gold: 0xf5c95a,
  straw: 0xeed58e,
  navy: 0x4c5b8f,
  bark: 0x7a5244,
  leaf: 0x5cb85e,
  leafLight: 0x94d96c,
  leafDeep: 0x3f9a62,
  mapleGold: 0xf5b841,
  mapleOrange: 0xec6d3b,
  mapleRed: 0xd43b36,
  mapleDeep: 0x9e2a32,
  pine: 0x3d8f66,
  pineLight: 0x62b276,
  barkRidge: 0x854c4a,
  twig: 0x673437,
  cherryShade: 0xc46c9b,
  cherryRose: 0xed86b0,
  cherryWhite: 0xfffbff,
  petalTip: 0xffedf2,
  pollen: 0xffcf78,
  blossom: 0xffbfd5,
  blossomLight: 0xffdde9,
  blossomDeep: 0xf79abb,
  violetDeep: 0x7867c5,
  violet: 0x9e84e9,
  violetLight: 0xc1a6f7,
  violetTop: 0xe4d2ff,
  azalea: 0xff8fb4,
  /** Sakura pink for painted lettering: richer pink that never sways. */
  blossomPaint: 0xff9ec2,
  water: 0x79d8e6,
  cloud: 0xffffff,
  glow: 0xffd98a,
  lantern: 0xff7a5a,
  /** Paper panes in the halls: painted like paper, lit warm from inside at night. */
  shoji: 0xfff4dc,
  // Late-summer meadow, shrubs and far mountains around the plinth.
  meadow: 0xa8d06a,
  meadowDry: 0xd3cf6e,
  meadowDeep: 0xa2df7b,
  shrubAmber: 0xdc9b4c,
  shrubOlive: 0xb0c75e,
  shrubGreen: 0x72b158,
  shrubDeep: 0x5c9a52,
  shrubLight: 0x94c866,
  // Sandstone in sunlight. The cliff shader adds blue skylight in shade.
  crag: 0xc4ad91,
  granite: 0xe1cdae,
  slate: 0x8284a0,
  strata: 0xd5bea0,
  cliffGrass: 0x91d674,
  cliffBrush: 0x54d5cd,
  cliffLeaf: 0x338c9e,
  cliffTip: 0x98e9bf,
  heather: 0xa589e2,
  heatherShade: 0x6168b2,
  flowerTip: 0xf1b6df,
  outcrop: 0xa69aab,
  forest: 0x396768,
  mountain: 0x577da1,
  mountainFar: 0x779ebf,
  // Courtyard cats.
  catGinger: 0xf4a259,
  catCream: 0xfff1de,
  catGrey: 0x9a97a8,
  catCharcoal: 0x4f4652,
  catBlack: 0x2e2934,
  catPink: 0xff9fb2,
};
export type Tone = keyof typeof palette;

export const cherryTones = {
  pink: {
    deep: 'blossomDeep',
    base: 'blossom',
    light: 'blossomLight',
    top: 'cherryWhite',
    tip: 'petalTip',
  },
  violet: {
    deep: 'violetDeep',
    base: 'violet',
    light: 'violetLight',
    top: 'violetTop',
    tip: 'violetLight',
  },
} as const;

const flowerTones: Tone[] = [
  ...Object.values(cherryTones.pink),
  ...Object.values(cherryTones.violet),
  'cherryShade',
  'cherryRose',
  'pollen',
];
const swaying = new Set<Tone>([
  'leaf',
  'leafLight',
  'leafDeep',
  'mapleGold',
  'mapleOrange',
  'mapleRed',
  'mapleDeep',
  'pine',
  'pineLight',
  'twig',
  ...flowerTones,
]);
/** Emissive tones keep their own material so lanterns can glow and flicker. */
const glowing = new Set<Tone>(['glow', 'lantern', 'shoji']);
/** Warm lamplight behind paper rather than the paper's own white. */
const emissiveFor: Partial<Record<Tone, number>> = { shoji: 0xffb866 };
const blossoms = new Set<Tone>([...flowerTones, 'blossomPaint']);

export interface SharedUniforms {
  time: { value: number };
  /** Darkens painted outlines with the scene light so night lines stay soft. */
  ink: { value: number };
  /** Soft sky-coloured edge light that separates silhouettes, anime style. */
  rim: { value: THREE.Color };
  /** Keep the individual blossom hues visible after dark. */
  blossom: { value: number };
}
export const createSharedUniforms = (): SharedUniforms => ({
  time: { value: 0 },
  ink: { value: 1 },
  rim: { value: new THREE.Color(0xffffff).multiplyScalar(0.12) },
  blossom: { value: 0 },
});

/** Soft two-tone cel ramp: a narrow blended terminator, like hand-painted shading. */
export function createRamp() {
  const size = 32;
  const data = new Uint8Array(size);
  for (let i = 0; i < size; i++)
    data[i] = Math.round(
      255 * THREE.MathUtils.smoothstep(i / (size - 1), 0.47, 0.56),
    );
  const ramp = new THREE.DataTexture(data, size, 1, THREE.RedFormat);
  ramp.minFilter = ramp.magFilter = THREE.LinearFilter;
  ramp.needsUpdate = true;
  return ramp;
}

// Wind displaces foliage in world space; outlines repeat it so hulls stay attached.
const swayGlsl = /* glsl */ `
  float wind = breeze(swayed.xz);
  float canopy = smoothstep(.9,4.2,swayed.y);
  float swayAmount = canopy * .036;
  swayed.xz += wind * canopy * vec2(.084,.098);
  swayed.y += wind * canopy * .034;
  swayed.x += sin(time * 1.25 + swayed.x * 0.7 + swayed.z * 0.45) * swayAmount;
  swayed.z += cos(time * 1.05 + swayed.x * 0.4) * swayAmount * 0.6;
`;

// Hanging pieces (shide, ema, ropes, paper lanterns) and courtyard cats.
const dangleGlsl = /* glsl */ `
  vec3 hang = swayed - dangle.xyz;
  if (dangle.w >= 100.0) {
    float mode = floor(dangle.w / 100.0);
    float phase = dangle.w - mode * 100.0;
    if (mode < 1.5) {
      float reach = length(hang);
      float wave = sin(time * 2.2 + phase - reach * 6.5) * (0.16 + reach * 0.95);
      hang.xz = mat2(cos(wave), sin(wave), -sin(wave), cos(wave)) * hang.xz;
      hang.y += sin(time * 1.6 + phase * 1.3 - reach * 4.5) * reach * 0.18;
    } else if (mode < 2.5) {
      float glance = sin(time * 0.75 + phase) + 0.45 * sin(time * 1.85 + phase * 2.1);
      float yaw = clamp(glance * 0.28, -0.34, 0.34);
      hang.xz = mat2(cos(yaw), sin(yaw), -sin(yaw), cos(yaw)) * hang.xz;
      hang.y += (hang.x * sin(time * 1.1 + phase) + hang.z * cos(time * 1.3 + phase)) * 0.12
        + sin(time * 1.8 + phase) * 0.006;
      float earTip = smoothstep(0.055, 0.105, hang.y);
      float flick = pow(max(0.0, sin(time * 1.9 + phase * 2.3 + (hang.x + hang.z) * 14.0)), 14.0) * earTip;
      hang.xz *= 1.0 + flick * 0.28;
      hang.y -= flick * 0.015;
    } else if (mode < 3.5) {
      hang.y += sin(time * 2.0 + phase) * 0.007;
      float earTip = smoothstep(0.045, 0.095, hang.y);
      float flick = pow(max(0.0, sin(time * 1.6 + phase * 2.7 + (hang.x - hang.z) * 16.0)), 16.0) * earTip;
      hang.xz *= 1.0 + flick * 0.26;
      hang.y -= flick * 0.012;
    } else if (mode < 4.5) {
      float breath = sin(time * 2.0 + phase);
      hang.y *= 1.0 + breath * 0.048;
      hang.xz *= 1.0 + breath * 0.024;
    } else {
      float stretch = sin(time * 1.15 + phase);
      hang.xz *= 1.0 + stretch * 0.045;
      hang.y *= 1.0 + stretch * 0.065;
    }
    swayed = dangle.xyz + hang;
  } else {
    float swing = sin(time * (1.2 + fract(dangle.w * 7.31) * 0.8) + dangle.w) * 0.11;
    float twist = cos(time * 0.85 + dangle.w * 1.7) * 0.07;
    float wind = breeze(dangle.xz);
    swing += wind*.21;
    twist -= wind*.28;
    hang.xy = mat2(cos(swing), sin(swing), -sin(swing), cos(swing)) * hang.xy;
    hang.yz = mat2(cos(twist), sin(twist), -sin(twist), cos(twist)) * hang.yz;
    swayed = dangle.xyz + hang;
  }
`;
type Motion = 'still' | 'sway' | 'dangle';
const motionGlsl = (motion: Motion) =>
  motion === 'sway' ? swayGlsl : motion === 'dangle' ? dangleGlsl : '';

/** Cel material reading its paint from vertex colours, with wind and rim light. */
function toonMaterial(
  name: string,
  ramp: THREE.Texture,
  shared: SharedUniforms,
  motion: Motion,
  emissive?: number,
) {
  const material = new THREE.MeshToonMaterial({
    gradientMap: ramp,
    vertexColors: true,
  });
  material.name = name;
  if (emissive !== undefined) {
    material.emissive.setHex(emissive);
    material.emissiveIntensity = 0;
  }
  const blossom = name === 'blossom';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = shared.time;
    shader.uniforms.rim = shared.rim;
    shader.uniforms.blossomGlow = shared.blossom;
    if (blossom)
      shader.fragmentShader =
        `uniform float blossomGlow;\n${shader.fragmentShader}`.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * blossomGlow;`,
        );
    shader.vertexShader =
      `uniform float time;\n${windGlsl}\nattribute vec4 dangle;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 swayed = transformed;${motionGlsl(motion)}transformed = swayed;`,
      );
    shader.fragmentShader =
      `uniform vec3 rim;\n${shader.fragmentShader}`.replace(
        '#include <opaque_fragment>',
        `float facing = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
      outgoingLight += rim * diffuseColor.rgb * pow(facing, 3.0);
      #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () =>
    `welcome-${motion}${blossom ? '-blossom' : ''}`;
  return material;
}

function outlineMaterial(shared: SharedUniforms, motion: Motion) {
  return new THREE.ShaderMaterial({
    name: 'outline',
    side: THREE.BackSide,
    vertexColors: true,
    uniforms: { time: shared.time, ink: shared.ink },
    vertexShader: /* glsl */ `
      attribute vec3 smoothNormal;
      attribute vec4 dangle;
      uniform float time;
      ${windGlsl}
      varying vec3 inkColor;
      void main() {
        inkColor = color;
        vec3 swayed = position;
        ${motionGlsl(motion)}
        vec4 world = modelMatrix * vec4(swayed, 1.0);
        float distance = length(world.xyz - cameraPosition);
        world.xyz += normalize(mat3(modelMatrix) * smoothNormal)
          * 0.03 * clamp(distance / 24.0, 0.5, 1.6);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform float ink;
      varying vec3 inkColor;
      void main() {
        gl_FragColor = vec4(inkColor * ink, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** Ink colour: the fill darkened and pulled towards a warm plum, never pure black. */
function inkFor(tone: Tone) {
  return new THREE.Color(palette[tone])
    .multiplyScalar(0.42)
    .lerp(new THREE.Color(0x3a2433), 0.45);
}

/** Averaged normals along shared corners close the hull at hard edges. */
function smoothNormals(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const sums = new Map<string, THREE.Vector3>();
  const key = (i: number) =>
    `${Math.round(position.getX(i) * 1e4)},${Math.round(position.getY(i) * 1e4)},${Math.round(position.getZ(i) * 1e4)}`;
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const k = key(i);
    const sum = sums.get(k) ?? new THREE.Vector3();
    sum.add(n.fromBufferAttribute(normal, i));
    sums.set(k, sum);
  }
  const smooth = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const sum = sums.get(key(i))!;
    if (sum.lengthSq() < 1e-8) sum.fromBufferAttribute(normal, i);
    sum.normalize().toArray(smooth, i * 3);
  }
  return new THREE.BufferAttribute(smooth, 3);
}

export interface PartOptions {
  rotation?: [number, number, number];
  scale?: [number, number, number];
  outline?: boolean;
  /** Keeps foliage or blossom tones fixed when resting on static surfaces. */
  still?: boolean;
  /** World-space hook and phase for pieces that swing in the breeze. */
  dangle?: [number, number, number, number];
}

type Attribute = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;

interface Piece {
  position: Attribute;
  normal: Attribute;
  index: THREE.BufferAttribute | null;
  cliffFace?: Attribute;
  matrix?: THREE.Matrix4;
  color: THREE.Color;
  dangle?: PartOptions['dangle'];
}

/** Plain typed arrays can move from the garden worker without copying. */
export interface ToonBatch {
  key: string;
  outline: boolean;
  position: Float32Array;
  normal: Float32Array;
  color: Float32Array;
  index?: Uint16Array | Uint32Array;
  dangle?: Float32Array;
  cliffFace?: Float32Array;
}

// The fast path assumes contiguous float data. Interleaved or normalized
// attributes need their stride, offset and component conversion applied.
function copyAttribute(
  source: Attribute,
  target: Float32Array,
  offset: number,
) {
  if (source instanceof THREE.BufferAttribute && !source.normalized) {
    target.set(source.array, offset);
    return;
  }
  for (let i = 0; i < source.count; i++)
    for (let j = 0; j < source.itemSize; j++)
      target[offset++] = source.getComponent(i, j);
}

// Allocate once per draw call. Repeated leaves and pine shoots share their
// source attributes until we bake each transform into its final vertex range.
function mergePieces(
  key: string,
  pieces: Piece[],
  outline: boolean,
): ToonBatch {
  const count = pieces.reduce((n, p) => n + p.position.count, 0);
  const indices = pieces.reduce((n, p) => n + (p.index?.count ?? 0), 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const index = indices
    ? count > 65535
      ? new Uint32Array(indices)
      : new Uint16Array(indices)
    : undefined;
  const dangle = pieces[0]!.dangle ? new Float32Array(count * 4) : undefined;
  const cliffFace = pieces[0]!.cliffFace
    ? new Float32Array(count * 4)
    : undefined;
  const normalMatrix = new THREE.Matrix3();
  let offset = 0,
    cursor = 0;
  for (const p of pieces) {
    const start = offset * 3,
      stop = start + p.position.count * 3;
    copyAttribute(p.position, position, start);
    copyAttribute(p.normal, normal, start);
    if (p.matrix) {
      normalMatrix.getNormalMatrix(p.matrix);
      new THREE.BufferAttribute(position.subarray(start, stop), 3).applyMatrix4(
        p.matrix,
      );
      new THREE.BufferAttribute(
        normal.subarray(start, stop),
        3,
      ).applyNormalMatrix(normalMatrix);
    }
    if (index && p.index)
      for (let i = 0; i < p.index.count; i++)
        index[cursor++] = offset + p.index.getX(i);
    if (cliffFace && p.cliffFace)
      copyAttribute(p.cliffFace, cliffFace, offset * 4);
    const end = offset + p.position.count;
    for (let i = offset; i < end; i++) p.color.toArray(color, i * 3);
    if (dangle && p.dangle)
      for (let i = offset; i < end; i++) dangle.set(p.dangle, i * 4);
    offset = end;
  }
  return { key, outline, position, normal, color, index, dangle, cliffFace };
}

export function createToonGroup(
  batches: ToonBatch[],
  shared: SharedUniforms,
  ramp: THREE.Texture,
  castShadow = true,
) {
  const root = new THREE.Group();
  for (const batch of batches) {
    const { key, outline, position, normal, color, index, dangle, cliffFace } =
      batch;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute(
      outline ? 'smoothNormal' : 'normal',
      new THREE.BufferAttribute(normal, 3),
    );
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    if (index) geometry.setIndex(new THREE.BufferAttribute(index, 1));
    if (dangle)
      geometry.setAttribute('dangle', new THREE.BufferAttribute(dangle, 4));
    if (cliffFace)
      geometry.setAttribute(
        'cliffFace',
        new THREE.BufferAttribute(cliffFace, 4),
      );
    const [motion, tone] = key.split('|') as [
      Motion,
      Tone | 'cliff' | undefined,
    ];
    const lit = tone && tone !== 'cliff' && glowing.has(tone);
    const material = outline
      ? outlineMaterial(shared, motion)
      : toonMaterial(
          tone ?? `paint-${motion}`,
          ramp,
          shared,
          motion,
          lit ? (emissiveFor[tone] ?? palette[tone]) : undefined,
        );
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = outline ? `ink-${motion}` : material.name;
    mesh.castShadow = !outline && castShadow;
    mesh.receiveShadow = !outline;
    root.add(mesh);
  }
  return root;
}

/**
 * Collects transformed primitives and merges them into a handful of meshes:
 * one painted fill and one ink hull per kind of motion, plus glowing parts.
 */
export class ToonBuilder {
  private readonly fills = new Map<string, Piece[]>();
  private readonly hulls = new Map<string, Piece[]>();
  private readonly matrix = new THREE.Matrix4();
  private readonly quaternion = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private parentMatrix?: THREE.Matrix4;

  /** Bake a model's local coordinates into the shared world-space batches. */
  withTransform(matrix: THREE.Matrix4, draw: () => void) {
    const parent = this.parentMatrix;
    this.parentMatrix = parent ? parent.clone().multiply(matrix) : matrix;
    try {
      draw();
    } finally {
      this.parentMatrix = parent;
    }
  }

  part(
    geometry: THREE.BufferGeometry,
    tone: Tone,
    x: number,
    y: number,
    z: number,
    {
      rotation = [0, 0, 0],
      scale = [1, 1, 1],
      outline = true,
      still = false,
      dangle,
    }: PartOptions = {},
  ) {
    // Keep petal fans indexed. Ink hulls and other primitives still need
    // separate triangle corners for their normals.
    const keepIndex = !outline && blossoms.has(tone);
    const piece =
      geometry.index && !keepIndex ? geometry.toNonIndexed() : geometry;
    if (!piece.getAttribute('normal')) piece.computeVertexNormals();
    this.matrix.compose(
      new THREE.Vector3(x, y, z),
      this.quaternion.setFromEuler(this.euler.set(...rotation)),
      new THREE.Vector3(...scale),
    );
    if (this.parentMatrix) this.matrix.premultiply(this.parentMatrix);
    const motion: Motion = dangle
      ? 'dangle'
      : !still && swaying.has(tone)
        ? 'sway'
        : 'still';
    const fill = piece.hasAttribute('cliffFace')
      ? 'still|cliff'
      : glowing.has(tone)
        ? `${motion}|${tone}`
        : blossoms.has(tone)
          ? `${motion}|blossom`
          : motion;
    // Outlines use rounded world-space positions to find shared corners.
    const source = outline ? piece.clone().applyMatrix4(this.matrix) : piece;
    const part: Piece = {
      position: source.getAttribute('position'),
      normal: source.getAttribute('normal'),
      index: source.index,
      cliffFace: source.getAttribute('cliffFace'),
      matrix: outline ? undefined : this.matrix.clone(),
      color: new THREE.Color(palette[tone]),
      dangle,
    };
    const key = piece.index ? fill + '|indexed' : fill;
    (this.fills.get(key) ?? this.fills.set(key, []).get(key)!).push(part);
    if (outline) {
      const hull = {
        ...part,
        normal: smoothNormals(source),
        color: inkFor(tone),
      };
      (this.hulls.get(motion) ?? this.hulls.set(motion, []).get(motion)!).push(
        hull,
      );
    }
  }

  box(
    w: number,
    h: number,
    d: number,
    tone: Tone,
    x: number,
    y: number,
    z: number,
    options?: PartOptions,
  ) {
    this.part(new THREE.BoxGeometry(w, h, d), tone, x, y, z, options);
  }

  cylinder(
    radiusBottom: number,
    radiusTop: number,
    h: number,
    tone: Tone,
    x: number,
    y: number,
    z: number,
    sides = 10,
    options?: PartOptions,
  ) {
    this.part(
      new THREE.CylinderGeometry(radiusTop, radiusBottom, h, sides),
      tone,
      x,
      y,
      z,
      options,
    );
  }

  ball(
    r: number,
    tone: Tone,
    x: number,
    y: number,
    z: number,
    scale: [number, number, number] = [1, 1, 1],
    options: PartOptions = {},
    detail = 1,
  ) {
    this.part(new THREE.IcosahedronGeometry(r, detail), tone, x, y, z, {
      ...options,
      scale,
    });
  }

  beam(
    a: THREE.Vector3Tuple,
    b: THREE.Vector3Tuple,
    r: number,
    tone: Tone,
    tip = r,
    options: PartOptions = {},
    sides = 7,
  ) {
    const start = new THREE.Vector3(...a);
    const vector = new THREE.Vector3(...b).sub(start);
    const geometry = new THREE.CylinderGeometry(tip, r, vector.length(), sides);
    geometry.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        vector.clone().normalize(),
      ),
    );
    const center = start.addScaledVector(vector, 0.5);
    this.part(geometry, tone, center.x, center.y, center.z, options);
  }

  /** Rounded rectangle slab whose top sits at `top`. */
  slab(
    w: number,
    d: number,
    h: number,
    top: number,
    tone: Tone,
    x = 0,
    z = 0,
    radius = 0.08,
    options?: PartOptions,
  ) {
    const r = Math.min(radius, w / 2 - 0.001, d / 2 - 0.001);
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2 + r, -d / 2);
    shape.lineTo(w / 2 - r, -d / 2);
    shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
    shape.lineTo(w / 2, d / 2 - r);
    shape.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
    shape.lineTo(-w / 2 + r, d / 2);
    shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
    shape.lineTo(-w / 2, -d / 2 + r);
    shape.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: h,
      bevelEnabled: false,
      curveSegments: 4,
    });
    geometry.rotateX(Math.PI / 2);
    this.part(geometry, tone, x, top, z, options);
  }

  batches() {
    const batches: ToonBatch[] = [];
    for (const [key, pieces] of this.fills)
      batches.push(mergePieces(key, pieces, false));
    for (const [key, pieces] of this.hulls)
      batches.push(mergePieces(key, pieces, true));
    this.fills.clear();
    this.hulls.clear();
    return batches;
  }

  build(
    shared: SharedUniforms,
    ramp: THREE.Texture = createRamp(),
    { castShadow = true } = {},
  ) {
    return createToonGroup(this.batches(), shared, ramp, castShadow);
  }
}

/** Deterministic noise so every visit shows the same composition. */
export function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}
