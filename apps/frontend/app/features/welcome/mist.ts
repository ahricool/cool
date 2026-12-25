import * as THREE from 'three';
import { cascades, middlePool, plungePool } from './stream';
import { seeded, type SharedUniforms } from './toon';
import { noiseGlsl } from './water';

// Combine wisps around both peaks and the smaller rising plumes at the
// foot of the waterfall. Each soft patch has its own depth and wind phase.
export function createMountainMist(
  time: SharedUniforms['time'],
  tint: { value: THREE.Color },
  morning: { value: number },
) {
  const random = seeded(8713);
  const positions: number[] = [],
    profiles: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  function puff(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    spray: boolean,
  ) {
    const n = positions.length / 3;
    const phase = random();
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      positions.push(x, y, z);
      profiles.push(width, height, phase, Number(spray));
      uv.push(u, v);
    }
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  for (const [x, y, z] of [
    [-13, -13, 7],
    [-3, -17, 15],
    [9, -12, 12],
    [14, -11, -1],
    [24, -17, 6],
    [26, -12, -7],
    [7, -15, -12],
    [-11, -17, -10],
  ] as const) {
    for (let i = 0; i < 5; i++)
      puff(
        x + random() * 6 - 3,
        y + random() * 1.7 - 0.8,
        z + random() * 4 - 2,
        3.2 + random() * 4,
        0.72 + random() * 0.84,
        false,
      );
  }
  for (const [i, pool] of [middlePool, plungePool].entries()) {
    const [x, , z] = cascades[i]!.at(-1)!;
    const scale = pool === middlePool ? 0.62 : 1;
    for (let j = 0; j < 14; j++)
      puff(
        x + (random() * 1.65 - 0.825) * scale,
        pool.y,
        z + (0.26 + random() * 0.7) * scale,
        (0.7 + random() * 0.8) * scale,
        (0.37 + random() * 0.46) * scale,
        true,
      );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute(
    'profile',
    new THREE.Float32BufferAttribute(profiles, 4),
  );
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    name: 'mountain-mist',
    uniforms: { time, tint, morning },
    // Reflections must exclude mist below the reflecting pond.
    clipping: true,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      #include <clipping_planes_pars_vertex>
      attribute vec4 profile;
      uniform float time,morning;
      varying vec2 local;
      varying vec2 noiseUV;
      varying float fade;
      void main() {
        vec3 p = position;
        float seed = profile.z;
        float phase = time*.067 + seed*6.283;
        vec2 span = profile.xy;
        if (profile.w > .5) {
          float age = fract(time*.24+seed);
          p += vec3(-age*.48, .1+age*1.18, age*.72);
          span *= .61+age*.8;
          fade = .26*sin(age*3.14159);
        } else {
          p += vec3(sin(phase)*3.8, .32*cos(phase), cos(phase)*1.9);
          span *= 1.+morning*.46;
          fade = .21+.045*sin(phase*1.7)+.19*morning;
        }
        vec4 mvPosition = modelViewMatrix*vec4(p,1.);
        fade *= smoothstep(.8, 4., -mvPosition.z);
        mvPosition.xy += uv*span;
        #include <clipping_planes_vertex>
        local = uv;
        noiseUV = uv*vec2(2.8,1.3)+seed*41.+vec2(-time*.08,time*.035);
        gl_Position = projectionMatrix*mvPosition;
      }`,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      uniform vec3 tint;
      varying vec2 local;
      varying vec2 noiseUV;
      varying float fade;
      ${noiseGlsl}
      void main() {
        #include <clipping_planes_fragment>
        float billow = .68*hazeNoise(noiseUV)+.32*hazeNoise(noiseUV*2.6);
        float edge = length(local) + (.5-billow)*.46;
        float opacity = fade * (1.-smoothstep(.12,.99,edge)) * (.4+billow);
        opacity *= 1.-smoothstep(.81,1.,length(local));
        gl_FragColor = vec4(tint*vec3(.9,.97,1.), opacity);
        #include <colorspace_fragment>
      }`,
  });
  const mist = new THREE.Mesh(geometry, material);
  mist.name = 'mountain-mist';
  mist.frustumCulled = false;
  return mist;
}
