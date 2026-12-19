import * as THREE from 'three';
import type { Daylight } from './daylight';
import { seeded, type SharedUniforms } from './toon';

// Sweep one continuous surface per bank. The uneven crests share a shallow
// base and narrow towards the downwind end, even when viewed from above.
function cloudLayer(
  random: () => number,
  count: number,
  radius: number,
  altitude: number,
  relief: number,
  mobile: boolean,
) {
  const positions: number[] = [];
  const profile: number[] = [];
  const indices: number[] = [];
  const rings = mobile ? 40 : 60;
  const sides = mobile ? 12 : 18;
  const tau = Math.PI * 2;
  function bank(
    angle: number,
    distance: number,
    y: number,
    width: number,
    height: number,
  ) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const phase = random() * tau;
    const lean = random() * 0.32 - 0.16;
    const peak = random() * 0.62 - 0.31;
    const crests = Array.from({ length: 9 }, (_, i) => ({
      at: i ? -0.85 + (i - 1 + random()) * 0.21 : peak,
      span: i ? 0.12 + random() * 0.18 : 0.28 + random() * 0.16,
      lift: i ? 0.25 + random() * 0.53 : 1,
    }));
    for (let j = 0; j <= rings; j++) {
      const x = (2 * j) / rings - 1;
      const taper = Math.sqrt(1 - x * x);
      let crown = 0.18;
      for (const crest of crests) {
        const t = (x - crest.at) / crest.span;
        crown = Math.max(crown, crest.lift * Math.sqrt(Math.max(0, 1 - t * t)));
      }
      const depth = width * (0.16 + crown * 0.16);
      const start = positions.length / 3;
      const tip = j === 0 || j === rings;
      for (let i = 0; i < (tip ? 1 : sides); i++) {
        const a = (i * tau) / sides;
        const up = Math.sin(a);
        const wave =
          Math.sin(16 * x + phase + 3 * a) * 0.06 +
          Math.sin(29 * x - 2 * a) * 0.035;
        const along = width * (x + 0.064 * up * taper);
        const across =
          distance + width * x * lean + depth * (Math.cos(a) + wave) * taper;
        const h =
          (up * (up > 0 ? crown : 0.21) +
            wave +
            0.05 * Math.sin(x * 8 + phase)) *
          taper;
        positions.push(
          c * across - s * along,
          y + height * h,
          s * across + c * along,
        );
        profile.push(x, h, phase, up);
      }
      // Close each end with a fan around a single tip.
      if (j === 0) continue;
      const prev = start - (j === 1 ? 1 : sides);
      for (let i = 0; i < sides; i++) {
        const next = (i + 1) % sides;
        if (j === 1) indices.push(start + i, prev, start + next);
        else if (j === rings) indices.push(prev + i, prev + next, start);
        else
          indices.push(
            prev + i,
            prev + next,
            start + i,
            start + i,
            prev + next,
            start + next,
          );
      }
    }
  }
  for (let i = 0; i < count; i++) {
    const a = (tau * (i + random() * 0.72)) / count;
    const distance = radius + random() * 9;
    const y = altitude + (random() - 0.5) * 13;
    const width = 7 + random() * 10;
    const height = width * relief * (0.65 + random() * 0.65);
    bank(a, distance, y, width, height);
    // Thin fragments trail some of the larger clouds.
    if (width > 11)
      bank(
        a + (width / distance) * 1.18,
        distance + 2,
        y - height * 0.14,
        width * 0.38,
        height * 0.25,
      );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('profile', new THREE.Float32BufferAttribute(profile, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const daylight = [0xb0d6f0, 0xffffff];
const twilight = [0xb294c2, 0xffe4be];
const moonlight = [0x293968, 0x8198d0];
const overcast = [0x7688a8, 0xc5d4e2];

export function createClouds(shared: SharedUniforms, mobile: boolean) {
  const root = new THREE.Group();
  root.name = 'clouds';
  const shade = new THREE.Color(),
    light = new THREE.Color();
  const direction = new THREE.Vector3();
  const uniforms = {
    shade: { value: shade },
    light: { value: light },
    keyLight: { value: direction },
    time: shared.time,
  };
  const material = new THREE.ShaderMaterial({
    name: 'cloud',
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float time;
      attribute vec4 profile;
      varying vec4 form;
      varying vec3 facing;
      varying vec3 view;
      void main() {
        form = profile;
        vec3 p = position;
        p.y += .36 * sin(time * .14 + form.z) + .12 * sin(form.x * 6. + time * .29 + form.z);
        vec4 world = modelMatrix * vec4(p,1.);
        view = cameraPosition - world.xyz;
        facing = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 shade;
      uniform vec3 light;
      uniform vec3 keyLight;
      varying vec4 form;
      varying vec3 facing;
      varying vec3 view;
      void main() {
        vec3 n = normalize(facing);
        float edge = 1. - clamp(dot(n,normalize(view)), 0., 1.);
        float lit = dot(n,keyLight);
        float height = smoothstep(-.22, .76, form.y);
        float sun = smoothstep(-.22, .42, lit + .35 * height);
        float silver = edge*edge * smoothstep(-.16,.32,form.y);
        vec3 color = mix(shade,light,clamp(.12 + .51*height + .37*sun + .5*silver,0.,1.));
        float alpha = smoothstep(32.,51.,length(view)) * (1.-smoothstep(.68,1.,abs(form.x)));
        alpha *= mix(.5,.98,smoothstep(-.23,.22,form.y));
        // Feather each local crest, including the smaller ones along the sides.
        float crown = smoothstep(.68,.99,form.w);
        float rim = smoothstep(.28,.95,edge) * smoothstep(.0,.35,form.w);
        alpha *= (1. - crown) * (1. - rim);
        gl_FragColor = vec4(color,alpha);
        #include <colorspace_fragment>
      }`,
  });
  const random = seeded(77);
  const banks = new THREE.Mesh(
    cloudLayer(random, mobile ? 10 : 14, 53, -12, 0.27, mobile),
    material,
  );
  const cumulus = new THREE.Mesh(
    cloudLayer(random, mobile ? 8 : 12, 73, 7, 0.53, mobile),
    material,
  );
  const high = new THREE.Mesh(
    cloudLayer(random, mobile ? 6 : 9, 86, 30, 0.37, mobile),
    material,
  );
  // Each mesh encircles the camera. Its bounding centre cannot tell which
  // bank is farther away when sorting transparent layers during an orbit.
  high.renderOrder = -3;
  cumulus.renderOrder = -2;
  banks.renderOrder = -1;
  root.add(high, cumulus, banks);
  const tint = new THREE.Color();
  return {
    root,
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
      direction.copy(state.sunPosition).normalize();
    },
    update(time: number) {
      high.rotation.y = time * 0.0018;
      cumulus.rotation.y = time * 0.0032;
      banks.rotation.y = time * 0.0045;
    },
  };
}
