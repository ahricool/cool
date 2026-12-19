import * as THREE from 'three';
import type { Daylight } from './daylight';
import { noiseGlsl } from './water';

// Local x spans one face. The vertical axis uses scene units, keeping
// scratches fine on tall walls as well as on short rock shelves.
const relief = /* glsl */ `
  uniform vec3 cliffSun;
  uniform float cliffDay;
  varying vec4 faceData;
  ${noiseGlsl}

  // A tapered incision and its narrow lower bevel, softened at pixel scale.
  float incision(vec2 p, float tilt, float span, float width) {
    float progress = p.x / span;
    float line = p.y + p.x * tilt + max(p.x - span * .57, 0.) * .23;
    float aa = max(.003, fwidth(line) * .65);
    float radius = width * (1.0 - smoothstep(.15, 1., progress));
    float groove = 1. - smoothstep(radius-aa, radius+aa, abs(line));
    float glint = 1. - smoothstep(radius*.6-aa, radius*.6+aa, abs(line-radius*1.4));
    return (glint*.34 - groove*.64) * (1. - smoothstep(.78,1., progress))
      * min(1.,width/aa);
  }

  // Long mineral stains follow gravity across neighbouring facets. Sample
  // two directions in mountain space so the streaks wrap around corners.
  vec3 weatheredStone(vec3 stone, vec3 pos, float damp, float lit) {
    vec2 run = vec2(dot(pos.xz, vec2(.83,.56)), pos.y);
    vec2 crossRun = vec2(dot(pos.xz, vec2(-.56,.83)), pos.y);
    float channel = hazeNoise(run * vec2(1.34,.31) + 19.) * .56
                  + hazeNoise(crossRun * vec2(1.18,.39) - 7.) * .44;
    float rivulets = hazeNoise((run - crossRun * .53) * vec2(4.7,.64));
    float edges = hazeNoise((crossRun + run * .35) * vec2(9.3,4.2));
    float wash = channel + (rivulets - .5) * .25 + (edges - .5) * .14 + damp * .06;
    float deposit = smoothstep(.582,.619,wash);
    float streak = smoothstep(.695,.73,wash);

    // Dry edges are ochre. Old damp channels retain an olive-grey stain
    // under the fresher moss. Tint the lit stone without lifting shadows.
    float wet = hazeNoise(crossRun * vec2(.62,.23) + 31.) + damp * .24;
    float olive = smoothstep(.51,.60,wet + streak * .12);
    vec3 mineral = mix(vec3(1.04,.86,.52), vec3(.61,.86,.64), olive);
    vec3 shade = mix(vec3(.94,.92,.86), vec3(.78,1.12,.93), olive);
    return stone * mix(vec3(1.), mix(shade,mineral,lit), deposit*.46 + streak*.33);
  }

  vec3 paintCliff(vec3 original, vec3 paint, vec3 direct, vec3 n, vec3 pos) {
    vec2 uv = faceData.xy;
    float height = faceData.z;
    float seed = faceData.w;
    float y = uv.y * height;
    // Direct light already contains the scene's moving shadow map.
    float sun = clamp(direct.r / max(.001, paint.r*.49),0.,1.);
    float facing = dot(n,cliffSun);
    float lit = sun * smoothstep(.07,.28,facing) * (.66 + .34 * smoothstep(.18,.72,facing));
    vec3 sky = vec3(.045,.077,.22) * (.76 + .44 * smoothstep(-.7,.3,facing) + .22*n.y);
    vec3 shade = sky * (.74 + .5*paint.r);
    vec3 sandstone = mix(shade, paint*vec3(1.01,1.01,1.02), lit);
    // A fine top catchlight and soft contact darkening at the foot.
    float foot = 1. - smoothstep(0.,.32,height-y);
    float rimLight = 1. - smoothstep(0.,.075,y);
    sandstone *= 1. + smoothstep(.4,1.5,height) * (.12*rimLight*lit - .13*foot);
    vec3 colour = mix(original,sandstone,cliffDay);
    float damp = 1. - smoothstep(1.,4.5,length(pos.xz-vec2(-8.,8.)));
    float wall = 1. - smoothstep(.42,.76,abs(n.y));
    if (wall > 0.) colour = mix(colour, weatheredStone(colour,pos,damp,lit), wall);

    // A few angular chips adjacent to the main joints.
    vec2 facet = vec2(uv.x*5., y*2.8) + 193.*seed;
    vec2 cell = fract(facet)-.5;
    float grain = hazeHash(floor(facet));
    float chip = max(abs(cell.y+.43*cell.x),abs(cell.x-.27*cell.y)*1.52);
    float chipped = (1.-smoothstep(.14,.18,chip)) * step(.93,grain);
    colour *= 1. - .19*chipped*smoothstep(.7,1.4,height);
    float flipX = seed < .5 ? uv.x : 1. - uv.x;
    // Cull whole groups so surviving grooves keep their branches and width.
    bool carved = fract(seed * 43.31) < .5;
    float kind = fract(seed*13.71);
    float tilt = .22 + 1.26 * fract(27.61*seed);
    float lengthX = .34 + .6 * fract(11.3*seed);
    float lineY = height * (.39 + .42 * fract(seed*31.7));
    vec2 p = vec2(flipX,y-lineY);
    float mark = incision(p,tilt,lengthX,.052);
    float branch = incision(p-vec2(.21,-.21*tilt),tilt*2.4,.36,.027)*smoothstep(.208,.214,flipX);
    float secondary = incision(p - vec2(0.,.24),tilt*.84,lengthX*.68,.028);
    if(carved && height>1.28 && kind<.42){
      float fade = smoothstep(.02,.15,min(y,height-y));
      colour *= 1. + fade * (mark + secondary*step(.24,kind) + branch*(1.-step(.13,kind)));
    }

    // On long, unbroken faces a second fracture enters from the far edge.
    // Keep its width in scene units even on the tallest pillars.
    vec2 joint = vec2(1. - flipX, y - height * (.24 + .22 * fract(seed * 5.1)));
    float split = incision(joint, tilt + .31, .88, .061);
    float splinter = incision(joint - vec2(0., .32), tilt + .7, .66, .034);
    if (carved && height > 6. && kind > .48) {
      colour *= 1. + (split + splinter * step(.73,kind)) * smoothstep(.15,.6,y);
    }

    // Moss trails down from the lip and collects in pockets along side
    // joints, with denser growth near the spray of the falls.
    float mossSeed = fract(seed*7.13);
    if (mossSeed < .44 + damp*.27 && height > .3 && n.y > -.45) {
      // Sample the stone in world space so patches keep their scale
      // across narrow facets and wrap over bevelled edges.
      vec2 q = vec2(dot(pos.xz,vec2(.83,.56)),pos.y) * 3.1;
      vec2 across = vec2(dot(pos.xz,vec2(-.56,.83)),pos.y) * 3.1;
      float fine = hazeNoise((q + across * .72) * 6.);
      float growth = hazeNoise(q)*.33 + hazeNoise(across)*.27 + hazeNoise(pos.xz*13. + pos.y*6.)*.22 + fine*.18;
      float centre = .2 + fract(seed*33.)*.6;
      float lip = .16 - y*.51 - abs(uv.x-centre)*.84;
      float edge = seed < .5 ? uv.x : 1.-uv.x;
      float band = height * (.29 + .46 * fract(seed*23.4));
      float side = .035 - abs(y-band+edge*.83)*.36 - abs(edge-.13)*.94;
      float cover = growth + damp*.09 + max(lip, height > 2. ? side : -1.);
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
