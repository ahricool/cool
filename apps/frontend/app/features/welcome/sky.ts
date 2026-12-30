import * as THREE from 'three';
import { normalizeHour, skyBearing, type Daylight } from './daylight';
import { noiseGlsl } from './water';
import { createClouds } from './clouds';
import type { SharedUniforms } from './toon';

/** Highest climb above the hall, in radians. */
const SUN_CLIMB = 0.3;
const MOON_CLIMB = 0.27;

// Measure the same angular distance on the sky and in the bloom pass.
const moonGlsl = /* glsl */ `
  uniform vec3 moon;
  uniform float moonShown;
  float moonDistance(vec3 d) {
    const float scale = 5.;
    return (1. - dot(d, moon)) / (scale * scale);
  }
`;

function skyPath(arc: number, climb: number, target: THREE.Vector3) {
  const up = Math.sin(arc * Math.PI) * climb;
  return skyBearing(arc, target)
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
    moonGlow: { value: 0 },
    haze: { value: 0 },
    night: { value: 0 },
    morning: { value: 0 },
    evening: { value: 0 },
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
        ${moonGlsl}
        uniform float sunShown;
        uniform float moonGlow;
        uniform float haze;
        uniform float night,morning,evening;
        ${noiseGlsl}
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
          // Keep the dawn horizon below the bloom threshold. Only the disc
          // and its immediate rim should catch the last of the night bloom.
          float dawn = smoothstep(0., .5, morning);
          float glow = pow(max(s, 0.0), mix(6., 54., dawn)) * smoothstep(-0.12, 0.04, sun.y);
          color += vec3(1.0, 0.72, 0.5) * glow * mix(0.12 + haze * 0.35, .055, dawn);
          if (evening+morning>.001) {
            float wisp=hazeNoise(vec2(d.x*6.+d.z*3.+time*.014,h*29.));
            float band=(1.-smoothstep(.04,.29,abs(h-.12))) * (.56+.44*wisp);
            color=mix(color,vec3(1.,.66,.29),morning*band*.36);
            color=mix(color,mix(vec3(1.,.39,.16),vec3(.96,.21,.43),wisp),evening*band*.48);
          }
          // 1 - dot is half the squared chord length. Scale only the discs,
          // leaving the halo falloff and brightness in sky coordinates.
          const float sunScale = 1.15;
          vec3 sunTint = mix(vec3(1.0, 0.66, 0.4), vec3(1.0, 0.93, 0.7),
            smoothstep(0.03, 0.22, sun.y));
          float sunDisc = 1. - smoothstep(.00020, .00028, (1. - s) / (sunScale * sunScale));
          float sunHalo = pow(max(s, 0.0), mix(900., 1900., dawn)) * mix(.35, .14, dawn);
          color = mix(color, sunTint, sunDisc * sunShown);
          color += sunTint * sunHalo * sunShown;
          if (night > 0.001) {
            // Keep a starless background for the moon as clouds pass.
            vec3 starlessSky = color;
            // Stars live on the dome itself, so ridges and clouds always hide them.
            vec3 p = d * 150.0;
            vec3 cell = floor(p);
            float n = hash(cell);
            if (n >= .94 && h > 0.) {
              vec3 star = cell + .25 + .5 * vec3(
                hash(cell + 1.3), hash(cell + 2.7), hash(cell + 4.1));
              // Each star has its own clock. A brief glint rises quickly
              // and fades back to a steady point before the next cycle.
              float period = mix(16., 36., hash(cell + 5.2));
              float phase = time / period + hash(cell + 6.7);
              float peak = .25 + .5 * hash(cell + floor(phase) + 7.4);
              float age = (fract(phase) - peak) * period;
              float glint = smoothstep(-.24, 0., age) * (1. - smoothstep(0., .54, age));
              float brightness = mix(.34, .76, hash(cell + 8.6));
              float point = 1. - smoothstep(.02 + .055 * glint, .24, length(p - star));
              color += vec3(1., .96, .86) * point * brightness * (1. + 2.4 * glint)
                * night * smoothstep(0., .1, h);
            }
            // A single short meteor at irregular intervals. Its trail
            // points back along the same great circle as the head.
            float event=floor(time/31.);
            float seed=hash(vec3(event,2.,4.));
            float age=mod(time,31.)-4.-seed*19.;
            if(age>0. && age<1.1){
              float altitude = mix(.065,.52,hash(vec3(event,7.,1.)));
              vec3 centre=normalize(vec3(seed*1.17-.93,altitude,-1.));
              vec3 tangent=normalize(cross(centre,vec3(.23+.35*seed,1.,0.)));
              float behind=(age-.5)*.34-dot(d,tangent);
              float across=abs(dot(d,cross(centre,tangent)));
              float trail=(1.-smoothstep(0.,.0012,across)) * (1.-smoothstep(0.,.115,behind))*step(0.,behind);
              float head=1.-smoothstep(.0005,.0028,length(vec2(behind,across)));
              float fade=smoothstep(0.,.18,age)*(1.-smoothstep(.61,1.1,age));
              color+=vec3(.78,.87,1.)*(.22*trail+.48*head)*night*fade*
                smoothstep(.01,.13,h)*max(0.,dot(d,centre));
            }
            // A full moon fades into the bare sky without revealing stars behind it.
            if (moonShown > 0.) {
              float m = dot(d, moon);
              float moonDist = moonDistance(d);
              float disc = 1. - smoothstep(.00016, .00020, moonDist);
              vec3 face = mix(starlessSky, vec3(.86,.82,.7), moonShown);
              color = mix(color, face, disc);
              float halo = pow(max(m, 0.0), 1500.0) * 0.18 + pow(max(m, 0.0), 120.0) * 0.05;
              color += vec3(0.75, 0.8, 1.0) * halo * moonShown;
              // Draw the broad glow behind the canopy, just like the disc.
              float edge = max(0., moonDist - .00018);
              float outerHalo = .82 * exp(-edge * 11500.) + .23 * exp(-edge * 1050.);
              color += vec3(1., .98, .94) * outerHalo * moonShown * moonGlow;
            }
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
  const ray = new THREE.Vector3();
  const edge = new THREE.Color();
  const sample = new THREE.Color();
  const glow = new THREE.Color();
  let cloudCover = 0;
  return {
    root,
    // Sample the dome's base gradient along the actual upper edge, including
    // the camera's view offset. No framebuffer readback or moving highlights.
    edgeColor(camera: THREE.PerspectiveCamera) {
      const { smoothstep, lerp } = THREE.MathUtils;
      const dawn = smoothstep(uniforms.morning.value, 0, 0.5);
      const sun = uniforms.sun.value;
      const warmth =
        smoothstep(sun.y, -0.12, 0.04) *
        lerp(0.12 + uniforms.haze.value * 0.35, 0.055, dawn);
      edge.setRGB(0, 0, 0);
      for (const x of [-0.75, 0, 0.75]) {
        ray
          .set(x, 1, 0)
          .applyMatrix4(camera.projectionMatrixInverse)
          .normalize()
          .applyQuaternion(camera.quaternion);
        sample
          .copy(uniforms.horizon.value)
          .lerp(uniforms.top.value, smoothstep(ray.y, -0.12, 0.38))
          .lerp(uniforms.mist.value, 1 - smoothstep(ray.y, -0.22, 0.02));
        const intensity = Math.max(0, ray.dot(sun)) ** lerp(6, 54, dawn);
        edge
          .add(sample)
          .add(glow.setRGB(1, 0.72, 0.5).multiplyScalar(warmth * intensity));
      }
      edge.multiplyScalar(1 / 3).lerp(clouds.shade, cloudCover * 0.2);
      return '#' + edge.getHexString();
    },
    // Keep moonlight out of the screen-wide blur without raising the
    // threshold for lanterns, windows and fireflies elsewhere.
    configureBloom(
      filter: THREE.ShaderMaterial,
      camera: THREE.PerspectiveCamera,
    ) {
      Object.assign(filter.uniforms, {
        moon: uniforms.moon,
        moonShown: uniforms.moonShown,
        cameraWorld: { value: camera.matrixWorld },
        fromClip: { value: camera.projectionMatrixInverse },
      });
      filter.fragmentShader = /* glsl */ `
        ${moonGlsl}
        uniform sampler2D tDiffuse;
        uniform float luminosityThreshold, smoothWidth;
        uniform mat4 cameraWorld, fromClip;
        varying vec2 vUv;
        void main() {
          vec4 texel = texture2D(tDiffuse, vUv);
          float bright = smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth,
                                    luminance(texel.rgb));
          vec3 ray = (fromClip * vec4(vUv * 2. - 1., 1., 1.)).xyz;
          float dist = moonDistance(normalize(mat3(cameraWorld) * ray));
          float disc = 1. - smoothstep(.00020, .00024, dist);
          // Keep the mask intact until the fading moon is below the threshold.
          float mask = disc * smoothstep(0., .5, moonShown);
          gl_FragColor = texel * bright * (1. - mask);
        }`;
    },
    setDaylight(state: Daylight) {
      cloudCover = 1 - state.clearSky;
      const clear = state.clearSky * state.day * (1 - state.haze);
      uniforms.top.value.copy(state.skyTop).lerp(clearTop, clear);
      uniforms.horizon.value.copy(state.skyHorizon).lerp(clearHorizon, clear);
      uniforms.mist.value.copy(state.skyMist);
      uniforms.haze.value = state.haze;
      uniforms.night.value = state.stars;
      uniforms.morning.value = state.morning;
      uniforms.evening.value = state.evening;
      clouds.setDaylight(state);
    },
    update(time: number, hour: number, clearSky: number, bloomStrength = 0) {
      clouds.update(time);
      uniforms.moonGlow.value = bloomStrength;
      // 0 at sunrise, 1 at sunset, then below the horizon until 2.
      const arc = ((normalizeHour(hour) - 6 + 24) % 24) / 12;
      const sun = skyPath(arc, SUN_CLIMB, uniforms.sun.value);
      const moon = skyPath((arc + 1) % 2, MOON_CLIMB, uniforms.moon.value);
      uniforms.sunShown.value =
        THREE.MathUtils.smoothstep(sun.y, 0, 0.03) * clearSky;
      uniforms.moonShown.value =
        THREE.MathUtils.smoothstep(moon.y, 0, 0.03) * clearSky;
    },
  };
}
