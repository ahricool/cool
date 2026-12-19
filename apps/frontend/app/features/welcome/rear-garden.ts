import { lookout, terrace } from './layout';
import { buildLantern, railing, smallGable } from './structures';
import { seeded, type ToonBuilder } from './toon';

export function buildRearGarden(b: ToonBuilder) {
  const y = terrace.top;
  const { half, end } = lookout;
  const random = seeded(428);
  const length = terrace.back - end;
  for (let i = 0; i < 14; i++) {
    b.box(
      2 * half,
      0.12,
      length / 14 - 0.007,
      i % 3 ? 'wood' : 'woodLight',
      0,
      y - 0.06,
      end + ((i + 0.5) * length) / 14,
    );
  }
  railing(
    b,
    [
      [-half, terrace.back],
      [-half, end],
      [half, end],
      [half, terrace.back],
    ],
    y,
    0.62,
  );
  for (const side of [-1, 1]) {
    const x = side * (half - 0.15);
    b.box(0.14, 1.37, 0.14, 'woodDark', x, y - 0.68, end + 0.25);
    b.beam(
      [x, y - 0.24, end + 0.25],
      [x, y - 2.1, terrace.back + 0.4],
      0.105,
      'redDark',
    );
    b.beam(
      [x, y - 1.27, end + 0.25],
      [x, y - 0.13, terrace.back],
      0.08,
      'wood',
    );
    railing(
      b,
      [
        [side * half, terrace.back],
        [side * 3.64, terrace.back],
      ],
      y,
    );
    buildLantern(b, x, y, terrace.back - 0.32);
    for (let i = 0; i < 10; i++)
      b.slab(
        0.59,
        0.4,
        0.045,
        y + 0.018,
        i % 2 ? 'slab' : 'stoneLight',
        side * 3.08,
        -1.68 - i * 0.52,
        0.16,
        { outline: false },
      );
  }
  for (let i = 0; i < 10; i++)
    b.slab(
      0.48,
      0.62,
      0.04,
      y + 0.022,
      i % 2 ? 'slabDark' : 'slab',
      -2.4 + i * 0.53,
      -6.63,
      0.14,
      { outline: false },
    );
  // Moss and a few drifts of petals at the foot of the rear veranda.
  for (let i = 0; i < 78; i++) {
    const px = (random() - 0.57) * 5.66;
    const pz = -5.82 - random() * 1.95;
    const onPaving = pz > -6.96 && pz < -6.3;
    b.ball(
      0.047,
      i % 3 ? 'blossomPaint' : 'blossomLight',
      px,
      y + (onPaving ? 0.031 : 0.009),
      pz,
      [1.1, 0.18, 0.65],
      { still: true, outline: false, rotation: [0, i * 1.92, 0] },
      0,
    );
    if (i % 6 === 0)
      b.ball(
        0.13 + random() * 0.09,
        i % 4 ? 'shrubGreen' : 'moss',
        px,
        y + 0.06,
        -5.86,
        [1.17, 0.87, 1],
        { outline: false },
        1,
      );
  }
  // A small wayside shrine flanked by two votive lamps.
  const x = 2.96,
    z = -7.23;
  b.slab(1.13, 0.84, 0.17, y + 0.17, 'stoneDark', x, z);
  b.box(0.8, 0.87, 0.56, 'redDark', x, y + 0.58, z);
  b.box(0.63, 0.64, 0.07, 'woodDark', x, y + 0.57, z + 0.3);
  for (const side of [-1, 1]) {
    b.box(0.26, 0.54, 0.05, 'wood', x + side * 0.14, y + 0.56, z + 0.35);
    b.ball(0.033, 'gold', x + side * 0.06, y + 0.55, z + 0.39);
    b.cylinder(0.067, 0.067, 0.84, 'red', x + side * 0.4, y + 0.57, z + 0.28);
    b.ball(0.087, 'glow', x + side * 0.46, y + 0.34, z + 0.33);
  }
  for (const side of [-1, 1]) {
    b.box(0.075, 0.86, 0.08, 'red', x + side * 0.35, y + 0.6, z - 0.295);
    b.box(0.64, 0.07, 0.1, 'woodLight', x, y + 0.64 + side * 0.29, z - 0.3);
  }
  b.box(0.55, 0.45, 0.04, 'woodDark', x, y + 0.63, z - 0.3);
  for (let i = -2; i <= 2; i++)
    b.box(0.042, 0.43, 0.042, 'red', x + i * 0.102, y + 0.63, z - 0.33);
  smallGable(b, x, y + 1.35, z, 1.32, 1.22);
  for (let i = 0; i < 27; i++) {
    const px = -3.55 + random() * 1.4,
      pz = -7.72 + random() * 0.66;
    b.ball(
      0.06 + random() * 0.18,
      i % 4 ? 'moss' : 'stoneDark',
      px,
      y + 0.04,
      pz,
      [1, 0.86, 1],
      { outline: false },
      0,
    );
  }
}
