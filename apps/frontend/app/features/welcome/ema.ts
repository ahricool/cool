import * as THREE from 'three';
import type { Weather } from './world';
import { palette, ToonBuilder, type SharedUniforms, type Tone } from './toon';

// Local pixels. Each plaque pivots about its upper eyelet.
const CORD_RED = 0xbf2a4f; // Sampled from Sparkle's clothing texture.
const CORD_WIDTH = 8;
const WIDTH = 214;
const HEIGHT = 128;
const EYE = 14;
const FOOT = HEIGHT - EYE - 10;
const PITCH = HEIGHT + 16;
// Keep the responsive fit tied to the design canvas, independent of the artwork.
const MIN_LAYOUT_HEIGHT = 618;
const PLAQUE_SCALE = 0.9;
// The doll inherits the plaque scale. Cancel it to size the doll independently.
const DOLL_SCALE = 1.5 / PLAQUE_SCALE;
const HEAD_CENTER = 37;
const HEAD_RADIUS = 19;
const HEAD_TOP = HEAD_CENTER - HEAD_RADIUS;
const CORD_LENGTH = HEIGHT + HEAD_TOP;
// From the first roof to the last eyelet, plus the folded cloth and head.
const SOLID_LENGTH = 2 * PITCH + EYE + FOOT + (92 - HEAD_TOP) * DOLL_SCALE;

function paint(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas');
  canvas.width = width * 3;
  canvas.height = height * 3;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(3, 3);
  draw(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** Paint the knot and the long grain that bends around it in plaque space. */
function woodGrain(ctx: CanvasRenderingContext2D, index: number) {
  const wood = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  wood.addColorStop(0, '#f7dcad');
  wood.addColorStop(0.68, '#f0cfa0');
  wood.addColorStop(1, '#eac495');
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Cut each face at a different point along the same grain.
  ctx.save();
  if (index === 0) ctx.transform(1, 0.055, 0, 1, 0, 1);
  if (index === 1) ctx.transform(-1.08, -0.04, 0, 1, WIDTH + 36, 0);
  const rings = [
    'M130 68 C132 63 146 63 157 66 C166 67 170 71 169 75 C167 80 154 79 145 77 C138 75 128 72 130 68 Z',
    'M116 66 C121 59 152 53 165 59 C178 64 185 72 183 77 C178 85 162 93 148 87 C133 82 112 74 116 66 Z',
    'M106 62 C117 54 148 46 163 49 C181 52 183 58 194 67 C208 77 188 92 174 97 C160 104 142 99 127 90 C110 82 96 74 106 62 Z',
    'M82 66 C109 44 149 36 171 40 C185 45 206 57 210 72 C215 93 183 111 161 109 C138 107 128 97 108 89 C92 81 84 75 82 66 Z',
  ];
  const grain = [
    'M-1 32 C58 26 116 14 159 11',
    'M-3 44 C64 49 119 23 181 20',
    'M-1 58 C45 59 67 65 91 55 C120 39 166 17 217 43',
    'M-2 73 C49 72 66 72 85 88 C110 111 169 131 220 99',
    'M-1 89 C74 80 75 111 135 130',
    'M-1 95 C53 90 78 118 106 131',
    'M-1 104 C38 103 54 114 81 130',
    'M-2 112 C26 114 43 123 55 130',
  ];
  ctx.lineJoin = 'round';
  for (const [i, path] of [...rings, ...grain].entries()) {
    const line = new Path2D(path);
    if (i === 0) {
      ctx.fillStyle = '#b6773430';
      ctx.fill(line);
    }
    ctx.strokeStyle = '#a8642310';
    ctx.lineWidth = 5;
    ctx.stroke(line);
    ctx.strokeStyle = i < rings.length ? '#ad69263c' : '#b7793534';
    ctx.lineWidth = i % 3 === 0 ? 2.6 : 1.75;
    ctx.stroke(line);
  }
  ctx.restore();
}

function printFace(shape: THREE.Shape, index: number) {
  const map = paint(WIDTH, HEIGHT, (ctx) => {
    woodGrain(ctx, index);

    const dot = (x: number, y: number, r: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    if (index === 0) {
      dot(21, HEIGHT - 11, 14, '#e88e60');
      ctx.fillStyle = '#fff0c2';
      ctx.fillRect(0, HEIGHT - 14, 36, 3);
      ctx.fillRect(19, HEIGHT - 8, 29, 2);
    } else if (index === 1) {
      for (const [x, y, r] of [
        [0, HEIGHT - 19, 12],
        [13, HEIGHT - 13, 10],
        [26, HEIGHT - 8, 8],
        [39, HEIGHT - 2, 6],
      ] as const) {
        dot(x, y, r + 2, '#fff4ce');
        dot(x, y, r, '#92c1bd');
      }
    } else {
      for (const [x, y, size] of [
        [17, HEIGHT - 23, 7],
        [36, HEIGHT - 11, 4],
        [192, 46, 6],
        [178, 37, 3],
      ] as const) {
        for (let i = 0; i < 5; i++) {
          const a = (2 * Math.PI * i) / 5;
          dot(
            x + Math.sin(a) * size,
            y - Math.cos(a) * size,
            size * 0.69,
            '#e89079',
          );
        }
        dot(x, y, size * 0.43, '#fff2cb');
      }
    }
    ctx.beginPath();
    for (const p of shape.getPoints()) ctx.lineTo(p.x + WIDTH / 2, EYE - p.y);
    ctx.closePath();
    ctx.strokeStyle = '#fff2c8';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = '#80452c';
    ctx.lineWidth = 3;
    ctx.stroke();
    for (const y of [EYE, EYE + FOOT]) {
      dot(WIDTH / 2, y, 6.3, '#fff3c9');
      dot(WIDTH / 2, y - 0.7, 5.5, '#6a3925');
    }
  });
  // ExtrudeGeometry writes local XY positions into the cap UVs.
  map.repeat.set(1 / WIDTH, 1 / HEIGHT);
  map.offset.set(0.5, 1 - EYE / HEIGHT);
  return map;
}

function plaques() {
  const face = new THREE.Shape();
  face.moveTo(-3, 13);
  face.quadraticCurveTo(0, 14, 3, 13);
  face.lineTo(104, -15);
  face.quadraticCurveTo(107, -16, 107, -19);
  const bottom = EYE - HEIGHT;
  face.lineTo(107, bottom + 4);
  face.quadraticCurveTo(107, bottom, 103, bottom);
  face.lineTo(-103, bottom);
  face.quadraticCurveTo(-107, bottom, -107, bottom + 4);
  face.lineTo(-107, -19);
  face.quadraticCurveTo(-107, -16, -104, -15);
  face.closePath();
  const geometry = new THREE.ExtrudeGeometry(face, {
    depth: 7,
    bevelEnabled: false,
  });
  // A slight shear exposes the bottom edge without tilting the control surface.
  geometry.translate(0, 0, -7);
  geometry.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, 0, 0.55));
  const edge = new THREE.MeshBasicMaterial({ color: palette.wood });
  return [0, 1, 2].map(
    (i) =>
      new THREE.Mesh(geometry, [
        new THREE.MeshBasicMaterial({ map: printFace(face, i) }),
        edge,
      ]),
  );
}

/** Teru teru bozu, hanging from the last eyelet by the crown of its head. */
function createSunDoll(
  shared: SharedUniforms,
  ramp: THREE.Texture,
  cordMaterial: THREE.MeshBasicMaterial,
) {
  const b = new ToonBuilder();
  // Off-white cotton with a slightly warmer cast in the folds.
  const fabric = new THREE.MeshMatcapMaterial({
    matcap: paint(64, 64, (ctx) => {
      const light = ctx.createRadialGradient(22, 18, 0, 22, 18, 49);
      light.addColorStop(0.46, '#f1eee7');
      light.addColorStop(0.69, '#e6e2db');
      light.addColorStop(0.8, '#d2ccc5');
      light.addColorStop(1, '#c1bcb7');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, 64, 64);
    }),
  });
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(HEAD_RADIUS, 28, 18),
    fabric,
  );
  head.position.y = -HEAD_CENTER;
  // The pleats flare below the neck, lifting the hem between the folds.
  const cloth = new THREE.CylinderGeometry(6, 22, 32, 48, 5);
  const vertices = cloth.getAttribute('position');
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i);
    const t = (16 - y) / 32;
    const fold = Math.cos(7 * Math.atan2(x, z));
    const flare = 1 + t * (0.14 * fold - 0.23 * (1 - t));
    vertices.setXYZ(i, x * flare, y - 2.5 * t * t * fold, z * flare);
  }
  cloth.computeVertexNormals();
  // A separate neck pivot lets the cloth trail the head.
  const skirt = new THREE.Mesh(cloth.translate(0, -16, 0), fabric);
  skirt.position.y = -54;
  // A single strand wraps behind the neck and crosses at the front.
  const thread = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4, -10, 10.8),
    new THREE.Vector3(-2.5, -6, 9),
    new THREE.Vector3(1.6, -2.5, 9.5),
    new THREE.Vector3(0, -1.6, 7.1),
    new THREE.Vector3(-5, -1.8, 5),
    new THREE.Vector3(-7.1, -1.8, 0),
    new THREE.Vector3(0, -1.8, -7.1),
    new THREE.Vector3(7.1, -1.8, 0),
    new THREE.Vector3(5, -1.8, 5),
    new THREE.Vector3(-1.5, -2.1, 7.8),
    new THREE.Vector3(0, -4.5, 10.6),
    new THREE.Vector3(3, -6, 9.5),
    new THREE.Vector3(4.5, -8, 10),
  ]);
  // The hanging cord is outside the scaled doll. Match its world-space diameter.
  const neckCord = new THREE.Mesh(
    new THREE.TubeGeometry(thread, 64, CORD_WIDTH / (2 * DOLL_SCALE), 12),
    cordMaterial,
  );
  skirt.add(neckCord);
  const flat = { outline: false };
  for (const side of [-1, 1]) {
    b.ball(2.15, 'roofEdge', side * 7, -36, 18, [1, 1.35, 0.6], flat);
    b.ball(3, 'blossomDeep', side * 11, -41, 16, [1.15, 0.65, 0.5], {
      ...flat,
      still: true,
    });
  }
  const smile = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-4, -40, 19),
    new THREE.Vector3(0, -46, 19),
    new THREE.Vector3(4, -40, 19),
  );
  b.part(new THREE.TubeGeometry(smile, 10, 1.15, 6), 'roofEdge', 0, 0, 0, flat);
  const doll = b.build(shared, ramp, { castShadow: false });
  doll.add(head, skirt);
  doll.scale.setScalar(DOLL_SCALE);
  // Always deform from the sewn shape. The neck stays pinned while the
  // loose hem bends and ripples a little later than the upper folds.
  const rest = vertices.array.slice();
  const pleats = Array.from({ length: vertices.count }, (_, i) => ({
    weight: THREE.MathUtils.clamp(-vertices.getY(i) / 32, 0, 1) ** 2,
    phase: 3 * Math.atan2(vertices.getX(i), vertices.getZ(i)),
  }));
  function flutterHem(time: number, wind: number, strength: number) {
    for (const [i, { weight, phase }] of pleats.entries()) {
      const ripple = Math.sin(phase + 4.6 * time - weight * 1.4) * strength;
      vertices.setXYZ(
        i,
        rest[i * 3]! + weight * (6 * wind + 1.6 * ripple),
        rest[i * 3 + 1]! + weight * (2.1 * ripple + 2 * wind * wind),
        rest[i * 3 + 2]! + weight * ripple * 2.4,
      );
    }
    vertices.needsUpdate = true;
    cloth.computeVertexNormals();
  }
  return { doll, skirt, flutterHem };
}

function createBell() {
  const bell = new THREE.Group();
  const sphere = new THREE.SphereGeometry(1, 24, 16);
  function bead(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: number,
  ) {
    const mesh = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color }));
    mesh.scale.set(w, h, 1);
    mesh.position.set(x, y, z);
    bell.add(mesh);
  }
  bead(0, -9, 9, 5, 2, palette.gold);
  bead(0, -22, 10, 14, 14, 0x793821);
  bead(0, -22, 12, 12.5, 12.5, 0xe59636);
  bead(-1, -20, 14, 11.5, 10.5, 0xffda70);
  bead(-5, -16, 16, 3.5, 2.4, 0xfff8cd);
  bead(1, -25, 16, 3, 3, 0x713624);
  bead(1, -30, 17, 1, 5, 0x713624);
  return bell;
}

/** Five round petals around a gold heart, facing the viewer. */
function flower(
  b: ToonBuilder,
  x: number,
  y: number,
  z: number,
  r: number,
  spin: number,
  tone: Tone = 'blossom',
) {
  for (let i = 0; i < 5; i++) {
    const a = spin + (i / 5) * Math.PI * 2;
    b.ball(
      r * 0.52,
      tone,
      x + Math.cos(a) * r * 0.55,
      y + Math.sin(a) * r * 0.55,
      z,
      [1, 0.78, 0.4],
      { rotation: [0, 0, a] },
    );
  }
  b.ball(r * 0.24, 'gold', x, y, z + r * 0.12, [1, 1, 0.5], { outline: false });
}

/** A red arrow pointing up and to the right, out of the scene. */
function exitArrow(b: ToonBuilder, x: number, y: number) {
  const tip: THREE.Vector3Tuple = [x + 0.19, y + 0.19, 0.17];
  const options = { outline: false };
  b.beam([x - 0.2, y - 0.2, 0.17], tip, 0.05, 'redDark', 0.05, options);
  b.beam(tip, [x - 0.08, y + 0.19, 0.17], 0.05, 'redDark', 0.05, options);
  b.beam(tip, [x + 0.19, y - 0.08, 0.17], 0.05, 'redDark', 0.05, options);
}

/** One clock hand pointing up from the pivot. */
function hand(
  length: number,
  width: number,
  tone: Tone,
  shared: SharedUniforms,
  ramp: THREE.Texture,
) {
  const b = new ToonBuilder();
  b.box(width, length, 0.03, tone, 0, length / 2 - width / 2, 0, {
    outline: false,
  });
  return b.build(shared, ramp, { castShadow: false });
}

/** The original toon controls, placed in the local coordinates of each ema. */
function addIcons(
  boards: THREE.Object3D[],
  shared: SharedUniforms,
  ramp: THREE.Texture,
) {
  const [time, weather, home] = boards;
  const center = EYE - HEIGHT / 2 - 5;
  function place(icon: THREE.Object3D, x: number, y: number, size = 110) {
    icon.position.set(x, y, 12);
    icon.scale.setScalar(size);
    return icon;
  }
  const dial = new ToonBuilder();
  dial.cylinder(0.21, 0.21, 0.08, 'paper', 0, 0, 0, 24, {
    rotation: [Math.PI / 2, 0, 0],
  });
  const clock = dial.build(shared, ramp, { castShadow: false });
  const hourHand = hand(0.13, 0.05, 'woodDark', shared, ramp);
  const minuteHand = hand(0.18, 0.038, 'redDark', shared, ramp);
  hourHand.position.z = 0.06;
  minuteHand.position.z = 0.1;
  const pause = new ToonBuilder();
  for (const x of [-0.062, 0.062])
    pause.box(0.065, 0.21, 0.03, 'redDark', x, 0, 0.08, { outline: false });
  const bars = pause.build(shared, ramp, { castShadow: false });
  bars.visible = false;
  clock.add(hourHand, minuteHand, bars);
  const track = new ToonBuilder();
  track.box(1.05, 0.065, 0.04, 'woodDark', 0, 0, 0, { outline: false });
  const thumbBuilder = new ToonBuilder();
  flower(thumbBuilder, 0, 0, 0.15, 0.14, 0.3);
  const thumb = thumbBuilder.build(shared, ramp, { castShadow: false });
  time!.add(
    place(clock, -65, center),
    place(track.build(shared, ramp, { castShadow: false }), 26, center, 100),
    place(thumb, 0, center),
  );

  const addSun = (b: ToonBuilder) => {
    b.ball(0.1, 'gold', 0, 0, 0, [1, 1, 0.5]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.box(
        0.04,
        0.07,
        0.03,
        'gold',
        Math.cos(a) * 0.18,
        Math.sin(a) * 0.18,
        0,
        {
          rotation: [0, 0, a - Math.PI / 2],
          outline: false,
        },
      );
    }
  };
  const clearBuilder = new ToonBuilder();
  addSun(clearBuilder);
  const clearIcon = clearBuilder.build(shared, ramp, { castShadow: false });
  const rainBuilder = new ToonBuilder();
  rainBuilder.ball(0.11, 'cloud', -0.08, -0.02, 0.04, [1, 0.85, 0.5]);
  rainBuilder.ball(0.13, 'cloud', 0.05, 0.03, 0.06, [1, 0.9, 0.5]);
  rainBuilder.ball(0.09, 'cloud', 0.15, -0.04, 0.05, [1, 0.85, 0.5]);
  for (const [x, y] of [
    [-0.09, -0.17],
    [0.03, -0.2],
    [0.14, -0.16],
  ] as const)
    rainBuilder.ball(0.035, 'water', x, y, 0.08, [0.8, 1.5, 0.6], {
      outline: false,
    });
  const rainIcon = rainBuilder.build(shared, ramp, { castShadow: false });

  const snowBuilder = new ToonBuilder();
  // Six forked arms, with a blue edge against the light wood.
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const point = (r: number, side: number, z: number): THREE.Vector3Tuple => [
      r * Math.sin(a) + side * Math.cos(a),
      r * Math.cos(a) - side * Math.sin(a),
      z,
    ];
    for (const [z, radius, tone] of [
      [0, 0.034, 'navy'],
      [0.05, 0.021, 'cloud'],
    ] as const) {
      snowBuilder.beam(
        point(0, 0, z),
        point(0.235, 0, z),
        radius,
        tone,
        radius,
        { outline: false },
      );
      for (const side of [-1, 1])
        snowBuilder.beam(
          point(0.106, 0, z),
          point(0.174, side * 0.075, z),
          radius,
          tone,
          radius,
          { outline: false },
        );
    }
  }
  const snowIcon = snowBuilder.build(shared, ramp, { castShadow: false });
  const weatherX = { clear: -WIDTH / 3, rain: 0, snow: WIDTH / 3 };
  const selected = new ToonBuilder();
  selected.box(0.41, 0.05, 0.02, 'redDark', 0, 0, 0, { outline: false });
  const marker = selected.build(shared, ramp, { castShadow: false });
  weather!.add(
    place(clearIcon, weatherX.clear, center + 2, 98),
    place(rainIcon, weatherX.rain, center + 6, 98),
    place(snowIcon, weatherX.snow, center + 2, 98),
    place(marker, weatherX.clear, center - 30),
  );
  const arrow = new ToonBuilder();
  exitArrow(arrow, 0, 0);
  home!.add(
    place(arrow.build(shared, ramp, { castShadow: false }), 0, center, 98),
  );

  return {
    setHour(hour: number) {
      hourHand.rotation.z = -((hour % 12) / 12) * Math.PI * 2;
      minuteHand.rotation.z = -(hour % 1) * Math.PI * 2;
      thumb.position.x = -26 + (hour / 24) * 104;
      thumb.rotation.z = -(hour / 24) * Math.PI * 2;
    },
    setClockPaused(paused: boolean) {
      hourHand.visible = minuteHand.visible = !paused;
      bars.visible = paused;
    },
    setWeather(value: Weather) {
      marker.position.x = weatherX[value];
    },
    spin(time: number) {
      clearIcon.rotation.z = time * 0.25;
    },
  };
}

const OPEN_SECONDS = 3.3;
const CLOSE_SECONDS = 1.35;

// Travel is measured from the resting doll (0) to the open menu (1).
// The short initial pull gives way to the weight of the three plaques.
function drop(time: number, from: number) {
  const impact = 0.72;
  if (time < impact) {
    const tug = 0.042 * Math.sin(Math.PI * Math.min(1, time / 0.22));
    return THREE.MathUtils.lerp(from, 1, (time / impact) ** 2) + tug;
  }
  const t = time - impact;
  return 1 + 0.146 * Math.exp(-2.9 * t) * Math.sin(9.5 * t);
}

function retract(time: number, from: number) {
  const tug = 0.055 * Math.sin(Math.PI * Math.min(1, time / 0.32));
  const pull = THREE.MathUtils.smoothstep(time, 0.15, 0.69);
  const t = Math.max(0, time - 0.69);
  return (
    from * (1 - pull) + tug - 0.057 * Math.exp(-5.6 * t) * Math.sin(13 * t)
  );
}

/** Smooth, irregular changes in wind pressure, with occasional lulls. */
function breeze(interval: number) {
  let from = 0,
    target = 0,
    elapsed = 0,
    duration = 0;
  return (dt: number) => {
    elapsed += dt;
    if (elapsed >= duration) {
      elapsed -= duration;
      duration = interval * (0.65 + Math.random() * 0.8);
      from = target;
      target = THREE.MathUtils.clamp(
        Math.random() * 2 - 1 - from * 0.35,
        -1,
        1,
      );
    }
    return THREE.MathUtils.lerp(
      from,
      target,
      THREE.MathUtils.smoothstep(elapsed, 0, duration),
    );
  };
}

export function createEmaChain(shared: SharedUniforms, ramp: THREE.Texture) {
  const root = new THREE.Group();
  root.name = 'ema-chain';
  root.visible = false;
  const boards = plaques();
  const icons = addIcons(boards, shared, ramp);
  const string = new THREE.Mesh(
    new THREE.PlaneGeometry(CORD_WIDTH, 1),
    new THREE.MeshBasicMaterial({ color: CORD_RED }),
  );
  const cords = boards.map(() => string.clone());
  // The long cord pivots at the lowest eyelet.
  const pendant = new THREE.Group();
  const { doll, skirt, flutterHem } = createSunDoll(
    shared,
    ramp,
    string.material,
  );
  pendant.add(string, doll);
  // The bells sit directly on the top edge of the first plaque.
  const left = createBell();
  const right = left.clone();
  left.position.set(-1.5, 37.5, 5);
  right.position.set(1.5, 37.5, 5);
  left.scale.setScalar(1.74);
  right.scale.setScalar(1.6);
  boards[0]!.add(left, right);
  root.add(...boards, ...cords, pendant);

  let rows: HTMLElement[] = [];
  let trigger: HTMLElement;
  const neck = new THREE.Vector3();
  let scale = 1,
    cord = 0,
    extraCord = 0,
    travel = 0,
    top = 0,
    elapsed = CLOSE_SECONDS,
    extension = 0,
    startExtension = 0;
  const angles = [0, 0, 0, 0];
  const impulses = angles.slice();
  let startImpulses = impulses.slice();
  const gust = breeze(1.55);
  const eddy = breeze(0.46);
  const joints = [0.043, 0.05, 0.058, 0.135].map((range) => ({
    range,
    tilt: 0,
    velocity: 0,
  }));

  function drift(time: number, dt: number, reduced: boolean) {
    const air = reduced ? 0 : gust(dt);
    const flutter = reduced ? 0 : eddy(dt);
    // Damped spring at each eyelet. Lower joints inherit the motion above
    // them, but the light cloth catches short gusts more readily than wood.
    let upstream = air;
    for (const [i, joint] of joints.entries()) {
      if (reduced) joint.velocity = joint.tilt = 0;
      const target =
        0.7 * upstream + 0.3 * air + (i === 3 ? 0.42 : 0.08) * flutter;
      const frequency = 6.8 - i * 0.65;
      for (let remaining = dt; remaining > 0; remaining -= 1 / 60) {
        const step = Math.min(remaining, 1 / 60);
        const force = (target - joint.tilt) * frequency ** 2;
        joint.velocity += (force - 1.25 * frequency * joint.velocity) * step;
        joint.tilt += joint.velocity * step;
      }
      upstream = joint.tilt;
    }
    const kick =
      reduced || elapsed >= (rows.length ? OPEN_SECONDS : CLOSE_SECONDS)
        ? 0
        : Math.sin(10 * elapsed) * Math.exp(-2.6 * elapsed);
    const wind = reduced
      ? 0
      : 0.5 * upstream + 0.36 * flutter + 0.2 * Math.sin(time * 3.1);
    doll.rotation.y = 0.23 * upstream + 0.1 * flutter;
    skirt.rotation.z = -0.28 * upstream - 0.18 * flutter + 0.32 * kick;
    skirt.rotation.y = 0.24 * wind;
    skirt.rotation.x = 0.13 * flutter + 0.2 * kick;
    flutterHem(time, -wind + 0.6 * kick, reduced ? 0 : 0.52 + Math.abs(wind));
  }

  function layout(controls: HTMLElement, origin: DOMRect, unit: number) {
    trigger = controls.querySelector<HTMLElement>('.doll-toggle')!;
    const panel = controls.querySelector('.scene-menu');
    // Reverse from the actual pose even when clicked during a bounce.
    if (!!panel !== !!rows.length) {
      elapsed = 0;
      startExtension = extension;
      startImpulses = impulses.slice();
    }
    rows = panel ? Array.from(panel.querySelectorAll<HTMLElement>('.ema')) : [];
    const rect = controls.getBoundingClientRect();
    scale =
      PLAQUE_SCALE *
      Math.min(1, rect.width / WIDTH, rect.height / MIN_LAYOUT_HEIGHT);
    cord = Math.min(CORD_LENGTH, rect.height / scale - SOLID_LENGTH);
    const safeTop =
      controls.parentElement!.getBoundingClientRect().top - origin.top;
    top = (rect.top - origin.top) / scale;
    // Leave a short length of red cord above the doll, keeping the lowest
    // plaque behind the viewport even on short landscape screens.
    const peek = Math.min(cord * 0.52, top - (safeTop + 29) / scale);
    // Lower only the resting doll. Moving the whole retracted chain would
    // expose the last board above the cutout. Keep its full hit area usable
    // even when a short landscape viewport scales down the artwork.
    const neckBelowHead = (-skirt.position.y - HEAD_TOP) * DOLL_SCALE;
    extraCord =
      safeTop / scale +
      Math.max(
        0,
        (trigger.offsetHeight / 2 + 4) / scale - neckBelowHead - peek,
      );
    travel = top + EYE + 2 * PITCH + FOOT + cord - peek;
    const x = rect.right - origin.left - (WIDTH * scale) / 2;
    root.position.set(x / unit, -(rect.top - origin.top) / unit, 1);
    root.scale.setScalar(scale / unit);
    for (const row of rows) {
      row.style.width = WIDTH + 'px';
      row.style.height = HEIGHT + 'px';
      row.style.transformOrigin = `50% ${EYE}px`;
    }
    if (!root.visible) {
      root.visible = true;
      update(shared.time.value, 0, true);
    }
  }

  function connect(
    i: number,
    x: number,
    y: number,
    endX: number,
    endY: number,
  ) {
    const cord = cords[i]!;
    const length = Math.hypot(endX - x, endY - y);
    cord.position.set((x + endX) / 2, -(y + endY) / 2, 2);
    cord.rotation.z = Math.atan2(endX - x, endY - y);
    cord.scale.y = length;
  }

  function movePlaques(time: number, dt: number, reduced: boolean) {
    const open = rows.length > 0;
    const duration = open ? OPEN_SECONDS : CLOSE_SECONDS;
    elapsed = reduced ? duration : Math.min(duration, elapsed + dt);
    const moving = elapsed < duration;
    extension = !moving
      ? Number(open)
      : open
        ? drop(elapsed, startExtension)
        : retract(elapsed, startExtension);
    const offset = (extension - 1) * travel;
    drift(time, dt, reduced);
    // Superimpose the short entrance or exit impulse on the breeze.
    for (let i = 0; i < angles.length; i++) {
      const t = Math.max(0, elapsed - i * (open ? 0.115 : 0.05));
      const swing = open
        ? (0.18 + i * 0.045) *
          Math.sin(6 * t) *
          Math.exp(-1.95 * Math.max(0, t - 0.56))
        : -0.16 * Math.sin(8 * t) * Math.exp(-3.6 * t);
      const joint = joints[i]!;
      impulses[i] = moving
        ? swing + startImpulses[i]! * Math.exp(-8 * elapsed)
        : 0;
      // The hidden boards stop swinging at the slot. Only the loose
      // length of red cord continues to sway when the menu is closed.
      const free = i === 3 ? 1 : THREE.MathUtils.smoothstep(extension, 0, 0.85);
      // Leave more room to swing towards the scene than the screen edge.
      const turn = joint.tilt * joint.range + impulses[i]!;
      angles[i] = turn * free * (turn < 0 ? 0.62 : 1);
    }
    let x = 0,
      y = -top - 2;
    let nextX = -Math.sin(angles[0]!) * (top + EYE);
    let nextY = (top + EYE) * Math.cos(angles[0]!) - top + offset;
    for (const [i, board] of boards.entries()) {
      const angle = angles[i]!;
      connect(i, x, y, nextX, nextY);
      board.position.set(nextX, -nextY, 0);
      board.rotation.z = -angle;
      // The DOM is right-aligned. Scale about the same upper eye as the mesh.
      const dx = nextX * scale + ((1 - scale) * WIDTH) / 2;
      const dy = nextY * scale - EYE;
      if (open)
        rows[i]!.style.transform =
          `translate(${dx}px, ${dy}px) rotate(${angle}rad) scale(${scale})`;
      x = nextX - FOOT * Math.sin(angle);
      y = nextY + FOOT * Math.cos(angle);
      const joint = angles[i + 1]!;
      nextX = x - (PITCH - FOOT) * Math.sin(joint);
      nextY = y + (PITCH - FOOT) * Math.cos(joint);
    }
    const lag = angles[1]! - angles[0]!;
    left.rotation.z = -0.65 - lag;
    right.rotation.z = 0.69 - lag;
    pendant.position.set(x, -y, 3);
    const length = cord + extraCord * Math.max(0, 1 - extension);
    doll.position.y = HEAD_TOP * DOLL_SCALE - length;
    string.scale.y = length + 3;
    string.position.set(0, -string.scale.y / 2, -1);
  }

  function update(time: number, dt: number, reduced: boolean) {
    if (!root.visible) return;
    movePlaques(time, dt, reduced);
    icons.spin(time);
    pendant.rotation.z = -angles[3]! * 1.2;
    // Follow the hanging doll with the same native button in both poses.
    pendant.updateMatrix();
    neck
      .copy(skirt.position)
      .multiplyScalar(DOLL_SCALE)
      .add(doll.position)
      .applyMatrix4(pendant.matrix);
    const dx = (neck.x - WIDTH / 2) * scale;
    const dy = -neck.y * scale;
    trigger.style.transform = `translate(50%, -50%) translate(${dx}px, ${dy}px)`;
  }
  return {
    root,
    layout,
    update,
    setHour: icons.setHour,
    setClockPaused: icons.setClockPaused,
    setWeather: icons.setWeather,
  };
}
