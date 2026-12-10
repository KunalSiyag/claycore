// "Clay in a bottle": sand-bottle art done in plasticine on a white board. Coloured layers
// smeared in one by one with wavy tops, mountain peaks pushed up between them, a glass outline
// rolled around it, a cork, and the artist's leftover balls of colour lying beside it.
import { hex, slab, smear, rope, balls, smoothArea, rrect, poly, polyBB } from '../board/ops.js';
import { fill, curve, seg, stipple } from '../board/kit.js';
import { rng } from '../board/noise.js';

const qb = (a, c, b, n = 12) => curve((t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]], n);

export function bottle() {
  const ops = [], R = rng(21);
  const cx = 25;
  // the bottle's outline, clockwise from the top of the neck
  const L = cx - 7.4, Rr = cx + 7.4, nl = cx - 2.3, nr = cx + 2.3, bot = 4.0, sh = 18.6, nb = 23.6, top = 27.2;
  const outline = [
    ...seg(nl, top, nl, nb, 0.03, 1),
    ...qb([nl, nb], [L, nb - 0.4], [L, sh], 16).slice(1),
    ...seg(L, sh, L, bot + 2, 0.04, 2).slice(1),
    ...qb([L, bot + 2], [L, bot], [L + 2, bot], 8).slice(1),
    ...seg(L + 2, bot, Rr - 2, bot, 0.04, 3).slice(1),
    ...qb([Rr - 2, bot], [Rr, bot], [Rr, bot + 2], 8).slice(1),
    ...seg(Rr, bot + 2, Rr, sh, 0.04, 4).slice(1),
    ...qb([Rr, sh], [Rr, nb - 0.4], [nr, nb], 16).slice(1),
    ...seg(nr, nb, nr, top, 0.03, 5).slice(1),
  ];
  const glass = poly(outline);
  const inside = (x, y) => glass(x, y) - 0.42;

  // the artist rolls a ball of every colour first and sets them out on the right
  const cols = [0xc8553d, 0xe3a72f, 0xf2e3c6, 0x2a9d8f, 0x264653, 0xf28482, 0xe9c46a, 0x7b4b8c, 0x8fd0c9, 0xf4a261, 0x9d2f2f, 0x5fa8d3].map(hex);
  const pal = [];
  cols.forEach((c, k) => pal.push({ x: 41 + (k % 3) * 2.6 + R() * 0.6, y: 7 + Math.floor(k / 3) * 3.4 + R() * 0.6, r: 0.75 + R() * 0.25, col: c }));
  for (let k = 0; k < pal.length; k += 2) ops.push(balls({ list: pal.slice(k, k + 2), flat: 0.85 }));
  // ... and tries each colour with a thumb on the left
  cols.forEach((c, k) => ops.push(smear({ pts: seg(4.5, 29 - k * 2.05, 9.5 + R(), 29.2 - k * 2.05, 0.1, k), r: 0.6, col: c, load: 0.1, decay: 0.7, seed: 900 + k })));

  // the glass first: a pale rope rolled round the outline
  ops.push(rope({ pts: outline, r: 0.24, col: hex(0xd9e6ea), flat: 0.8, seed: 700, poses: 8, taper: 0 }));

  // the layers, bottom up, each with a wavy top
  const bands = [
    [cols[10], 5.6, 0.35, 0.9], [cols[0], 7.0, 0.7, 0.55], [cols[2], 8.0, 0.4, 1.3], [cols[1], 9.6, 0.9, 0.5],
    [cols[4], 11.0, 0.5, 0.8], [cols[3], 12.4, 0.8, 0.6], [cols[8], 13.4, 0.4, 1.1], [cols[5], 14.9, 0.9, 0.45],
    [cols[7], 16.2, 0.6, 0.75], [cols[9], 17.5, 0.7, 0.6], [cols[6], 18.9, 0.5, 0.9], [cols[11], 21.0, 0.6, 0.7],
  ];
  const tops = bands.map(([, y, a, f], k) => (x) => y + a * Math.sin(x * f + k * 1.7) + 0.25 * Math.sin(x * 2.1 + k));
  bands.forEach(([c], k) => {
    const lo = k ? tops[k - 1] : () => 0, hi = tops[k];
    const sdf = (x, y) => Math.min(inside(x, y), y - lo(x) + 0.15, hi(x) - y);
    ops.push(...fill({ sdf, bb: [L, bot, Rr, bands[k][1] + 1.2], dir: 0, r: 0.5, load: 0.13, seg: 3.6, seed: 300 + k, perPose: 3, col: c, lump: 0.35 }));
    ops.push(smoothArea({ sdf: (x, y) => Math.min(sdf(x, y), hi(x) - y - 0.25), bb: [L, k ? bands[k - 1][1] - 1.2 : bot, Rr, bands[k][1] + 1.2], k: 0.6, rad: 0.25, keep: 0.4 }));
    // peaks: the layer below pushed up into this one with a stick
    if ([2, 5, 8, 10].includes(k)) {
      const pc = bands[k - 1][0], ph = tops[k - 1], n = 2 + Math.floor(R() * 3);
      for (let p = 0; p < n; p++) {
        const x = L + 1.6 + R() * (Rr - L - 3.2), y0 = ph(x) - 0.3, ht = 1.1 + R() * 1.3, w = 0.45 + R() * 0.5;
        const tri = [[x - w, y0], [x + w, y0], [x + 0.15 * (R() - 0.5), y0 + ht]];
        ops.push(slab({ sdf: (xx, yy) => Math.min(poly(tri)(xx, yy), inside(xx, yy)), bb: polyBB(tri), h: 0.13, col: pc, inr: 0.3, round: 0.12, dome: 0, seed: 400 + k * 10 + p, poses: 1, prints: [], sink: 0.8 }));
      }
    }
  });

  // the glass: a pale rope round the outline, a shine smeared down one side, a lip and a cork
  ops.push(smear({ pts: seg(L + 1.2, sh - 1, L + 1.25, bot + 3, 0.05, 701), r: 0.28, col: hex(0xf8fbfb), load: 0.05, decay: 0.6, lump: 0.15, seed: 701 }));
  ops.push(smear({ pts: seg(L + 2.0, sh - 2.5, L + 2.05, sh - 7, 0.05, 702), r: 0.14, col: hex(0xf8fbfb), load: 0.04, decay: 0.6, lump: 0.1, seed: 702 }));
  ops.push(rope({ pts: seg(nl - 0.5, top, nr + 0.5, top, 0.03, 703), r: 0.3, col: hex(0xd0dfe4), flat: 0.8, seed: 703 }));
  const cork = rrect(nl + 0.15, top + 0.2, nr - 0.15, top + 3.4, 0.35);
  ops.push(slab({ sdf: cork, bb: [nl, top, nr, top + 3.5], h: 0.4, col: hex(0xb07a4a), col2: hex(0x98653b), inr: 1.6, round: 0.35, dome: 0.2, seed: 704 }));
  ops.push(...stipple({ sdf: cork, bb: [nl, top, nr, top + 3.5], n: 26, r: 0.06, d: 0.06, seed: 705, per: 26 }));
  // a twist of string round the neck
  ops.push(rope({ pts: seg(nl - 0.4, nb + 1.4, nr + 0.4, nb + 1.1, 0.04, 706), r: 0.13, col: hex(0xe8dcc0), col2: hex(0xb9a37a), twist: 0.5, flat: 0.85, seed: 706 }));
  ops.push(rope({ pts: curve((t) => [nr + 0.3 + 1.6 * t, nb + 1.1 - 2.2 * t + 0.4 * Math.sin(t * 6)], 20), r: 0.12, col: hex(0xe8dcc0), col2: hex(0xb9a37a), twist: 0.5, flat: 0.85, seed: 707 }));
  // a leftover snake rolled while testing
  ops.push(rope({ pts: curve((t) => [43 + 5 * t, 25 + 1.2 * Math.sin(t * 7)], 40), r: 0.35, col: cols[3], flat: 0.85, seed: 708 }));
  return { name: 'bottle', ops, focus: [25, 14], hero: [25, 12], over: { pos: [0, -9, 62], look: [0, 0, 0] } };
}
