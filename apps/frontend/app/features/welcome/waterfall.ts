import * as THREE from 'three';
import {
  bankStone,
  plantPond,
  pondGlsl,
  type createPondReflections,
} from './pond';
import { brush, flower } from './groundcover';
import { bankPoint, brook, spring } from './summit';
import {
  cascades,
  middlePool,
  plungePool,
  streamGeometry,
  poolRadius,
  type Pool,
} from './stream';
import { seeded, type SharedUniforms, type ToonBuilder } from './toon';
import { noiseGlsl, waterColor, goldfishGlsl } from './water';

// Arc length drives the brook. Once the water falls, compress the vertical
// coordinate so the same streak of foam stretches and speeds up on its way down.
const cascadeGlsl = /* glsl */ `
  uniform float sourceY;
  void flowSheet(inout vec4 colour, vec2 fromPool) {
    float drop = max(0.,sourceY-waterPoint.y);
    float falling = smoothstep(.0,.48,drop);
    float travel = coord.y - drop + .5*(sqrt(1.+4.*drop)-1.);
    float t = travel - flowTime*.82;
    float u = coord.x;
    float current = hazeNoise(vec2(2.5*u,t*1.2));
    float weave = u + .074*(current-.5);
    float broad = hazeNoise(vec2(weave*5.2,t*1.45));
    float fine = hazeNoise(vec2(weave*17.,t*3.4+11.));
    float strands = .65*broad + .35*fine;
    float edge = smoothstep(.54,1.,abs(u));
    float crest = smoothstep(.04,.26,length(fromPool)-1.)*(1.-falling);
    float foam = smoothstep(.69,.88,strands+.05*edge);
    float spray = 1.-smoothstep(.01,impact.w*3.2,waterPoint.y-impact.y);
    float light = .065 + .16*strands + .39*foam + .08*edge + .12*crest;
    vec3 blue = colour.rgb * vec3(.62,.85,1.09) * (.78+.34*current);
    vec3 sheet = mix(blue, vec3(.79,.97,1.), min(.94,light+spray*.52));
    vec3 stream = colour.rgb * poolTint(fromPool);
    colour.rgb = mix(stream,sheet,smoothstep(.98,1.32,length(fromPool)));
    // Thin, broken edges reveal the wall through the outer threads.
    float density = 1.-smoothstep(.76,.99,abs(u)+.24*(fine-.5));
    colour.a *= mix(1.,(.78+.21*strands)*density,falling);
  }
`;

function surface(
  shared: SharedUniforms,
  ramp: THREE.Texture,
  basin: Pool | typeof spring,
  impact?: THREE.Vector4,
  reflection?: ReturnType<typeof createPondReflections>,
) {
  const pond = !!reflection;
  const fish = pond && basin !== plungePool;
  const material = new THREE.MeshToonMaterial({
    name: pond ? 'pool' : 'cascade',
    gradientMap: ramp,
    color: waterColor,
    side: THREE.DoubleSide,
    transparent: !pond,
    depthWrite: pond,
    forceSinglePass: true,
  });
  const mirror = reflection?.register(basin, material);
  material.customProgramCacheKey = () =>
    fish ? 'pool-with-fish' : material.name;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.flowTime = shared.time;
    if (!pond) shader.uniforms.sourceY = { value: basin.y };
    shader.uniforms.impact = { value: impact ?? new THREE.Vector4(0, 0, 0, 0) };
    shader.uniforms.originPool = {
      value: new THREE.Vector4(
        basin.x,
        basin.z,
        'r' in basin ? basin.r : basin.rx,
        'r' in basin ? basin.r : basin.rz,
      ),
    };
    shader.vertexShader =
      `varying vec3 waterPoint; varying vec2 coord;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       waterPoint=(modelMatrix*vec4(position,1.)).xyz;
       coord=${pond ? 'vec2(uv.x, 1.-uv.y)*2.-1.' : 'uv'};`,
      );
    if (mirror) {
      Object.assign(shader.uniforms, mirror);
      shader.vertexShader =
        'varying vec4 pondClip;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n pondClip = gl_Position;',
        );
    }
    shader.uniforms.blossomGlow = shared.blossom;
    shader.fragmentShader = `uniform float blossomGlow; uniform float flowTime;
      varying vec3 waterPoint;
      varying vec2 coord;
      uniform vec4 impact;
      uniform vec4 originPool;
      ${noiseGlsl}
      vec3 poolTint(vec2 uv) {
        float depth=1.-smoothstep(.42,1.,length(uv));
        float shimmer=hazeNoise(uv*3.2-vec2(.035,.09)*flowTime);
        return mix(vec3(1.22,1.12,.99),vec3(.53,.83,.93),depth)*(.93+.14*shimmer);
      }
      ${fish ? goldfishGlsl : ''}
      ${pond ? pondGlsl : cascadeGlsl}
      ${shader.fragmentShader}`
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 fromPool=(waterPoint.xz-originPool.xy)/originPool.zw;
        ${
          pond
            ? `
          // Use the same coordinates as the stream in the outlet overlap.
          // The spring's narrow off-centre brook starts near the bank.
          float mouth = impact.w > 0.
            ? ${fish ? 'smoothstep(.04,.39,fromPool.y)*(1.-smoothstep(.44,.72,abs(fromPool.x)))' : '0.'}
            : smoothstep(.32,.7,fromPool.y)*(1.-smoothstep(.26,.52,abs(fromPool.x-.16)));
          diffuseColor.rgb*=poolTint(mix(coord,fromPool,mouth));
          ${
            fish
              ? `
          vec2 p=coord*3.6;
          addGoldfish(diffuseColor.rgb,p,0.5,0.72,.22,.32,2.,vec3(.98,.13,.05),vec3(.98,.94,.77));
          addGoldfish(diffuseColor.rgb,p,-.7,.1,.2,.28,5.,vec3(.92,.29,.01),vec3(.85,.04,.02));
          `
              : ''
          }
          // Aerated water spreads from the actual foot of the sheet.
          if (impact.w > 0.) {
            vec2 delta=(waterPoint.xz-impact.xz)/impact.w;
            float churn=hazeNoise(delta*2.8-vec2(.24,.72)*flowTime);
            float d=length(delta*vec2(.78,1.12)) + .32*(churn-.5);
            float foam=1.-smoothstep(.32,1.23,d);
            float froth=smoothstep(.63,.86,churn)*(1.-smoothstep(.7,2.3,d));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.96,1.),foam*(.44+.48*churn)+.14*froth);
          }
        `
            : 'flowSheet(diffuseColor,fromPool);'
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        outgoingLight+=vec3(.09,.39,.69)*blossomGlow*diffuseColor.rgb;
        ${reflection ? 'outgoingLight = mix(stillWater(outgoingLight, waterPoint.xz - originPool.xy), outgoingLight, mouth);' : ''}
        #include <opaque_fragment>`,
      );
  };
  return material;
}

export function createWaterfall(
  b: ToonBuilder,
  shared: SharedUniforms,
  ramp: THREE.Texture,
  reflection: ReturnType<typeof createPondReflections>,
) {
  const root = new THREE.Group();
  root.name = 'waterfall';
  const random = seeded(725);
  root.add(sourcePond(b, surface(shared, ramp, spring, undefined, reflection)));
  for (const [i, p] of [middlePool, plungePool].entries()) {
    const { x, y, z } = p;
    const rows = cascades[i]!;
    const [fx, , fz, w] = rows.at(-1)!;
    const impact = new THREE.Vector4(fx, y, fz + w * 0.16, w);
    const origin = i === 0 ? spring : middlePool;
    root.add(
      new THREE.Mesh(
        streamGeometry(rows),
        surface(shared, ramp, origin, impact),
      ),
    );
    const disc = new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2);
    const position = disc.getAttribute('position');
    for (let j = 1; j < position.count; j++) {
      const a = Math.atan2(position.getZ(j), position.getX(j));
      const radius = poolRadius(p, a);
      position.setXYZ(j, radius * Math.cos(a), 0, radius * Math.sin(a));
    }
    const pool = new THREE.Mesh(
      disc,
      surface(shared, ramp, p, impact, reflection),
    );
    if (p === plungePool) plantPond(b);
    pool.name = i === 0 ? 'middle-pool' : 'plunge-pool';
    pool.position.set(x, y, z);
    root.add(pool);
    plantBank(b, p, impact, seeded(1652 + i));
    const mist = new THREE.BufferGeometry();
    const seeds = Array.from({ length: 90 }, () => random());
    mist.setAttribute('position', new THREE.Float32BufferAttribute(seeds, 3));
    const spray = new THREE.Points(
      mist,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { time: shared.time },
        vertexShader: `uniform float time; varying float fade;
      void main(){
        float age=fract(time*(.24+position.y*.31)+position.z);
        vec3 p=vec3((position.x-.5)*(2.1+age),4.*age*(1.-age)*position.y,.38+age*position.z);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        fade=(1.-age)*.34;
        gl_PointSize=clamp(92./-mv.z,1.,22.);
        gl_Position=projectionMatrix*mv;
      }`,
        fragmentShader: `varying float fade;
      void main(){
        gl_FragColor=vec4(.82,.96,1.,fade*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));
        #include <colorspace_fragment>
      }`,
      }),
    );
    spray.position.set(fx, y, fz);
    spray.scale.setScalar(w);
    root.add(spray);
  }
  return root;
}

// Scatter small groups along the bank, leaving gaps between the outcrops.
function plantBank(
  b: ToonBuilder,
  pool: Pool,
  impact: THREE.Vector4,
  random: () => number,
) {
  const { x, y, z, r } = pool;
  const [outX, , outZ, outWidth] = cascades[1]![1]!;
  function openWater(px: number, pz: number, size: number) {
    return (
      Math.hypot(px - impact.x, pz - impact.z) < impact.w * 1.38 + size ||
      (pool === middlePool &&
        pz > outZ - outWidth &&
        Math.abs(px - outX) < outWidth + size)
    );
  }
  const scale = Math.sqrt(r / middlePool.r);
  for (let a = 0.08; a < Math.PI * 2; a += (0.28 + random() * 0.46) / scale) {
    const moss = Math.sin(5 * a + pool.phase) > 0.14;
    const size = (0.14 + random() ** 2 * 0.218) * scale;
    const count = 2 + Math.floor(random() * 3);
    for (let j = 0; j < count; j++) {
      const t = a + ((j % 2 ? -1 : 1) * Math.ceil(j / 2) * size * 1.35) / r;
      const scatter = pool === middlePool ? 0.55 : 1.14;
      const radius = poolRadius(pool, t) + (random() - 0.43) * size * scatter;
      const px = x + Math.cos(t) * radius,
        pz = z + Math.sin(t) * radius;
      const s = j === 0 ? size : size * (0.3 + random() * 0.47);
      if (openWater(px, pz, s)) continue;
      bankStone(b, px, y - 0.024, pz, s, t + Math.PI / 2, moss && j === 0);
      if (moss && j === 0) {
        brush(
          b,
          px + Math.cos(t) * s * 0.68,
          y,
          pz + Math.sin(t) * s * 0.68,
          s * 0.86,
          'green',
        );
        for (let k = -2; k <= 2; k++)
          b.beam(
            [px, y, pz],
            [
              px + k * 0.078 * scale,
              y + s * 0.78 + 0.12 + random() * 0.13,
              pz + 0.11 * Math.cos(k * 2),
            ],
            0.028 * scale,
            'leafDeep',
            0.004,
            { outline: false },
            4,
          );
      }
    }
  }

  // A few larger stones reach into the water, with moss tucked behind.
  const outcrops: [number, number][] =
    pool === middlePool
      ? [
          [2.12, 0.24],
          [3.77, 0.35],
          [1.19, 0.23],
        ]
      : [
          [0.38, 0.41],
          [2.42, 0.36],
          [4.41, 0.56],
          [1.64, 0.28],
        ];
  for (const [a, size] of outcrops) {
    const radius = poolRadius(pool, a);
    const dx = Math.cos(a),
      dz = Math.sin(a);
    const px = x + dx * radius,
      pz = z + dz * radius;
    if (openWater(px, pz, size)) continue;
    bankStone(
      b,
      px - dx * size * 0.26,
      y - 0.023,
      pz - dz * size * 0.26,
      size,
      a + 1.57,
      true,
    );
    bankStone(
      b,
      px + size * (0.39 * dx - 0.87 * dz),
      y - 0.015,
      pz + size * (0.39 * dz + 0.87 * dx),
      size * 0.56,
      a,
    );
  }

  // Smaller, half-submerged stones trail off into the gaps. Keep both
  // the falling water and the middle pool overflow clear.
  for (let i = 0; i < r * 8; i++) {
    const a = random() * 2 * Math.PI;
    const radius = poolRadius(pool, a) + random() * 0.43 - 0.21;
    const px = x + Math.cos(a) * radius,
      pz = z + Math.sin(a) * radius;
    if (openWater(px, pz, 0.12 * scale)) continue;
    const s = (0.065 + random() * 0.094) * scale;
    bankStone(b, px, y - 0.023, pz, s, a);
  }
}

// Warp a disc without changing its UVs, so the shallow band follows the bank.
function sourcePond(b: ToonBuilder, material: THREE.Material) {
  const random = seeded(288);
  const sections = 72;
  const disc = new THREE.CircleGeometry(1, sections).rotateX(-Math.PI / 2);
  const position = disc.getAttribute('position');
  for (let i = 0; i <= sections; i++) {
    const angle = (i * Math.PI * 2) / sections;
    const { x, z } = bankPoint(-angle);
    position.setXYZ(i + 1, x - spring.x, 0, z - spring.z);
    if (i === sections || (z > 3 && Math.abs(x + 8.02) < 0.68)) continue;
    const patch = Math.sin(6 * angle + 0.7) + 0.62 * Math.cos(9 * angle);
    if (patch < -0.35 && random() < 0.86) continue;
    const r = 0.065 + random() ** 2 * (patch > 0.18 ? 0.34 : 0.16);
    const moss = Math.sin(5 * angle) > 0.32;
    const shift = (random() - 0.46) * r;
    bankStone(
      b,
      x + shift * Math.cos(angle),
      0.043,
      z - shift * Math.sin(angle),
      r,
      -angle + 1.57,
      moss,
    );
    if (moss && i % 3 === 0) {
      brush(
        b,
        x + 0.15 * Math.cos(angle),
        0.032,
        z - 0.15 * Math.sin(angle),
        0.24,
        'green',
      );
      for (let j = -2; j <= 2; j++)
        b.beam(
          [x, 0.08, z],
          [x + j * 0.095, 0.27 + random() * 0.29, z + 0.07 * Math.cos(j)],
          0.032,
          'leafDeep',
          0.004,
          { outline: false },
          4,
        );
    }
  }
  const pool = new THREE.Mesh(disc, material);
  pool.name = 'summit-spring';
  pool.position.set(spring.x, spring.y, spring.z);
  // Lily pads cluster in the still water away from the outlet.
  for (const [x, z] of [
    [-9.95, 1.05],
    [-7.46, 1.21],
    [-9.84, 2.88],
  ] as const) {
    for (let i = 0; i < 5; i++) {
      const a = 2.4 * i;
      const r = 0.11 + random() * 0.1;
      const pad = new THREE.CircleGeometry(r, 12, 0.21, Math.PI * 1.86);
      b.part(
        pad,
        i % 2 ? 'leafDeep' : 'leaf',
        x + Math.cos(a) * 0.29,
        spring.y + 0.013 + i * 0.002,
        z + Math.sin(a) * 0.24,
        { rotation: [-Math.PI / 2, 0, a], outline: false, still: true },
      );
    }
    flower(b, x, spring.y + 0.024, z, 0.157, 'blossomDeep', true);
  }
  // Place the pebbles against the actual stream edges, leaving an open mouth.
  for (let i = 1; i < brook.length - 1; i++) {
    const [x, , z, w] = brook[i]!,
      [nx, , nz, nw] = brook[i + 1]!;
    for (const side of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const t = j / 3;
        const r = 0.09 + random() * 0.14;
        b.ball(
          r,
          random() < 0.34 ? 'moss' : 'stoneDark',
          x + (nx - x) * t + side * (w + (nw - w) * t + r * 0.76),
          0.035,
          z + (nz - z) * t,
          [1, 0.69, 1.18],
          { outline: false },
          0,
        );
      }
  }
  return pool;
}
