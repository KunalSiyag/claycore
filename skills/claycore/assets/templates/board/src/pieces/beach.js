// "Sand fort": a seaside sandcastle pressed and smeared in plasticine on a white board.
import { hex, slab, smear, rope, balls, carve, smoothArea, rrect, circle, ellipse, poly, union, inter, polyBB } from '../board/ops.js';
import { fill, line, curve, seg, stipple, sprinkle, bricks, group } from '../board/kit.js';
import { rng, vn, clamp } from '../board/noise.js';

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function beach() {
  const ops = [], R = rng(11);
  const X0 = 4, X1 = 52, Y0 = 3.5, Y1 = 30.5;
  const frame = rrect(X0, Y0, X1, Y1, 0.6);
  const horizon = (x) => 17.6 + 0.12 * Math.sin(x * 0.4);
  const shore = (x) => 12.2 + 0.7 * Math.sin(x * 0.33 + 1.2) + 0.35 * Math.sin(x * 0.9);

  // 1. sky, light at the horizon, deeper overhead
  const skyLo = hex(0xcbe8f0), skyHi = hex(0x4f9ad6);
  const sky = (x, y) => Math.min(frame(x, y), y - horizon(x) + 0.3);
  ops.push(...fill({ sdf: sky, bb: [X0, 16.5, X1, Y1], dir: 0.02, r: 0.95, load: 0.11, seg: 5.5, seed: 1, perPose: 2,
    col: (x, y, r) => mix(skyLo, skyHi, clamp((y - 17.5) / 12.5 + (r() - 0.5) * 0.12)) }));

  // 2. sea, darker far out
  const seaFar = hex(0x2a76ab), seaNear = hex(0x39a7c3);
  const sea = (x, y) => Math.min(frame(x, y), horizon(x) - y + 0.15, y - shore(x) + 0.4);
  ops.push(...fill({ sdf: sea, bb: [X0, 10.5, X1, 18.2], dir: 0, r: 0.75, load: 0.11, seg: 5, seed: 2, perPose: 2,
    col: (x, y, r) => mix(seaNear, seaFar, clamp((y - 11.5) / 6 + (r() - 0.5) * 0.15)) }));

  // 3. sand, wet and darker at the water's edge
  const sandDry = hex(0xead29e), sandWet = hex(0xc8a56f);
  const sand = (x, y) => Math.min(frame(x, y), shore(x) - y);
  ops.push(...fill({ sdf: sand, bb: [X0, Y0, X1, 13.6], dir: 0.06, r: 1.0, load: 0.12, seg: 5, seed: 3, perPose: 2,
    col: (x, y, r) => mix(sandDry, sandWet, clamp(1 - (shore(x) - y) / 2.6 + (r() - 0.5) * 0.15)) }));

  // 4. the sun and its rays
  const sunC = [43.5, 25.6];
  ops.push(slab({ sdf: circle(sunC[0], sunC[1], 2.3), bb: [41.2, 23.3, 45.8, 27.9], h: 0.32, col: hex(0xf7c531), col2: hex(0xf3ae2a), inr: 2.3, round: 0.35, seed: 4 }));
  for (let k = 0; k < 11; k++) {
    const a = k / 11 * Math.PI * 2 + 0.2, r0 = 2.9, r1 = 4.1 + 0.5 * R();
    ops.push(smear({ pts: seg(sunC[0] + Math.cos(a) * r0, sunC[1] + Math.sin(a) * r0, sunC[0] + Math.cos(a) * r1, sunC[1] + Math.sin(a) * r1, 0.05, k), r: 0.34, col: hex(0xf5b52e), load: 0.1, decay: 0.7, seed: 40 + k, mask: frame }));
  }

  // 5. clouds: white lumps pressed and smudged sideways
  const cloud = (cx, cy, s, seed) => {
    const parts = [circle(cx, cy, 1.5 * s), circle(cx + 1.7 * s, cy + 0.5 * s, 1.8 * s), circle(cx + 3.6 * s, cy, 1.4 * s), ellipse(cx + 1.8 * s, cy - 0.5 * s, 3.4 * s, 0.9 * s)];
    ops.push(slab({ sdf: union(...parts), bb: [cx - 1.6 * s, cy - 1.5 * s, cx + 5.2 * s, cy + 2.4 * s], h: 0.22, col: hex(0xf6f4ee), col2: hex(0xe3e8ee), inr: 1.4 * s, round: 0.4, dome: 0.4, seed, prints: [{ x: cx + 1.5 * s, y: cy + 0.4 * s, a: seed, s: 1.0 }, { x: cx + 3.5 * s, y: cy, a: seed + 1, s: 0.9 }] }));
    ops.push(smear({ pts: line(cx + 4.4 * s, cx + 7.2 * s, (x) => cy - 0.2 * s + 0.1 * Math.sin(x)), r: 0.5 * s, col: hex(0xf3f3ef), load: 0.06, decay: 0.6, seed: seed + 5, lump: 0.2 }));
  };
  cloud(9, 25.5, 1.0, 51); cloud(22, 27.6, 0.8, 52); cloud(32, 23.8, 0.65, 53);

  // 6. gulls: little bent ropes
  for (const [gx, gy, s] of [[16, 22.5, 1], [19, 23.6, 0.75], [36.5, 27.6, 0.85]]) {
    ops.push(rope({ pts: curve((t) => [gx - 0.9 * s + 1.8 * s * t, gy + 0.45 * s * Math.abs(Math.sin(t * Math.PI * 2)) * (t < 0.5 ? 1 : 1)], 14), r: 0.09, col: hex(0x3b4350), flat: 0.7, seed: gx * 10 }));
  }

  // 7. the sea's wave lines (kept alive after the piece is finished)
  ops.push({ mark: 'liveStart' });
  ops.push(liveWaves({ X0, X1, horizon, shore, frame }));
  ops.push({ mark: 'liveEnd' });

  // 8. the fort
  const castle = hex(0xd9a95c), castleHi = hex(0xe4bd78), shadeC = hex(0xc48f45);
  const base = 5.0;
  const wall = rrect(15.5, base, 33.5, 12.8, 0.25);
  const tl = rrect(12.6, base, 17.4, 16.6, 0.25), tr = rrect(31.6, base, 36.4, 16.6, 0.25);
  const keep = rrect(20.8, base + 4, 28.2, 19.4, 0.25);
  const body = union(wall, tl, tr, keep);
  ops.push(...fill({ sdf: keep, bb: [20.8, base + 4, 28.2, 19.4], dir: 0, r: 0.6, load: 0.16, seg: 4, seed: 81, mix: 0.04, col: (x, y, r) => mix(castle, castleHi, r() * 0.6), lump: 0.5 }));
  ops.push(...fill({ sdf: wall, bb: [15.5, base, 33.5, 12.8], dir: 0, r: 0.65, load: 0.16, seg: 4.5, seed: 82, mix: 0.04, perPose: 2, col: (x, y, r) => mix(castle, castleHi, r() * 0.5), lump: 0.5 }));
  ops.push(...fill({ sdf: tl, bb: [12.6, base, 17.4, 16.6], dir: Math.PI / 2, r: 0.6, load: 0.17, seg: 4, seed: 83, mix: 0.04, col: (x, y, r) => mix(castle, shadeC, r() * 0.4), lump: 0.5 }));
  ops.push(...fill({ sdf: tr, bb: [31.6, base, 36.4, 16.6], dir: Math.PI / 2, r: 0.6, load: 0.17, seg: 4, seed: 84, mix: 0.04, col: (x, y, r) => mix(castle, shadeC, r() * 0.4), lump: 0.5 }));
  // thumbed smooth, so the walls read as packed sand, not as strokes
  ops.push(smoothArea({ sdf: body, bb: [12.4, base - 0.3, 36.6, 19.6], k: 0.85, rad: 0.35, keep: 0.22, poses: 3 }));
  // crenellations: little blocks pressed on top
  const cren = (x0, x1, y, n, s) => {
    const w = (x1 - x0) / (2 * n - 1);
    for (let k = 0; k < n; k++) {
      const a = x0 + k * 2 * w;
      ops.push(slab({ sdf: rrect(a, y - 0.3, a + w, y + 1.15, 0.18), bb: [a, y - 0.3, a + w, y + 1.15], h: 0.3, col: mix(castle, castleHi, 0.3), inr: 0.45, round: 0.18, seed: s + k, poses: 1, prints: [{ x: a + w / 2, y: y + 0.5, a: s + k, s: 0.45 }] }));
    }
  };
  cren(12.4, 17.6, 16.4, 3, 100); cren(31.4, 36.6, 16.4, 3, 110); cren(20.6, 28.4, 19.2, 4, 120); cren(17.6, 31.4, 12.6, 5, 130);
  // bricks scored with a tool
  ops.push(...bricks({ x0: 12.8, y0: base, x1: 17.2, y1: 16.4, h: 1.25, w: 1.7, perPose: 4 }));
  ops.push(...bricks({ x0: 31.8, y0: base, x1: 36.2, y1: 16.4, h: 1.25, w: 1.7, perPose: 4 }));
  ops.push(...bricks({ x0: 21, y0: 13, x1: 28, y1: 19.2, h: 1.25, w: 1.9, perPose: 4 }));
  ops.push(...bricks({ x0: 17.6, y0: base, x1: 20.8, y1: 12.6, h: 1.25, w: 1.6, perPose: 4 }));
  ops.push(...bricks({ x0: 28.2, y0: base, x1: 31.6, y1: 12.6, h: 1.25, w: 1.6, perPose: 4 }));
  // the gate, the windows
  const door = union(rrect(22.6, base - 0.1, 26.4, 9.2, 0.15), circle(24.5, 9.2, 1.9));
  ops.push(slab({ sdf: door, bb: [22.6, base - 0.1, 26.4, 11.1], h: 0.16, col: hex(0x6a4325), inr: 1.5, round: 0.2, dome: 0.05, seed: 140 }));
  for (const x of [23.5, 24.5, 25.5]) ops.push(carve({ pts: seg(x, base + 0.3, x, x === 24.5 ? 10.6 : 10.0, 0.03, x), r: 0.06, d: 0.07 }));
  ops.push(balls({ list: [{ x: 25.7, y: 7.2, r: 0.18, col: hex(0x2b2b2b) }] }));
  const win = (x, y, s) => ops.push(slab({ sdf: union(rrect(x - 0.55 * s, y - 0.9 * s, x + 0.55 * s, y + 0.3 * s, 0.1), circle(x, y + 0.3 * s, 0.55 * s)), bb: [x - 0.6 * s, y - 0.9 * s, x + 0.6 * s, y + 0.9 * s], h: 0.1, col: hex(0x3d2a1e), inr: 0.4, round: 0.12, dome: 0, seed: x * 3, poses: 1 }));
  win(15, 12.5, 1); win(34, 12.5, 1); win(24.5, 15.8, 1.1);
  // flags
  const flag = (x, y, s, seed) => {
    ops.push(rope({ pts: seg(x, y, x + 0.05, y + 3.8, 0.04, seed), r: 0.12, col: hex(0x6e4a2c), flat: 0.85, seed }));
    ops.push(slab({ sdf: poly([[x + 0.12, y + 3.8], [x + 0.12, y + 2.3], [x + 2.4 * s, y + 3.0]]), bb: [x, y + 2.2, x + 2.5 * s, y + 3.9], h: 0.16, col: hex(0xd8392b), inr: 0.4, round: 0.15, dome: 0.1, seed, poses: 1, prints: [{ x: x + 0.9, y: y + 3.0, a: seed, s: 0.5 }] }));
  };
  flag(15, 17.5, 1, 151); flag(34, 17.5, 1, 152); flag(24.5, 20.3, 1.15, 153);
  // shells pressed into the wall
  for (const [x, y] of [[19.2, 7.4], [29.8, 7.2], [24.5, 17.9]]) ops.push(balls({ list: [{ x, y, r: 0.3, col: hex(0xf3c2b5) }], flat: 0.6 }));

  // 9. bucket and spade
  const bucket = poly([[39.6, 9.6], [45.4, 9.6], [44.6, 4.6], [40.4, 4.6]]);
  ops.push(slab({ sdf: bucket, bb: [39.6, 4.6, 45.4, 9.6], h: 0.34, col: hex(0xd6392e), col2: hex(0xc22f27), inr: 2.2, round: 0.3, dome: 0.15, seed: 160 }));
  ops.push(rope({ pts: seg(39.3, 9.75, 45.7, 9.75, 0.04, 161), r: 0.26, col: hex(0xb92c25), flat: 0.85, seed: 161 }));
  ops.push(rope({ pts: curve((t) => [39.9 + 5.2 * t, 9.8 + 2.6 * Math.sin(t * Math.PI)], 30), r: 0.1, col: hex(0x2f3a48), flat: 0.85, seed: 162 }));
  ops.push(carve({ pts: seg(40.5, 6.4, 44.5, 6.4, 0.03, 163), r: 0.07, d: 0.06 }));
  ops.push(rope({ pts: seg(47.6, 4.8, 49.4, 11.2, 0.05, 164), r: 0.2, col: hex(0x2f6fbe), flat: 0.85, seed: 164 }));
  ops.push(slab({ sdf: poly([[48.9, 10.8], [50.4, 10.3], [51.0, 13.4], [49.9, 14.4], [49.1, 13.4]]), bb: [48.6, 10.2, 51.2, 14.6], h: 0.22, col: hex(0x3b80cf), inr: 0.8, round: 0.2, seed: 165, poses: 1 }));

  // 10. a starfish and shells on the sand
  const star = [];
  for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 0.55 : 1.45; star.push([8.5 + Math.cos(a) * r, 6.4 + Math.sin(a) * r]); }
  ops.push(slab({ sdf: poly(star), bb: polyBB(star), h: 0.28, col: hex(0xec7a37), inr: 0.6, round: 0.25, dome: 0.4, seed: 170 }));
  ops.push(...stipple({ sdf: poly(star), bb: polyBB(star), n: 14, r: 0.07, d: 0.05, seed: 171, per: 14 }));
  const shell = (cx, cy, s, seed) => ops.push(rope({ pts: curve((t) => { const a = t * Math.PI * 4.2, r = s * (0.15 + 0.85 * t); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }, 50).reverse(), r: 0.17 * s, col: hex(0xf0b9a8), col2: hex(0xfad9cc), twist: 0.6, flat: 0.8, seed }));
  shell(46, 3.4 + 2.4, 0.9, 180); shell(11.8, 9.6, 0.7, 181);

  // 11. sand texture: tool pokes and grains, keeping off the things on it
  const keepOff = union(body, bucket, circle(8.5, 6.4, 1.8), circle(46, 5.8, 1.3), circle(11.8, 9.6, 1.0), rrect(47, 4.4, 51.4, 14.8, 0.3));
  const bare = (x, y) => Math.min(sand(x, y) - 0.3, -keepOff(x, y) - 0.3);
  ops.push(...stipple({ sdf: bare, bb: [X0, Y0, X1, 13.5], n: 520, r: 0.065, d: 0.045, seed: 190, per: 40 }));
  ops.push(...sprinkle({ sdf: bare, bb: [X0, Y0, X1, 13.5], n: 220, r: 0.07, cols: [hex(0xf7e7c4), hex(0xb48a52), hex(0xffffff), hex(0xd9b77a)], seed: 191, per: 30 }));
  return { name: 'beach', ops, focus: [24, 12], hero: [24.5, 11], over: { pos: [0, -10, 76], look: [0, 0.5, 0] } };
}

/** The wave lines and the foam at the shore, re-laid every pose once the piece is finished. */
function liveWaves({ X0, X1, horizon, shore, frame }) {
  const make = (ph) => {
    const ops = [], R = rng(500);
    const rows = [[16.6, 0.14, 0xe9f4f6], [15.5, 0.15, 0xd7eef3], [14.3, 0.17, 0xeef8f8], [13.2, 0.18, 0xf5fbfa]];
    rows.forEach(([y, r, c], ri) => {
      let x = X0 + 0.5 + R() * 2;
      while (x < X1 - 3) {
        const len = 3 + R() * 4, amp = 0.22 + 0.1 * ri, sh = ph * (0.35 + 0.1 * ri) + R() * 6;
        const pts = line(x, Math.min(X1 - 0.8, x + len), (xx) => y + amp * Math.sin((xx + sh) * 1.6) * Math.min(1, (xx - x) / 1.2, (x + len - xx) / 1.2) + 0.06 * Math.sin(ph * 1.7 + ri), 0.2);
        ops.push(rope({ pts, r, col: hex(c), flat: 0.7, seed: Math.floor(R() * 1e4) + ph * 13, taper: 0.5 }));
        x += len + 1.5 + R() * 3;
      }
    });
    // the foam line along the shore, sliding up and back
    const up = 0.25 * Math.sin(ph * 0.55);
    ops.push(rope({ pts: line(X0 + 0.6, X1 - 0.6, (x) => shore(x) + 0.15 + up + 0.08 * Math.sin(x * 2.3 + ph), 0.2), r: 0.26, col: hex(0xf8fbf9), flat: 0.65, seed: 600 + ph, taper: 0.3 }));
    const foam = [];
    for (let k = 0; k < 60; k++) { const x = X0 + 1 + R() * (X1 - X0 - 2); foam.push({ x, y: shore(x) + 0.5 + up + R() * 0.6, r: 0.08 + R() * 0.09, col: hex(0xf3faf8) }); }
    ops.push(balls({ list: foam, flat: 0.7 }));
    return ops;
  };
  const first = make(0);
  let bb = [1e9, 1e9, -1e9, -1e9];
  for (const p of first) bb = [Math.min(bb[0], p.bbox[0]), Math.min(bb[1], p.bbox[1]), Math.max(bb[2], p.bbox[2]), Math.max(bb[3], p.bbox[3])];
  bb = [bb[0] - 0.5, bb[1] - 0.8, bb[2] + 0.5, bb[3] + 0.8];
  return {
    bbox: bb, poses: 18,
    apply(F, p, ph) {
      const list = ph ? make(ph) : first;
      const n = Math.ceil(p * list.length);
      for (let k = 0; k < n; k++) list[k].apply(F, 1, ph);
    },
  };
}
