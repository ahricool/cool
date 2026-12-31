import * as THREE from 'three';
import { lanterns } from './layout';

export const normalizeHour = (hour: number) =>
  Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 10.5;

const color = (hex: number) => new THREE.Color(hex);

const overcast = color(0x9aa6b8);

// Horizontal sweep from the left ridge to the right, relative to the default view.
const back = new THREE.Vector3(-0.35, 0, -0.94);
const right = new THREE.Vector3(0.94, 0, -0.35);
export function skyBearing(arc: number, target: THREE.Vector3) {
  const across = (arc - 0.5) * 0.95 * 2;
  return target
    .copy(back)
    .multiplyScalar(Math.cos(across))
    .addScaledVector(right, Math.sin(across));
}

/**
 * Periodic solar cycle tuned for cel shading: lit faces stay near their painted
 * colour, shade comes from a cool sky light, and night is a readable blue.
 * `wet` (0 to 1) veils it for rain: an overcast sky, a much dimmer sun and
 * no cast shadows.
 */
export function daylightAt(hour: number, wet = 0) {
  const h = normalizeHour(hour);
  const angle = ((h - 6) / 24) * Math.PI * 2;
  const altitude = Math.sin(angle);
  const day = THREE.MathUtils.smoothstep(altitude, -0.12, 0.3);
  const noon = THREE.MathUtils.smoothstep(altitude, 0.05, 0.75);
  const twilight = (1 - noon) * day;
  // Peaks at sunrise and sunset so dusk gets its own colours instead of grey midpoints.
  const dusk = Math.min(1, twilight * 3.2);
  const veil = wet * day;
  const smooth = THREE.MathUtils.smoothstep;
  const morning = (h < 12 ? dusk : 0) * (1 - wet);
  const evening = (h >= 12 ? dusk : 0) * (1 - wet);
  const afternoon =
    smooth(h, 11.7, 13.2) * (1 - smooth(h, 16.1, 17.5)) * (1 - wet);
  return {
    day,
    morning,
    afternoon,
    evening,
    /** Rain clouds hide the sun and moon discs. */
    clearSky: 1 - wet,
    sunPosition: new THREE.Vector3(
      -Math.cos(angle) * 13,
      Math.max(0.5, altitude * 15),
      7,
    ),
    sunColor: color(0xffa463)
      .lerp(color(0xfff3de), noon)
      .lerp(color(0xffdf9a), morning * 0.76),
    sunIntensity: day * (1.15 + noon * 0.5) * (1 - wet * 0.65),
    /** Cast shadows fade out as the clouds close in. */
    shadowStrength: 1 - wet,
    // Keep moonlit surfaces less saturated than the sky behind them.
    skyColor: color(0x8290b2)
      .lerp(color(0xc3d3ff), day)
      .lerp(color(0xf2b9cf), dusk * 0.8)
      .lerp(color(0xffe5bc), morning * 0.73)
      .lerp(overcast, veil * 0.3),
    groundColor: color(0x594655).lerp(color(0xd9c4b3), day),
    ambientIntensity: 1.15 + day * 0.4,
    moonIntensity: (1 - day) * 0.75,
    // Match the disc's bearing, but lift the light above the roofs so their
    // shadows stay short. The night arc runs from 18:00 through midnight to 06:00.
    moonPosition: skyBearing(
      (h < 12 ? h + 6 : h - 18) / 12,
      new THREE.Vector3(),
    )
      .multiplyScalar(10)
      .setY(10 + 4 * Math.max(0, -altitude)),
    moonShadowStrength: 0.48 * smooth(-altitude, 0.08, 0.36) * (1 - wet),
    lampIntensity: (1 - day) * 2.4,
    // Clear blue daylight cools the distant ridges. Dusk warms the horizon.
    skyTop: color(0x0d1a32)
      .lerp(color(0x468fde), day)
      .lerp(color(0x6d76d0), dusk * 0.75)
      .lerp(overcast, veil * 0.55),
    skyHorizon: color(0x173456)
      .lerp(color(0x91e2fa), day)
      .lerp(color(0xffa58c), dusk)
      .lerp(color(0xffde9d), morning * 0.86)
      .lerp(color(0xff907e), evening * 0.62)
      .lerp(color(0xc9d0da), veil * 0.5),
    skyMist: color(0x35445e)
      .lerp(color(0xbbe7f4), day)
      .lerp(color(0xff9fb0), dusk * 0.85)
      .lerp(color(0xffe8cb), morning * 0.85)
      .lerp(color(0xc8c6d2), veil * 0.6),
    /** Faint self-light on blossoms once the sun is down. */
    blossomGlow: (1 - day) * 0.24,
    haze: dusk * (1 - wet * 0.6),
    stars: (1 - THREE.MathUtils.smoothstep(altitude, -0.3, 0.02)) * (1 - wet),
    ink: 0.55 + day * 0.45,
    motes: 0.35 + (1 - day) * 0.65,
    /** The full swarm appears after dusk and shelters from the rain. */
    fireflies: (1 - THREE.MathUtils.smoothstep(day, 0.02, 0.35)) * (1 - wet),
  };
}
export type Daylight = ReturnType<typeof daylightAt>;

/** Rebuild the depth map after the active light has moved this far. */
const shadowMove = 0.08 ** 2;

export function createDaylight(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  shadowMapSize = 1024,
) {
  const sun = new THREE.DirectionalLight();
  // Include both peaks and the valley floor in the same sunlight as the
  // courtyard. Keep enough texels on the shrine for small eaves and posts.
  sun.shadow.mapSize.set(shadowMapSize * 2, shadowMapSize * 2);
  Object.assign(sun.shadow.camera, {
    left: -22,
    right: 32,
    top: 25,
    bottom: -45,
    near: -28,
    far: 72,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.00014;
  const sky = new THREE.HemisphereLight();
  const moon = new THREE.DirectionalLight(0xbfc9e4, 0);
  // Only one light casts at a time, so both can reuse the same depth map.
  moon.shadow = sun.shadow;
  // The stone cap sits just above the flame. A shallow falloff keeps
  // the underside and lattice from blooming into a single white patch.
  const lampStrength = 0.32;
  const lamps = lanterns.map(({ x, y, z }) => {
    const light = new THREE.PointLight(0xffb45e, 0, 3.1, 0.55);
    light.position.set(x, y, z);
    return light;
  });
  scene.add(sun, sky, moon, ...lamps);
  let state = daylightAt(10.5);
  const lastShadowPosition = new THREE.Vector3();
  let lastCaster: THREE.DirectionalLight | undefined;
  let lastShadowFrame = -Infinity;
  let casterChanged = false;
  let deferred = false;
  return {
    get state() {
      return state;
    },
    setHour(hour: number, wet = 0) {
      state = daylightAt(hour, wet);
      sun.position.copy(state.sunPosition);
      sun.color.copy(state.sunColor);
      // Three.js specializes programs by light and shadow counts. Keep two
      // directional lights, four lanterns and one shadow slot through dusk,
      // even when rain or twilight suppresses the actual shadow.
      sun.intensity = state.sunIntensity > 0.02 ? state.sunIntensity : 0;
      sky.color.copy(state.skyColor);
      sky.groundColor.copy(state.groundColor);
      sky.intensity = state.ambientIntensity;
      moon.position.copy(state.moonPosition);
      moon.intensity = state.moonIntensity > 0.02 ? state.moonIntensity : 0;
      const sunlight =
        sun.intensity > 0 && state.day > 0.04 && state.shadowStrength > 0.02;
      moon.castShadow = !sunlight && state.moonShadowStrength > 0.005;
      sun.castShadow = !moon.castShadow;
      const caster = sunlight ? sun : moon.castShadow ? moon : undefined;
      casterChanged = caster !== lastCaster;
      if (caster) {
        caster.shadow.intensity =
          caster === moon ? state.moonShadowStrength : state.shadowStrength;
        caster.shadow.radius = caster === moon ? 1.8 : 1.45;
        if (
          casterChanged ||
          lastShadowPosition.distanceToSquared(caster.position) > shadowMove
        ) {
          renderer.shadowMap.needsUpdate = true;
          lastShadowPosition.copy(caster.position);
        }
      } else {
        sun.shadow.intensity = 0;
        // A first frame under cloud still needs a valid depth texture.
        if (!sun.shadow.map) renderer.shadowMap.needsUpdate = true;
      }
      lastCaster = caster;
      const intensity =
        state.lampIntensity > 0.02 ? state.lampIntensity * lampStrength : 0;
      for (const lamp of lamps) lamp.intensity = intensity;
    },
    // Called after both lighting and character motion have requested updates.
    // Use wall time here: reduced motion freezes the scene's animation clock.
    prepareShadow(now: number, dragging: boolean) {
      const shadow = renderer.shadowMap;
      const requested = shadow.needsUpdate || deferred;
      deferred =
        requested && dragging && !casterChanged && now - lastShadowFrame < 100;
      shadow.needsUpdate = requested && !deferred;
      if (shadow.needsUpdate) lastShadowFrame = now;
      casterChanged = false;
      return deferred;
    },
    /** Candle-like flicker for the lantern lights. */
    flicker(time: number) {
      if (state.lampIntensity <= 0.02) return;
      lamps.forEach((light, i) => {
        light.intensity =
          state.lampIntensity *
          lampStrength *
          (0.9 +
            Math.sin(time * 7.3 + i * 2.1) * 0.05 +
            Math.sin(time * 13.7 + i) * 0.05);
      });
    },
    dispose() {
      sun.shadow.dispose();
    },
  };
}
