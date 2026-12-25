import * as THREE from 'three';
import { brush, flower } from './groundcover';
import { plungePool, poolRadius, type Pool } from './stream';
import { spring } from './summit';
import { seeded, type ToonBuilder } from './toon';

// All pools see sky, rock and waterfalls. Only the spring needs the garden.
// Keep the water itself out of its own render target.
const gardenLayer = 2;
export function createPondReflections(mobile: boolean) {
  const mirror = new THREE.PerspectiveCamera();
  mirror.layers.set(1);
  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  const gardenView = new THREE.Matrix4();
  let gardenTime = -1;
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0));
  const clip = [plane];
  const pools: {
    summit: boolean;
    y: number;
    bounds: THREE.Box3;
    target: THREE.WebGLRenderTarget;
    enabled: { value: boolean };
  }[] = [];
  return {
    register(basin: Pool | typeof spring, material: THREE.Material) {
      const { x, y, z } = basin;
      const r = 'r' in basin ? basin.r : Math.max(basin.rx, basin.rz);
      const bounds = new THREE.Box3().setFromCenterAndSize(
        new THREE.Vector3(x, y, z),
        new THREE.Vector3(r * 2.65, 0.1, r * 2.65),
      );
      const size =
        basin === plungePool ? (mobile ? 224 : 384) : mobile ? 128 : 256;
      const target = new THREE.WebGLRenderTarget(size, size);
      const enabled = { value: false };
      pools.push({ summit: basin === spring, y, bounds, target, enabled });
      material.addEventListener('dispose', () => target.dispose());
      return {
        petalDensity: { value: basin === spring ? 1.85 : 1 },
        pondMirror: { value: target.texture },
        mirrorEnabled: enabled,
      };
    },
    include(object: THREE.Object3D) {
      object.traverse((child) => child.layers.enable(1));
    },
    includeGarden(garden: THREE.Group) {
      // The fill batches contain the trunks and wind-driven foliage. Skip ink.
      for (const mesh of garden.children)
        if (
          mesh instanceof THREE.Mesh &&
          mesh.material instanceof THREE.MeshToonMaterial
        )
          mesh.layers.enable(gardenLayer);
    },
    render(
      renderer: THREE.WebGLRenderer,
      scene: THREE.Scene,
      camera: THREE.PerspectiveCamera,
      time?: number,
    ) {
      camera.updateMatrixWorld();
      projection.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
      frustum.setFromProjectionMatrix(projection);
      let visible = false;
      for (const { y, bounds, enabled } of pools) {
        enabled.value = camera.position.y > y && frustum.intersectsBox(bounds);
        visible ||= enabled.value;
      }
      if (!visible) return;
      // Reflect both camera and image up, keeping the view right-handed.
      mirror.position.copy(camera.position);
      const q = camera.quaternion;
      mirror.quaternion.set(-q.x, q.y, -q.z, q.w);
      mirror.projectionMatrix.copy(camera.projectionMatrix);
      mirror.projectionMatrix.elements[9] *= -1;
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
      const previous = renderer.getRenderTarget();
      const clipping = renderer.clippingPlanes;
      const shadows = renderer.shadowMap.enabled;
      try {
        // The first reflection can precede creation of the sun's shadow map.
        // Leave shadow rendering and sampling to the main camera.
        renderer.shadowMap.enabled = false;
        renderer.clippingPlanes = clip;
        for (const { summit, y, target, enabled } of pools) {
          if (!enabled.value) continue;
          if (summit) {
            // Reuse the dense canopy for a few frames at rest. Camera moves
            // and on-demand renders always get a fresh reflection.
            if (
              time !== undefined &&
              time - gardenTime < 0.1 &&
              gardenView.equals(projection)
            )
              continue;
            gardenTime = time ?? -1;
            gardenView.copy(projection);
            mirror.layers.enable(gardenLayer);
          } else mirror.layers.disable(gardenLayer);
          // Hide the rock below this pool from its submerged camera.
          plane.constant = -y;
          mirror.position.y = 2 * y - camera.position.y;
          renderer.setRenderTarget(target);
          renderer.render(scene, mirror);
        }
      } finally {
        renderer.clippingPlanes = clipping;
        renderer.setRenderTarget(previous);
        renderer.shadowMap.enabled = shadows;
      }
    },
  };
}

export const pondGlsl = /* glsl */ `
  uniform sampler2D pondMirror;
  uniform float petalDensity;
  uniform bool mirrorEnabled;
  varying vec4 pondClip;
  vec3 stillWater(vec3 lit, vec2 p) {
    float t = flowTime;
    vec2 drift = vec2(hazeNoise(p * vec2(1.7,4.8) + vec2(.17,-.32)*t),
                      hazeNoise(p * vec2(2.4,6.1) + vec2(-.26,.16)*t)) - .5;
    // The two wind directions break the reflection into short moving glints.
    float glint = smoothstep(.34,.5,drift.y + .28*drift.x);
    if (mirrorEnabled) {
      vec2 uv = .5 + .5 * pondClip.xy/pondClip.w * vec2(1.,-1.);
      uv += drift * vec2(.009,.023);
      vec3 reflection = texture2D(pondMirror, clamp(uv,.002,.998)).rgb;
      float view = abs(normalize(cameraPosition-waterPoint).y);
      float grazing = pow(1.-view, 2.);
      float fresnel = impact.w > 0. ? .32 + .4 * grazing : .43 + .35 * grazing;
      float shore = 1.-smoothstep(.75,1.,length(coord));
      float calm = impact.w > 0. ? smoothstep(.36,1.55,length(waterPoint.xz-impact.xz)) : 1.;
      lit = mix(lit,reflection, fresnel * (.38 + .62 * shore) * calm);
    }
    lit += (.034*glint) * (1.-blossomGlow*3.);
    // Wind carries a handful of petals back and forth, mostly near the banks.
    float scale = min(1., min(originPool.z,originPool.w) / ${plungePool.r});
    vec2 grid = p * petalDensity / (1.25*sqrt(scale)) + originPool.xy + .14 * vec2(sin(t*.29+p.y),cos(t*.21+p.x));
    vec2 cell = floor(grid);
    float seed = hazeHash(cell+18.);
    vec2 local = fract(grid) - .28 - .44 * vec2(hazeHash(cell),hazeHash(cell-3.));
    float a = seed*32. + .6*sin(t*.44+seed*8.);
    float petal = length(mat2(cos(a),sin(a),-sin(a),cos(a))*local * vec2(1.,1.8));
    float edge = max(.006, fwidth(petal)*.55);
    float radius=.047*petalDensity;
    float mask = (1.-smoothstep(radius-edge,radius+edge,petal))*min(1.,1.3*radius/edge);
    mask *= step(.72-.14*(petalDensity-1.),seed) * smoothstep(.22,.57,length(coord)) * (1.-smoothstep(.86,.96,length(coord)));
    return mix(lit, vec3(1.,.54,.69)*(1.-blossomGlow*3.3),mask);
  }
`;

// Cut a sloping top and vary the footprint instead of lining the bank
// with spheres. A low, irregular moss cap follows the same stone profile.
export function bankStone(
  b: ToonBuilder,
  x: number,
  y: number,
  z: number,
  r: number,
  a: number,
  moss = false,
) {
  const random = seeded(Math.abs(Math.round(14593 * x + 9721 * z)) + 1);
  const rx = r * (0.94 + random() * 0.65),
    ry = r * (0.55 + random() * 0.52),
    rz = r * (0.76 + random() * 0.34);
  const slope = 0.09 + random() * 0.34;
  const rock = new THREE.IcosahedronGeometry(1, r > 0.16 ? 1 : 0);
  const pos = rock.getAttribute('position');
  const mossTop: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i),
      v = pos.getY(i),
      w = pos.getZ(i);
    const bulge = 1 + 0.13 * Math.sin(4 * u + 2 * w + a) + 0.09 * w;
    pos.setXYZ(
      i,
      rx * (u * bulge + v * 0.17),
      ry * Math.min(0.72 + slope * u + 0.12 * w, v),
      rz * w * bulge,
    );
    if (
      moss &&
      i % 3 === 2 &&
      pos.getY(i) + pos.getY(i - 1) + pos.getY(i - 2) > ry * 1.4
    )
      for (let j = i - 2; j <= i; j++)
        mossTop.push(pos.getX(j), pos.getY(j) + 0.004, pos.getZ(j));
  }
  rock.computeVertexNormals();
  const options = {
    outline: false,
    rotation: [0, -a + 0.65 * (random() - 0.5), 0] as THREE.Vector3Tuple,
  };
  const tone =
    random() < 0.38 ? 'stone' : random() < 0.81 ? 'stoneDark' : 'slate';
  b.part(rock, tone, x, y, z, options);
  if (mossTop.length) {
    const cap = new THREE.BufferGeometry();
    cap.setAttribute('position', new THREE.Float32BufferAttribute(mossTop, 3));
    b.part(cap, 'moss', x, y, z, options);
  }
}

// Keep the middle clear and leave a broad gap around the impact point.
export function plantPond(b: ToonBuilder) {
  const random = seeded(2993);
  const p = plungePool;
  const bank = (a: number, inset: number) => {
    const radius = poolRadius(p, a) - inset;
    return [p.x + radius * Math.cos(a), p.z + radius * Math.sin(a)] as const;
  };
  const plain = { outline: false, still: true };
  for (const a of [0.28, 0.99, 1.92, 2.48, 3.46, 4.18, 6.01]) {
    const [x, z] = bank(a, 0.28);
    const size = 0.38 + random() * 0.39;
    bankStone(b, x, p.y - 0.11, z, size, a, true);
    for (let i = 0; i < 4; i++) {
      const [px, pz] = bank(a + 0.085 + i * 0.036, 0.1 + random() * 0.32);
      brush(b, px, p.y - 0.04, pz, 0.27 + random() * 0.22, 'green');
      for (let j = 0; j < 6; j++) {
        const k = random() * Math.PI * 2;
        const h = 0.26 + random() * 0.57;
        const tip: THREE.Vector3Tuple = [
          px + Math.cos(k) * 0.19,
          p.y + h,
          pz + Math.sin(k) * 0.19,
        ];
        b.beam([px, p.y - 0.06, pz], tip, 0.032, 'leafDeep', 0.005, plain, 4);
        if (h > 0.66)
          b.cylinder(
            0.032,
            0.023,
            0.19,
            'wood',
            tip[0],
            tip[1],
            tip[2],
            5,
            plain,
          );
      }
    }
  }
  for (const [a, inset, count] of [
    [0.56, 1.44, 7],
    [1.75, 1.85, 10],
    [2.83, 1.17, 5],
    [3.95, 1.63, 8],
  ] as const) {
    const [x, z] = bank(a, inset);
    for (let j = 0; j < count; j++) {
      const k = a + j * 2.4;
      const d = 0.26 * Math.sqrt(j + 1);
      const pad = new THREE.CircleGeometry(
        0.19 + random() * 0.18,
        16,
        0.2,
        Math.PI * 1.85,
      );
      b.part(
        pad,
        j % 3 ? 'leafDeep' : 'leaf',
        x + Math.cos(k) * d,
        p.y + 0.018 + j * 0.003,
        z + Math.sin(k) * d,
        { ...plain, rotation: [-Math.PI / 2, 0, k] },
      );
    }
    flower(b, x, p.y + 0.054, z, 0.14 + count * 0.014, 'blossomDeep', true);
  }
}
