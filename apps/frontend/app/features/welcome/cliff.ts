import * as THREE from 'three';
import type { Daylight } from './daylight';
import { cascades, middlePool, plungePool } from './stream';
import { noiseGlsl } from './water';

const [upperX, , upperZ] = cascades[0]!.at(-1)!;
const [lowerX, , lowerZ] = cascades[1]!.at(-1)!;

const relief = /* glsl */ `
  uniform vec3 cliffSun;
  uniform float cliffDay;
  varying vec4 faceData;
  ${noiseGlsl}

  // Two old joints, one below the pine and one under the rear balcony.
  // Project in scene units so the lines cross bevels without repeating on
  // other faces. The depth window keeps each joint on its own wall.
  float oldJoint(vec3 pos) {
    bool front = pos.z > 0.;
    vec3 start = front ? vec3(1.58,-5.04,9.7) : vec3(.84,-1.09,-8.6);
    vec3 p = pos - start;
    float t = -p.y / (front ? 2.44 : 1.78);
    float x = p.x + (front ? .59 : -.38)*t
      + .31*(abs(t-.33) - 2.*abs(t-.56) + abs(t-.79))
      + .13*abs(fract(t*3.4)-.5) + .048*abs(fract(t*8.7)-.5);
    float reach = smoothstep(0.,.09,t)*(1.-smoothstep(.67,1.,t));
    float width = (front ? .035 : .026) * (1.-.7*clamp(t,0.,1.));
    float aa = max(.003,.65*fwidth(x));
    float line = 1. - smoothstep(width-aa,width+aa,abs(x));
    float lip = 1. - smoothstep(width-aa,width+aa,abs(x-1.95*width));
    float stain = 1. - smoothstep(.025,.115,abs(x));
    return ((.26*lip-.61*line)*min(1.,width/aa) - .13*stain) *
      reach * (1.-smoothstep(.37,.72,abs(p.z)));
  }

  // Long mineral stains follow gravity across neighbouring facets. Sample
  // two directions in mountain space so the streaks wrap around corners.
  vec3 weatheredStone(vec3 stone, vec3 pos, float damp, float lit) {
    vec2 run = vec2(dot(pos.xz, vec2(.83,.56)), pos.y);
    vec2 crossRun = vec2(dot(pos.xz, vec2(-.56,.83)), pos.y);
    // Bend the wash around patches of harder rock, continuous across facets.
    vec2 drift = vec2(hazeNoise(run*.53 + crossRun.yx*vec2(.19,-.17)),
                      hazeNoise(crossRun*.71 - run.yx*.24 + 13.)) - .5;
    run += drift * vec2(.4,.53);
    crossRun += drift.yx * vec2(.36,-.46);
    float channel = hazeNoise(run * vec2(1.34,.31) + 19.) * .56
                  + hazeNoise(crossRun * vec2(1.18,.39) - 7.) * .44;
    float rivulets = hazeNoise((run - crossRun * .53) * vec2(4.7,.64));
    float edges = hazeNoise((crossRun + run * .35) * vec2(9.3,4.2));
    float wash = channel + (rivulets - .5) * .32 + (edges - .5) * .12 + damp * .06;
    float deposit = smoothstep(.54,.596,wash);
    float streak = smoothstep(.667,.72,wash);

    // Dry edges are ochre. Old damp channels retain an olive-grey stain
    // under the fresher moss. Tint the lit stone without lifting shadows.
    float wet = hazeNoise(crossRun * vec2(.62,.23) + 31.) + damp * .24;
    float olive = smoothstep(.51,.60,wet + streak * .12);
    vec3 mineral = mix(vec3(.96,.72,.45), vec3(.54,.76,.63), olive);
    vec3 shade = mix(vec3(.77,.78,.81), vec3(.69,.98,.89), olive);
    float exposure = smoothstep(.19,.73,wet + drift.x*.38);
    float stain = (deposit*.56 + streak*.41) * mix(.42,1.,exposure);
    vec3 dry = stone * mix(vec3(1.), mix(shade,mineral,lit), stain);
    // Broken sediment bands cross face boundaries. A dark eroded seam
    // and a lighter lip read at a distance without extruding geometry.
    float level = pos.y + .14*run.x - .08*crossRun.x + .37*channel + .12*edges
                + dot(drift,vec2(.31,.57));
    float bed = hazeNoise(vec2((run.x+.3*crossRun.x)*.47,level*1.18))
              + .42*hazeNoise(vec2(crossRun.x*.74,level*2.87 + .6*drift.x));
    float worn = smoothstep(.74,.83,bed);
    float seam = smoothstep(.91,.96,bed);
    float relief = .08*(1.-smoothstep(.33,.48,bed)) - .11*worn - .12*seam;
    dry *= 1. + relief * mix(.18,1.,smoothstep(.28,.71,channel - drift.y*.4));
    // Cool dark streaks and broken highlights in the spray zone.
    float film = damp * smoothstep(.25,.61,channel+.29*rivulets);
    float sheen = smoothstep(.77,.86,rivulets*.71+edges*.29);
    return mix(dry,dry*vec3(.52,.68,.78) + vec3(.09,.13,.15)*sheen*cliffDay,film);
  }

  vec3 paintCliff(vec3 original, vec3 paint, vec3 direct, vec3 n, vec3 pos) {
    vec2 uv = faceData.xy;
    float height = faceData.z;
    float seed = faceData.w;
    float y = uv.y * height;
    // Direct light already contains the scene's moving shadow map.
    float sun = clamp(direct.r / max(.001, paint.r*.49),0.,1.);
    float facing = dot(n,cliffSun);
    float lit = sun * smoothstep(.015,.44,facing) * (.75 + .25 * smoothstep(.24,.8,facing));
    // Sky fill on open faces, with warmer reflected stone light under ledges.
    float openSky = smoothstep(-.85,.75,n.y);
    vec3 fill = mix(vec3(.21,.24,.43),vec3(.14,.30,.83),openSky);
    vec3 shade = vec3(.006,.014,.037) + paint * fill * (.82 + .36 * smoothstep(-.8,.45,facing));
    vec3 sandstone = mix(shade, paint*vec3(1.01,1.01,1.02), lit);
    // A fine top catchlight and soft contact darkening at the foot.
    float foot = 1. - smoothstep(0.,.32,height-y);
    float rimLight = 1. - smoothstep(0.,.075,y);
    sandstone *= 1. + smoothstep(.4,1.5,height) * (.12*rimLight*lit - .13*foot);
    vec3 colour = mix(original,sandstone,cliffDay);
    vec2 falls = mix(vec2(${lowerX},${lowerZ}),vec2(${upperX},${upperZ}),
      smoothstep(${middlePool.y - 1},${middlePool.y + 1},pos.y));
    float splash = 1. - smoothstep(0.,3.,pos.y - ${plungePool.y});
    float damp = (1. - smoothstep(1.,4.85 + splash,length(pos.xz-falls))) * (1.-smoothstep(-.9,.6,pos.y));
    float wall = 1. - smoothstep(.42,.76,abs(n.y));
    if (wall > 0.) colour = mix(colour, weatheredStone(colour,pos,damp,lit), wall);

    // Scatter chips within their cells and vary their size and slant.
    vec2 facet = vec2(uv.x*5., y*2.8) + 193.*seed;
    float grain = hazeHash(floor(facet));
    vec2 cell = fract(facet) - .5 + .5*(fract(grain*vec2(39.,83.))-.5);
    float slope = fract(grain*61.) - .5;
    float radius = mix(.085,.18,fract(grain*107.));
    float chip = max(abs(cell.y+slope*cell.x),abs(cell.x-slope*cell.y)*1.52);
    float chipped = (1.-smoothstep(radius-.035,radius,chip)) * step(.93,grain);
    colour *= 1. - .19*chipped*smoothstep(.7,1.4,height);
    float joint = oldJoint(pos) * wall;
    colour *= 1. + joint;

    // Moss trails down from the lip and collects in pockets along side
    // joints, with denser growth near the spray of the falls.
    float mossSeed = fract(seed*7.13);
    if (mossSeed < .55 + damp*.32 && height > .3 && n.y > -.45) {
      // Sample the stone in world space so patches keep their scale
      // across narrow facets and wrap over bevelled edges.
      vec2 q = vec2(dot(pos.xz,vec2(.83,.56)),pos.y) * 3.1;
      vec2 across = vec2(dot(pos.xz,vec2(-.56,.83)),pos.y) * 3.1;
      float fine = hazeNoise((q + across * .72) * 6.);
      float growth = hazeNoise(q)*.33 + hazeNoise(across)*.27 + hazeNoise(pos.xz*13. + pos.y*6.)*.22 + fine*.18;
      float centre = .2 + fract(seed*33.)*.6;
      float lip = .18 - y*.39 - abs(uv.x-centre)*.84;
      float edge = seed < .5 ? uv.x : 1.-uv.x;
      float band = height * (.29 + .46 * fract(seed*23.4));
      float side = .035 - abs(y-band+edge*.83)*.36 - abs(edge-.13)*.94;
      float cover = growth + damp*.13 + max(lip, height > 2. ? side : -1.);
      float fringe = smoothstep(.355,.447,cover);
      float core = smoothstep(.47,.58,cover);
      vec3 shadeMoss = mix(vec3(.036,.113,.145),vec3(.055,.22,.19),core);
      vec3 sunMoss = mix(vec3(.16,.34,.12),vec3(.095,.48,.22),core);
      vec3 moss = mix(shadeMoss,sunMoss,lit);
      moss += vec3(.17,.16,.036) * lit * smoothstep(.56,.82,fine) * fringe;
      colour = mix(colour, moss*(.19+.81*cliffDay), fringe*(.67+.33*core));
    }
    return colour;
  }
`;

export function cliffLighting() {
  const sun = { value: new THREE.Vector3() };
  const day = { value: 0 };
  return {
    update(state: Daylight) {
      sun.value.copy(state.sunPosition).normalize();
      day.value = state.day * (0.48 + 0.52 * state.clearSky);
    },
    apply(shader: THREE.WebGLProgramParametersWithUniforms) {
      shader.uniforms.cliffSun = sun;
      shader.uniforms.cliffDay = day;
      shader.vertexShader =
        'attribute vec4 cliffFace; varying vec4 faceData;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n faceData=cliffFace;',
        );
      shader.fragmentShader =
        relief +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        outgoingLight = paintCliff(outgoingLight, diffuseColor.rgb, reflectedLight.directDiffuse,
          inverseTransformDirection(normal,viewMatrix), mountainPoint);
        #include <opaque_fragment>`,
        );
    },
  };
}
