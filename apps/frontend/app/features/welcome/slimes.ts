import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundAt, waterSlimes } from './layout';
import type { SharedUniforms } from './toon';

function slimeBodies() {
  // A broad, flattened foot keeps the jelly on the grass as it squashes.
  const body = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.68, 0],
      [0.84, 0.035],
      [0.94, 0.12],
      [1, 0.28],
      [1, 0.43],
      [0.96, 0.65],
      [0.87, 0.86],
      [0.74, 1.04],
      [0.58, 1.18],
      [0.4, 1.28],
      [0.21, 1.34],
      [0, 1.36],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    36,
  );
  const fins = [-1, 1].map((side) => {
    const fin = new THREE.LatheGeometry(
      [
        [0, 0],
        [0.145, 0.07],
        [0.16, 0.16],
        [0.136, 0.25],
        [0.085, 0.36],
        [0.035, 0.45],
        [0, 0.48],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      16,
    );
    return fin
      .scale(1, 1, 0.73)
      .rotateZ(-side * 0.33)
      .rotateX(0.23)
      .translate(side * 0.51, 0.94, 0.47);
  });
  return { body, large: mergeGeometries([body, ...fins]) };
}

function jellyMaterial(shared: SharedUniforms) {
  return new THREE.ShaderMaterial({
    name: 'water-slime',
    uniforms: { daylight: shared.ink, time: shared.time },
    vertexShader: /* glsl */ `
      varying vec3 point;
      varying vec3 facing;
      varying vec3 view;
      varying float phase;
      void main() {
        point = position;
        facing = normalMatrix * normal;
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        view = -mv.xyz;
        phase = modelMatrix[3].x;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 point;
      varying vec3 facing;
      varying vec3 view;
      varying float phase;
      uniform float time;
      uniform float daylight;
      void main() {
        vec3 n = normalize(facing);
        float front = clamp(dot(n, normalize(view)), 0., 1.);
        // Light collects along the lower edge, underneath a darker water cap.
        float wave = .042 * sin(11. * point.x + 6. * point.z + time)
                   + .028 * sin(17. * point.z - time);
        float h = point.y + wave;
        vec3 color = mix(vec3(.18,.79,.84), vec3(.012,.45,.66), smoothstep(.12,.84,h));
        color = mix(color, vec3(.01,.24,.44), .77 * smoothstep(.87,.92,h));
        color *= .77 + .23 * smoothstep(.03,.19,point.y);
        color += vec3(.015,.074,.081) * smoothstep(.32,.9,n.y);
        color = mix(color,vec3(.025,.24,.48),.45 * smoothstep(.68,.8,n.y));
        color += vec3(.08,.17,.16) * pow(1.-front, 2.);
        color = mix(vec3(.004,.105,.34),color,smoothstep(.025,.25,front));
        // Paired glints follow the curvature, including the little fins.
        vec2 shine = n.xy - vec2(-.43,.51);
        float gleam = length(vec2(shine.x+.35*shine.y,shine.y*.82));
        color = mix(color, vec3(.77,.94,.97), 1.-smoothstep(.109,.132,gleam));
        color = mix(color,vec3(.74,1.,1.),1.-smoothstep(.036,.055,length(shine+vec2(.125,.16))));
        color += vec3(.09,.23,.22) * (1.-smoothstep(.08,.13,length((n.xy-vec2(.57,.41))*vec2(1.4,.66))));
        // Paint the eyes on the surface so they deform with the body.
        float blink = smoothstep(.05,.14,abs(mod(time + phase,4.7)-2.35));
        vec2 eye = vec2(abs(point.x)-.31, point.y-.71);
        float d = length(eye / vec2(.123,mix(.034,.258,blink)));
        float aa = clamp(.5 * fwidth(d), .001, .36);
        if (point.z > .45) {
          color = mix(color, vec3(.005,.13,.48), 1.-smoothstep(1.-aa,1.+aa,d));
          color = mix(color, vec3(.33,.84,1.), 1.-smoothstep(.81-aa,.81+aa,d));
          color = mix(color, vec3(.98,.94,.65), 1.-smoothstep(.66-aa,.66+aa,d));
        }
        color *= mix(vec3(.19,.32,.62),vec3(.79),smoothstep(.45,1.,daylight));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
}

export function createWaterSlimes(shared: SharedUniforms) {
  const root = new THREE.Group();
  root.name = 'water-slimes';
  const { body, large } = slimeBodies();
  const jelly = jellyMaterial(shared);
  const disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const shade = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      void main(){
        coord=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      void main(){
        gl_FragColor=vec4(.015,.08,.12,.5*(1.-smoothstep(.35,1.,length(coord))));
        #include <colorspace_fragment>
      }`,
  });
  const slimes = waterSlimes.map(({ x, z, yaw, r, horns }) => {
    const slime = new THREE.Mesh(horns ? large : body, jelly);
    const shadow = new THREE.Mesh(disc, shade);
    slime.rotation.y = yaw;
    slime.position.set(x, groundAt(x, z), z);
    shadow.position.copy(slime.position);
    shadow.position.y += 0.012;
    root.add(slime, shadow);
    return { slime, shadow, r, baseY: slime.position.y };
  });
  function update(time: number) {
    slimes.forEach(({ slime, shadow, r, baseY }, i) => {
      // Stagger the hops, compressing just before takeoff and on landing.
      const t = (time + 1.2 * i) % (3.6 + 0.43 * i);
      const jump = Math.max(0, 1 - ((t - 0.6) / 0.32) ** 2);
      const squash = Math.max(0, 1 - Math.abs(Math.abs(t - 0.6) - 0.32) / 0.16);
      const stretch =
        1 + 0.035 * Math.sin(3 * time + i) + 0.12 * jump - 0.2 * squash;
      const width = r / Math.sqrt(stretch);
      slime.scale.set(width, r * stretch, width);
      slime.position.y = baseY + jump * r * 0.79;
      shadow.scale.setScalar(r * (1.19 - 0.27 * jump));
    });
  }
  update(0);
  return { root, update };
}
