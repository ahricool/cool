import * as THREE from 'three';
import { daylightAt, type Daylight } from './daylight';
import { ToonBuilder, createSharedUniforms, palette } from './toon';
import { createEmaChain } from './ema';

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

/** Sakura petal pointing up +y from its base, with the notch at the tip. */
function petalShape(length: number) {
  const w = length * 0.42;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(w * 1.25, length * 0.35, w * 0.82, length * 0.86);
  shape.quadraticCurveTo(w * 0.45, length * 1.04, 0, length * 0.86);
  shape.quadraticCurveTo(-w * 0.45, length * 1.04, -w * 0.82, length * 0.86);
  shape.quadraticCurveTo(-w * 1.25, length * 0.35, 0, 0);
  return shape;
}

/**
 * A close-up blossom: notched petals cupped slightly towards the viewer, a
 * deeper blush at their base, and a ring of stamens tipped with pollen.
 */
function blossom(b: ToonBuilder, r: number) {
  const petal = petalShape(r);
  const blush = petalShape(r * 0.42);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    // Rotated so each petal points outwards along `a`, tilted up into a cup.
    const rotation: [number, number, number] = [0.22, 0, a - Math.PI / 2];
    b.part(
      new THREE.ExtrudeGeometry(petal, {
        depth: 0.03,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 1,
        curveSegments: 8,
      }),
      'blossomLight',
      Math.cos(a) * r * 0.06,
      Math.sin(a) * r * 0.06,
      0,
      { rotation },
    );
    b.part(
      new THREE.ShapeGeometry(blush, 6),
      'blossomDeep',
      Math.cos(a) * r * 0.08,
      Math.sin(a) * r * 0.08,
      0.06,
      { rotation, outline: false },
    );
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const reach = r * (i % 2 ? 0.3 : 0.38);
    const tip: THREE.Vector3Tuple = [
      Math.cos(a) * reach,
      Math.sin(a) * reach,
      0.11,
    ];
    b.beam([0, 0, 0.07], tip, 0.008, 'blossomDeep', 0.006, {
      outline: false,
    });
    b.ball(0.022, 'gold', ...tip, [1, 1, 0.7], { outline: false });
  }
  b.ball(r * 0.1, 'shrubAmber', 0, 0, 0.08, [1, 1, 0.5], { outline: false });
}

/** The DOM controls supply the layout and handle input for the overlay. */
export function createMenuOverlay(
  host: HTMLElement,
  controls: HTMLElement,
  ramp: THREE.Texture,
) {
  const trigger = controls.querySelector('.blossom-toggle')!;
  const shared = createSharedUniforms();
  const chain = createEmaChain(shared, ramp);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 0.1, 100);
  camera.position.z = 40;
  const sun = new THREE.DirectionalLight(0xfff3de, 1.9);
  sun.position.set(-1, 2, 3);
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0xd9c4b3, 1.4), sun);

  const menuBuilder = new ToonBuilder();
  blossom(menuBuilder, 0.59);
  const menuFlower = menuBuilder.build(shared, ramp, { castShadow: false });
  const falling = 8;
  const petals = new THREE.InstancedMesh(
    new THREE.ShapeGeometry(petalShape(0.19), 6),
    new THREE.MeshToonMaterial({
      color: palette.blossom,
      gradientMap: ramp,
      side: THREE.DoubleSide,
      // Keeps the shaded side pink as they tumble.
      emissive: palette.blossomLight,
      emissiveIntensity: 0.3,
    }),
    falling,
  );
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  petals.frustumCulled = false;
  scene.add(menuFlower, petals, chain.root);
  const dummy = new THREE.Object3D();

  function layout() {
    const origin = host.getBoundingClientRect();
    const button = trigger.getBoundingClientRect();
    camera.right = origin.width / UNIT;
    camera.bottom = -origin.height / UNIT;
    camera.updateProjectionMatrix();
    menuFlower.position.set(
      (button.left + button.width / 2 - origin.left) / UNIT,
      -(button.top + button.height / 2 - origin.top) / UNIT,
      3,
    );
    chain.layout(controls.querySelector('.scene-menu'), origin, UNIT);
  }

  return {
    scene,
    camera,
    layout,
    // Keep the blossom toggle and its falling petals at their original brightness.
    setDaylight: createMenuLighting(chain.root),
    setHour: chain.setHour,
    setWeather: chain.setWeather,
    update(time: number, dt: number, reduced: boolean) {
      chain.update(time, dt, reduced);
      shared.time.value = time;
      menuFlower.rotation.z = -time * 0.5;
      const { x, y } = menuFlower.position;
      for (let i = 0; i < falling; i++) {
        const seed = i * 12.9898;
        const period = 3.6 + (i % 3) * 0.72;
        const progress = (time / period + i * 0.618) % 1;
        const fade = Math.min(1, progress * 8, (1 - progress) * 3);
        dummy.position.set(
          x +
            Math.cos(seed) * 0.36 -
            progress * 0.9 +
            Math.sin(time * 1.45 + seed) * 0.26,
          y - 0.19 - progress * 1.86,
          0.5,
        );
        dummy.rotation.set(
          0.74 * Math.sin(time * 1.7 + seed),
          time * 1.2 + i,
          time * 0.8 + seed * 0.5,
        );
        dummy.scale.setScalar(fade * (1 + (i % 3) * 0.16));
        dummy.updateMatrix();
        petals.setMatrixAt(i, dummy.matrix);
      }
      petals.instanceMatrix.needsUpdate = true;
    },
  };
}
