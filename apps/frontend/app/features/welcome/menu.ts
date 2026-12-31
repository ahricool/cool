import * as THREE from 'three';
import { daylightAt, type Daylight } from './daylight';
import { createSharedUniforms } from './toon';
import { createEmaChain } from './ema';
// import { createMenuBlossom } from './menu-blossom';

/** Screen pixels per menu unit, sized so the builder's ink hulls read as ~1.7px lines. */
const UNIT = 36;

// The overlay faces the camera. Keep its modelling light fixed and scale
// the painted colours by the change in outdoor light since clear noon.
function outdoorLight(state: Daylight, target: THREE.Color) {
  const { skyColor, sunColor, sunIntensity } = state;
  const sky = state.ambientIntensity + state.moonIntensity * state.clearSky;
  return target.setRGB(
    skyColor.r * sky + sunColor.r * sunIntensity,
    skyColor.g * sky + sunColor.g * sunIntensity,
    skyColor.b * sky + sunColor.b * sunIntensity,
  );
}

const noon = outdoorLight(daylightAt(12), new THREE.Color());
const white = new THREE.Color(0xffffff);

export function createMenuLighting(chain: THREE.Object3D) {
  const light = new THREE.Color();
  // Shared cord and bell materials appear on multiple meshes. Always start
  // from their original linear RGB, including the white matcap multiplier.
  const paints = new Map<THREE.Color, THREE.Color>();
  chain.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    for (const material of materials) {
      if (material.color instanceof THREE.Color)
        paints.set(material.color, material.color.clone());
      if (material.emissive instanceof THREE.Color)
        paints.set(material.emissive, material.emissive.clone());
    }
  });
  return (state: Daylight) => {
    outdoorLight(state, light);
    light.setRGB(light.r / noon.r, light.g / noon.g, light.b / noon.b);
    // A little neutral fill keeps the red controls legible in moonlight.
    light.lerp(white, 0.13);
    for (const [color, original] of paints)
      color.copy(original).multiply(light);
  };
}

/** The DOM controls supply the layout and handle input for the overlay. */
export function createMenuOverlay(
  host: HTMLElement,
  controls: HTMLElement,
  ramp: THREE.Texture,
) {
  const shared = createSharedUniforms();
  const chain = createEmaChain(shared, ramp);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 0.1, 100);
  camera.position.z = 40;
  const sun = new THREE.DirectionalLight(0xfff3de, 1.9);
  sun.position.set(-1, 2, 3);
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0xd9c4b3, 1.4), sun);

  const parts = [
    chain,
    // createMenuBlossom(shared, ramp),
  ];
  for (const part of parts) scene.add(part.root);

  function layout() {
    const origin = host.getBoundingClientRect();
    camera.right = origin.width / UNIT;
    camera.bottom = -origin.height / UNIT;
    camera.updateProjectionMatrix();
    for (const part of parts) part.layout(controls, origin, UNIT);
  }

  return {
    scene,
    camera,
    layout,
    setDaylight: createMenuLighting(chain.root),
    setHour: chain.setHour,
    setClockPaused: chain.setClockPaused,
    setWeather: chain.setWeather,
    update(time: number, dt: number, reduced: boolean) {
      shared.time.value = time;
      for (const part of parts) part.update(time, dt, reduced);
    },
  };
}
