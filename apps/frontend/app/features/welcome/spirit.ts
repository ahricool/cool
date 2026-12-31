import * as THREE from 'three';
import { hokora } from './layout';
import { ToonBuilder, type SharedUniforms } from './toon';

function stoneFox(shared: SharedUniforms, ramp: THREE.Texture) {
  const b = new ToonBuilder();
  const plain = { outline: false };
  b.cylinder(0.254, 0.242, 0.036, 'stoneDark', 0, 0.018, 0, 8, plain);
  b.cylinder(0.242, 0.225, 0.022, 'stone', 0, 0.047, 0, 8, plain);

  // A continuous taper from the seated hips through the high chest to the throat.
  // Each horizontal cut gives height, centre Z and the two half widths.
  const profile = [
    [0.058, -0.055, 0.09, 0.127],
    [0.145, -0.068, 0.107, 0.137],
    [0.235, -0.05, 0.09, 0.133],
    [0.332, -0.007, 0.078, 0.113],
    [0.38, 0.014, 0.08, 0.095],
    [0.453, 0.03, 0.059, 0.073],
    [0.516, 0.044, 0.052, 0.054],
  ] as const;
  const vertices: number[] = [],
    faces: number[] = [];
  for (const [y, z, width, depth] of profile) {
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6;
      const k = vertices.length / 3;
      vertices.push(Math.cos(angle) * width, y, z + Math.sin(angle) * depth);
      const next = i === 11 ? k - 11 : k + 1;
      if (k >= 12) faces.push(k - 12, k, next, k - 12, next, next - 12);
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  body.setIndex(faces);
  b.part(body, 'stone', 0, 0, 0, plain);

  for (const side of [-1, 1]) {
    b.ball(0.079, 'stone', side * 0.074, 0.149, -0.058, [0.76, 1.28, 1.36], {
      ...plain,
      rotation: [0.42, 0, 0],
    });
    b.beam(
      [side * 0.047, 0.334, 0.038],
      [side * 0.04, 0.084, 0.099],
      0.037,
      'stoneLight',
      0.021,
      plain,
      9,
    );
    b.ball(
      0.027,
      'stoneLight',
      side * 0.04,
      0.076,
      0.122,
      [1, 0.74, 1.68],
      plain,
    );
  }
  // A broad brush swept up along the flank, with a single tapered tip.
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.127, -0.134),
    new THREE.Vector3(0.123, 0.119, -0.127),
    new THREE.Vector3(0.177, 0.211, -0.092),
    new THREE.Vector3(0.161, 0.348, -0.078),
    new THREE.Vector3(0.21, 0.451, -0.111),
  ]);
  const tail = new THREE.TubeGeometry(curve, 16, 0.068, 8);
  const pos = tail.getAttribute('position');
  const point = new THREE.Vector3();
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const centre = curve.getPointAt(t);
    const width =
      (0.53 + 0.59 * Math.sin(Math.PI * t)) *
      (1 - THREE.MathUtils.smoothstep(t, 0.57, 1));
    for (let j = 0; j <= 8; j++) {
      const k = i * 9 + j;
      point.fromBufferAttribute(pos, k).lerp(centre, 1 - width);
      pos.setXYZ(k, point.x, point.y, point.z);
    }
  }
  tail.computeVertexNormals();
  b.part(tail, 'stone', 0, 0, 0, plain);

  // The slight turn keeps the tapered muzzle visible from the approach.
  const pose = new THREE.Matrix4()
    .makeRotationY(0.32)
    .setPosition(0, 0.532, 0.055);
  b.withTransform(pose, () => {
    b.ball(0.085, 'stone', 0, 0, 0, [1, 0.97, 1.13], plain, 2);
    const snout = 0.178;
    b.beam(
      [0, -0.013, 0.045],
      [0, -0.032, snout],
      0.042,
      'stone',
      0.016,
      plain,
      9,
    );
    b.ball(0.014, 'roofEdge', 0, -0.026, snout, [1, 0.73, 0.82], plain);
    for (const side of [-1, 1]) {
      const tilt = -side * 0.21;
      b.cylinder(0.049, 0.003, 0.129, 'stone', side * 0.059, 0.087, -0.027, 6, {
        ...plain,
        rotation: [-0.21, 0, tilt],
        scale: [1, 1, 0.67],
      });
      b.cylinder(0.03, 0.001, 0.085, 'mortar', side * 0.058, 0.089, -0.012, 6, {
        ...plain,
        rotation: [-0.32, 0, tilt],
        scale: [1, 1, 0.62],
      });
      b.beam(
        [side * 0.036, 0.002, 0.087],
        [side * 0.069, 0.017, 0.056],
        0.006,
        'roofEdge',
        0.002,
        plain,
      );
    }
  });
  const statue = b.build(shared, ramp);
  statue.name = 'fox-statue';
  statue.position.set(0, 0.4225, 0.082);
  return statue;
}

export function shrineSpirit(shared: SharedUniforms, ramp: THREE.Texture) {
  const root = new THREE.Group();
  root.name = 'shrine-spirit';
  root.position.set(hokora.x, hokora.y, hokora.z);
  root.rotation.y = hokora.yaw;
  root.scale.setScalar(hokora.scale);
  const statue = stoneFox(shared, ramp);
  const stone = statue.getObjectByName('paint-still') as THREE.Mesh<
    THREE.BufferGeometry,
    THREE.MeshToonMaterial
  >;
  // Keep the incised features dark while the pale stone catches warm light.
  const material = stone.material;
  material.emissive.setHex(0xffd69a);
  const compile = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'shrine-stone-fox';
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb;',
    );
  };
  root.add(statue);

  // Camera-facing motes, the halo and a pool of light on the wooden floor.
  const vertices: number[] = [];
  for (let i = 0; i < 8; i++) {
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ] as const)
      vertices.push(u, v, i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1);
  const night = { value: 0 };
  const lights = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { time: shared.time, night },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
      uniform float time,night;
      varying vec2 local;
      varying float strength;
      void main(){
        local=position.xy;
        float i=position.z;
        vec3 p=vec3(0.,.736,.045);
        float radius=.48;
        strength=.035+night*.14;
        if(i==0.) {
          p=vec3(local.x*.52,.426,.07-local.y*.45);
          radius=0.;
          strength=.035+night*.17;
        } else if(i>1.){
          float cycle=fract(time*(.128+i*.004)+i*.113+.28);
          float age=clamp(cycle*2.2,0.,1.);
          p+=vec3(cos(i*9.+age*1.7)*.32,age*.68-.24,.21*sin(i*8.+age));
          radius=.026;
          strength=sin(age*3.14159)*.67;
        }
        vec4 eye=modelViewMatrix*vec4(p,1.);
        eye.xy+=local*radius*${hokora.scale};
        gl_Position=projectionMatrix*eye;
      }`,
      fragmentShader: `
      varying vec2 local;
      varying float strength;
      void main(){
        float fade=1.-smoothstep(0.,1.,length(local));
        gl_FragColor=vec4(1.,.48,.08,clamp(strength*fade*fade,0.,1.));
        #include <colorspace_fragment>
      }`,
    }),
  );
  root.add(lights);
  function update(day: number) {
    night.value = 1 - day;
    material.emissiveIntensity = 0.055 + 0.18 * night.value;
  }
  update(1);
  return { root, update };
}
