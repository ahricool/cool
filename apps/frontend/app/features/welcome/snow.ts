import * as THREE from 'three';
import { valley } from './layout';
import { seeded } from './toon';

/** Wind-blown snow in world space, with a denser layer around the courtyard. */
export function createSnow(mobile: boolean) {
  const random = seeded(1231);
  const count = mobile ? 6500 : 12000;
  const positions = new Float32Array(count * 3);
  const traits = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const summit = i % 10 === 0;
    const span = summit ? 32 : 96;
    const floor = summit ? -3 : valley.bottom;
    positions.set(
      [
        (random() - 0.5) * span,
        floor + random() * (18 - floor),
        (random() - 0.5) * span,
      ],
      i * 3,
    );
    traits[i * 2] = random();
    traits[i * 2 + 1] = floor;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('flakeData', new THREE.BufferAttribute(traits, 2));
  const uniforms = {
    time: { value: 0 },
    strength: { value: 0 },
    height: { value: 1 },
    day: { value: 1 },
  };
  const flakes = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
      attribute vec2 flakeData;
      uniform float time;
      uniform float height;
      varying float alpha;
      void main() {
        float sizeSeed = flakeData.x;
        float floorY = flakeData.y;
        float range = 18. - floorY;
        float phase = dot(position.xz, vec2(1.73, 3.29));
        float speed = .62 + .74 * sizeSeed;
        vec3 p = position;
        p.y = floorY + mod(p.y - floorY - time * speed, range);
        // Neighbouring flakes share the gust, with a small individual flutter.
        float gust = sin(time * .47 + p.z * .18 + p.y * .11);
        p.x += 1.18 * gust + .32 * sin(time * 1.37 + phase);
        p.z += .67 * cos(time * .63 + p.x * .16) + .24 * sin(time * 1.63 + phase);
        vec4 view = modelViewMatrix * vec4(p, 1.);
        float depth = max(.1, -view.z);
        float diameter = mix(.044, .145, sizeSeed * sizeSeed);
        float pixels = diameter * height * projectionMatrix[1][1] * .5 / depth;
        // Leave fine flakes intact and compress the large foreground sizes.
        float size = clamp(pixels, 1.6, 12.);
        gl_PointSize = size - .45 * max(0., size - 2.5);
        gl_Position = projectionMatrix * view;
        alpha = smoothstep(.8, 5., depth) * (1. - smoothstep(38., 80., depth))
              * smoothstep(0., 1.6, min(p.y - floorY, 18. - p.y))
              * mix(.4, .94, sizeSeed) * min(1., pixels / 1.6);
      }`,
      fragmentShader: /* glsl */ `
      uniform float strength;
      uniform float day;
      varying float alpha;
      void main() {
        float d = length(gl_PointCoord - .5);
        float flake = 1. - smoothstep(.18, .5, d);
        vec3 tint = mix(vec3(.46, .61, .92), vec3(.98, 1., 1.), day);
        gl_FragColor = vec4(tint, alpha * flake * strength);
        #include <colorspace_fragment>
      }`,
    }),
  );
  flakes.name = 'snow';
  flakes.visible = false;
  flakes.frustumCulled = false;
  return {
    flakes,
    update(time: number, strength: number, day: number, height: number) {
      flakes.visible = strength > 0.001;
      uniforms.strength.value = strength;
      uniforms.time.value = time;
      uniforms.day.value = day;
      uniforms.height.value = height;
    },
  };
}
