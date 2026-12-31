import * as THREE from 'three';
import type { Daylight } from './daylight';
import { seeded, type SharedUniforms } from './toon';

function cloudPatches(scale = 1) {
  const positions: number[] = [];
  const profile: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  const kinds: number[] = [];
  function add(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    level: number,
    phase: number,
    kind: 'drifting' | 'fixed' | 'head' = 'drifting',
  ) {
    const start = positions.length / 3;
    for (let j = 0; j < 4; j++) {
      positions.push(x * scale, y * scale, z * scale);
      profile.push(rx * scale, ry * scale, level, phase);
      kinds.push(kind === 'drifting' ? 0 : kind === 'fixed' ? 1 : 2);
    }
    uv.push(-1, -1, 1, -1, 1, 1, -1, 1);
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  function build() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geo.setAttribute('profile', new THREE.Float32BufferAttribute(profile, 4));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('kind', new THREE.Float32BufferAttribute(kinds, 1));
    geo.setIndex(indices);
    return geo;
  }

  return { add, build };
}

// A stationary cumulus with a pair of pointed ears above the far ridge.
function catCloud(scale: number) {
  const patches = cloudPatches(scale);
  const random = seeded(489);
  function tuft(x: number, y: number, rx: number, ry: number, level: number) {
    patches.add(x, y, 0, rx, ry, level, random() * 200, 'fixed');
  }
  tuft(-1, -10, 21, 7, 0.25);
  tuft(0, -6, 10, 9, 0.47);
  tuft(-9, -8, 7, 6, 0.38);
  tuft(8, -9, 8, 6, 0.32);
  patches.add(0, 0, 0, 11, 8.4, 0.9, 37, 'head');
  tuft(-3.5, -6.4, 6, 4.2, 0.55);
  tuft(4, -7, 5, 4, 0.45);
  tuft(-7, -7, 5, 4, 0.44);
  tuft(1, -9, 8, 5, 0.32);
  const geometry = patches.build();
  // The shader expands each centre into a patch beyond its CPU bounds.
  geometry.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(0, -6 * scale, 0),
    32 * scale,
  );
  return geometry;
}

// Build each bank back to front. Each billow has a world-space centre for
// parallax and a camera-facing patch for the soft, irregular silhouette.
function cloudLayer(
  random: () => number,
  count: number,
  radius: number,
  altitude: number,
  relief: number,
  mobile: boolean,
) {
  const patches = cloudPatches();
  const tau = Math.PI * 2;
  const high = altitude > 0;
  for (let i = 0; i < count; i++) {
    const angle = (tau * (i + random() * 0.72)) / count + 0.08;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const distance = radius + random() * 9;
    const y = altitude + (random() - 0.5) * 8;
    const width = 11 + random() * 10;
    const height = width * relief * (0.75 + random() * 0.55);
    const shape = seeded(Math.floor(random() * 1e7) + 1);
    const peak = shape() * 0.68 - 0.34;
    function puff(x: number, h: number, depth: number, rx: number, ry: number) {
      const along = width * x;
      const across = distance - width * depth;
      patches.add(
        c * across - s * along,
        y + height * h,
        s * across + c * along,
        width * rx,
        height * ry,
        high ? 0.72 : h,
        shape() * 200,
      );
    }

    // Small, compact high clouds with continuous lobes rather than thin trails.
    if (high) {
      puff(0, 0, 0, 0.76, 0.25);
      puff(peak * 0.64, 0.18, 0.03, 0.38, 0.36);
      puff(-0.38, 0.08, 0.05, 0.27, 0.24);
      puff(0.39, 0.08, 0.06, 0.29, 0.21);
      continue;
    }

    puff(0, 0.1, -0.12, 1.13, 0.4);
    puff(peak, 0.48, -0.08, 0.47, 0.62);
    for (const side of [-1, 1]) {
      const span = 1 - side * peak;
      puff(peak + side * 0.16, 0.68 + shape() * 0.12, 0, 0.27, 0.32);
      puff(
        peak + side * span * 0.41,
        0.32,
        0.02,
        span * 0.39,
        0.25 + shape() * 0.27,
      );
      puff(
        peak + side * span * 0.73,
        0.16,
        0.04,
        span * 0.32,
        0.2 + shape() * 0.14,
      );
      puff(side * 0.97, 0.09, 0.08, 0.2, 0.15);
    }
    // Smaller overlapping tufts catch the light across the face of the tower.
    const tufts = mobile ? 8 : 14;
    for (let j = 0; j < tufts; j++) {
      const x = (shape() - 0.5) * 1.9;
      const size = 0.09 + shape() * 0.16;
      const h =
        (1 - j / tufts) * Math.max(0.18, 0.65 - Math.abs(peak - x) * 0.57);
      puff(x, h, 0.12 + (0.2 * j) / tufts, size, size * 1.1);
    }
  }
  return patches.build();
}

function cloudNoise() {
  const random = seeded(823);
  const data = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < data.length; i++) data[i] = random() * 256;
  const texture = new THREE.DataTexture(data, 256, 256);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const daylight = [0x59a8e8, 0xeaffff];
const twilight = [0xa58abf, 0xffe4be];
const moonlight = [0x172f4b, 0x50769a];
const overcast = [0x7688a8, 0xc5d4e2];

export function createClouds(shared: SharedUniforms, mobile: boolean) {
  const root = new THREE.Group();
  root.name = 'clouds';
  const shade = new THREE.Color(),
    light = new THREE.Color();
  const direction = new THREE.Vector3();
  const noise = cloudNoise();
  const material = new THREE.ShaderMaterial({
    name: 'cloud',
    uniforms: {
      shade: { value: shade },
      light: { value: light },
      keyLight: { value: direction },
      cloudNoise: { value: noise },
      time: shared.time,
    },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float time;
      uniform vec3 keyLight;
      attribute vec4 profile;
      attribute float kind;
      varying vec2 local;
      varying vec2 sun;
      varying vec4 form;
      void main() {
        vec4 center = modelViewMatrix * vec4(position, 1.);
        if (kind == 0.) center.y += .32 * sin(time * .14 + profile.w);
        form = vec4(profile.z, profile.w, smoothstep(32., 51., length(center.xyz)), kind);
        local = uv * 1.32;
        sun = (mat3(viewMatrix) * keyLight).xy;
        center.xy += local * profile.xy;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 shade;
      uniform vec3 light;
      uniform sampler2D cloudNoise;
      varying vec2 local;
      varying vec2 sun;
      varying vec4 form;
      void main() {
        // Layer noise at different scales to erode the outline and dapple the light.
        bool head = form.w > 1.5;
        vec2 p = local * (head ? .026 : .012) + vec2(form.y, form.y * .73);
        vec3 detail = texture2D(cloudNoise, p).rgb - .5;
        detail += .55 * (texture2D(cloudNoise, p * 2.21).rgb - .5);
        detail += .31 * (texture2D(cloudNoise, p * 5.32).rgb - .5);
        detail += .17 * (texture2D(cloudNoise, p * 12.4).rgb - .5);
        detail += .09 * (texture2D(cloudNoise, p * 28.5).rgb - .5);
        vec2 q = local + detail.xy * .26;
        float edge = 1. - length(q) + .16 * detail.z;
        if (head) {
          // Tilt just the head clockwise in view space. Account for the
          // rectangular patch so the cheek keeps its round silhouette.
          q = local + .08 * detail.xy;
          const float tilt = radians(8.);
          const vec2 aspect = vec2(11., 8.4);
          q = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * (q * aspect) / aspect;
          float farSide = smoothstep(-.3, .3, q.x);
          float cheek = 1. - length(vec2(q.x, (q.y + .13) / .84));
          float drop = mix(1.07, 1.01, farSide) - q.y;
          float x = abs(q.x) - mix(.73, .65, farSide);
          float ear = min(.23 * drop - x, mix(.95, .83, farSide) * drop + x);
          edge = max(cheek, min(ear, q.y - .12)) + .06 * detail.z;
        }
        float top = smoothstep(-.7, .6, q.y + .45 * detail.x);
        float density = smoothstep(-.035, mix(.7, .075, top), edge);
        if (head) density = smoothstep(-.028, mix(.22, .05, top), edge);
        float altitude = smoothstep(-.15, .9, form.x + .32 * local.y);
        // Let mist show through the base while holding a bright lip at the crest.
        float alpha = density * form.z * mix(.25, .92, altitude) * mix(.42, 1., top);
        float facing = dot(q, sun * .55 + vec2(0., .42));
        float lit = smoothstep(-.3, .9, facing + .32 * detail.z + .15 * detail.x);
        float lining = (1. - smoothstep(.0, .2, edge)) * lit;
        float tone = .02 + .30 * altitude + .50 * lit + .18 * lining;
        vec3 color = mix(shade, light, tone);
        gl_FragColor = vec4(color, alpha);
        #include <colorspace_fragment>
      }`,
  });
  material.addEventListener('dispose', () => noise.dispose());
  const random = seeded(77);
  const banks = new THREE.Mesh(
    cloudLayer(random, 9, 53, -15, 0.42, mobile),
    material,
  );
  const cumulus = new THREE.Mesh(
    // Start with a gap between the two tallest banks around the cat ears.
    cloudLayer(random, 8, 73, -7.2, 0.81, mobile).rotateY(0.36),
    material,
  );
  const high = new THREE.Mesh(
    cloudLayer(random, 6, 86, 37, 0.84, mobile),
    material,
  );
  const cat = new THREE.Mesh(catCloud(2), material);
  cat.name = 'cat-cloud';
  cat.position.set(-3, -0.6, -100);
  cat.renderOrder = -4;
  // Each mesh encircles the camera. Its bounding centre cannot tell which
  // bank is farther away when sorting transparent layers during an orbit.
  high.renderOrder = -3;
  cumulus.renderOrder = -2;
  banks.renderOrder = -1;
  root.add(cat, high, cumulus, banks);
  const tint = new THREE.Color();
  return {
    root,
    shade,
    setDaylight(state: Daylight) {
      const cloudCover = 1 - state.clearSky;
      for (const [i, color] of [shade, light].entries()) {
        color
          .setHex(daylight[i]!)
          .lerp(tint.setHex(twilight[i]!), state.haze)
          .lerp(tint.setHex(overcast[i]!), cloudCover)
          .lerp(
            tint.setHex(moonlight[i]!).multiplyScalar(1 - 0.36 * cloudCover),
            1 - state.day,
          );
      }
      // Crossfade the lit edges through twilight as the moon takes over.
      direction
        .copy(state.moonPosition)
        .lerp(state.sunPosition, state.day)
        .normalize();
    },
    update(time: number) {
      high.rotation.y = time * 0.0018;
      cumulus.rotation.y = time * 0.0032;
      banks.rotation.y = time * 0.0045;
    },
  };
}
