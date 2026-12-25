import * as THREE from 'three';
import { normalizeHour, type Daylight } from './daylight';
import { createClouds } from './clouds';
import type { SharedUniforms } from './toon';

/**
 * The sun and moon cross the backdrop the default camera looks at: up from
 * behind the left ridges, low over the hall, down behind the right ridges,
 * moving left to right like the sunlight. `back` points away from the
 * camera across the mountain and `right` along the screen.
 */
const back = new THREE.Vector3(-0.35, 0, -0.94);
const right = new THREE.Vector3(0.94, 0, -0.35);
/** Half the sweep either side of the hall, and the highest climb, in radians. */
const SWEEP = 0.95;
const CLIMB = 0.3;
function skyPath(arc: number, target: THREE.Vector3) {
  const across = (arc - 0.5) * SWEEP * 2;
  const up = Math.sin(arc * Math.PI) * CLIMB;
  return target
    .copy(back)
    .multiplyScalar(Math.cos(across))
    .addScaledVector(right, Math.sin(across))
    .multiplyScalar(Math.cos(up))
    .setY(Math.sin(up))
    .normalize();
}
/** Three-band dome with moon and stars, and slow high clouds. */
export function createSky(shared: SharedUniforms, mobile: boolean) {
  const root = new THREE.Group();
  root.name = 'welcome-sky';
  const uniforms = {
    top: { value: new THREE.Color() },
    horizon: { value: new THREE.Color() },
    mist: { value: new THREE.Color() },
    sun: { value: new THREE.Vector3(0, 1, 0) },
    moon: { value: new THREE.Vector3(0, 1, 0) },
    /** How much of each disc shows: 0 below the horizon or behind rain. */
    sunShown: { value: 0 },
    moonShown: { value: 0 },
    haze: { value: 0 },
    night: { value: 0 },
    time: shared.time,
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(80, 32, 16),
    new THREE.ShaderMaterial({
      name: 'sky',
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: /* glsl */ `
        varying vec3 direction;
        void main() {
          direction = normalize(position);
          gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 top;
        uniform vec3 horizon;
        uniform vec3 mist;
        uniform vec3 sun;
        uniform vec3 moon;
        uniform float sunShown;
        uniform float moonShown;
        uniform float haze;
        uniform float night;
        uniform float time;
        varying vec3 direction;
        float hash(vec3 p) {
          return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
        }
        void main() {
          vec3 d = normalize(direction);
          float h = d.y;
          // Blue fades to warm pink mist over the valley.
          vec3 color = mix(horizon, top, smoothstep(-0.12, 0.38, h));
          color = mix(mist, color, smoothstep(-0.22, 0.02, h));
          // Warm sky round the sun, lingering a while after it sets.
          float s = dot(d, sun);
          float glow = pow(max(s, 0.0), 6.0) * smoothstep(-0.12, 0.04, sun.y);
          color += vec3(1.0, 0.72, 0.5) * glow * (0.12 + haze * 0.35);
          // The sun's disc, a little larger than the moon's, warmer when low.
          vec3 sunTint = mix(vec3(1.0, 0.66, 0.4), vec3(1.0, 0.93, 0.7),
            smoothstep(0.03, 0.22, sun.y));
          float sunDisc = smoothstep(0.99972, 0.9998, s);
          float sunHalo = pow(max(s, 0.0), 900.0) * 0.35;
          color = mix(color, sunTint, sunDisc * sunShown);
          color += sunTint * sunHalo * sunShown;
          if (night > 0.001) {
            // Stars live on the dome itself, so ridges and clouds always hide them.
            vec3 p = d * 150.0;
            vec3 cell = floor(p);
            float n = hash(cell);
            vec3 star = cell + 0.25 + 0.5 * vec3(
              hash(cell + 1.3), hash(cell + 2.7), hash(cell + 4.1));
            float twinkle = 0.65 + 0.35 * sin(time * (1.5 + n * 2.0) + n * 80.0);
            float lit = step(0.94, n) * smoothstep(0.24, 0.02, length(p - star));
            color += vec3(1.0, 0.96, 0.86) * lit * twinkle * night
              * smoothstep(0.0, 0.1, h);
            // A pale full moon with a soft halo.
            float m = dot(d, moon);
            float disc = smoothstep(0.99978, 0.99986, m);
            float halo = pow(max(m, 0.0), 1500.0) * 0.18 + pow(max(m, 0.0), 120.0) * 0.05;
            color = mix(color, vec3(0.86, 0.82, 0.7), disc * moonShown);
            color += vec3(0.75, 0.8, 1.0) * halo * moonShown;
          }
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  root.add(dome);

  const clearTop = new THREE.Color(0x217ac9);
  const clearHorizon = new THREE.Color(0x4db6ed);
  const clouds = createClouds(shared, mobile);
  root.add(clouds.root);

  return {
    root,
    setDaylight(state: Daylight) {
      const clear = state.clearSky * state.day * (1 - state.haze);
      uniforms.top.value.copy(state.skyTop).lerp(clearTop, clear);
      uniforms.horizon.value.copy(state.skyHorizon).lerp(clearHorizon, clear);
      uniforms.mist.value.copy(state.skyMist);
      uniforms.haze.value = state.haze;
      uniforms.night.value = state.stars;
      clouds.setDaylight(state);
    },
    update(time: number, hour: number, clearSky: number) {
      clouds.update(time);
      // 0 at sunrise, 1 at sunset, then below the horizon until 2.
      const arc = ((normalizeHour(hour) - 6 + 24) % 24) / 12;
      const sun = skyPath(arc, uniforms.sun.value);
      const moon = skyPath((arc + 1) % 2, uniforms.moon.value);
      uniforms.sunShown.value =
        THREE.MathUtils.smoothstep(sun.y, 0, 0.03) * clearSky;
      uniforms.moonShown.value =
        THREE.MathUtils.smoothstep(moon.y, 0, 0.03) * clearSky;
    },
  };
}
