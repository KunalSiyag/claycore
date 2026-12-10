// Helpers that turn an artist's intent ("cover this area in sky blue, sideways strokes") into
// the many small hand strokes it takes on a real board.
import { smear, carve, pokes, balls } from './ops.js';
import { rng, vn } from './noise.js';

/**
 * Cover an area with thumb smears laid in rows, the way a plasticine painter blocks in colour.
 * o: { sdf, bb, dir (rad), r, col (rgb or (x,y)=>rgb), load, seg (stroke length), seed, perPose }
 * Returns smear ops in the order a hand would make them.
 */
export function fill(o) {
  const R = rng(o.seed ?? 7), r = o.r ?? 0.8, dir = o.dir ?? 0, seg = o.seg ?? 4.5;
  const dx = Math.cos(dir), dy = Math.sin(dir), nx = -dy, ny = dx;
  const [x0, y0, x1, y1] = o.bb;
  const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
  const sv = corners.map(([x, y]) => x * nx + y * ny), tv = corners.map(([x, y]) => x * dx + y * dy);
  const smin = Math.min(...sv) + r * 0.5, smax = Math.max(...sv), tmin = Math.min(...tv) - r, tmax = Math.max(...tv) + r;
  const gap = r * 2 * (o.overlap ?? 0.62);
  const ops = [];
  let row = 0;
  for (let s = smin; s <= smax + r * 0.3; s += gap * (0.9 + 0.2 * R()), row++) {
    // inside intervals along this row
    const runs = []; let a = null;
    for (let t = tmin; t <= tmax; t += 0.15) {
      const x = s * nx + t * dx, y = s * ny + t * dy;
      const inside = o.sdf(x, y) > -r * 0.25;
      if (inside && a === null) a = t;
      if (!inside && a !== null) { runs.push([a, t]); a = null; }
    }
    if (a !== null) runs.push([a, tmax]);
    const rev = o.alternate && row % 2 === 1;
    for (const [ta, tb] of runs) {
      let t = ta - R() * seg * 0.3;
      const pieces = [];
      while (t < tb) {
        const len = seg * (0.75 + 0.5 * R());
        pieces.push([Math.max(ta - 0.2, t), Math.min(tb + 0.2, t + len)]);
        t += len * (0.62 + 0.12 * R());
      }
      if (rev) pieces.reverse();
      for (const [pa, pb] of pieces) {
        if (pb - pa < r * 0.8) continue;
        const ang = (R() - 0.5) * 0.12, ca = Math.cos(ang), sa = Math.sin(ang);
        const ddx = dx * ca - dy * sa, ddy = dx * sa + dy * ca, nnx = -ddy, nny = ddx;
        const bow = (R() - 0.5) * r * 0.8, n = 7, pts = [];
        const [t0, t1] = rev ? [pb, pa] : [pa, pb];
        const midT = (t0 + t1) / 2, bx = s * nx + midT * dx, by = s * ny + midT * dy;
        for (let k = 0; k < n; k++) {
          const f = k / (n - 1), rel = t0 + (t1 - t0) * f - midT;
          const off = bow * Math.sin(f * Math.PI);
          pts.push([bx + ddx * rel + nnx * off, by + ddy * rel + nny * off]);
        }
        const col = typeof o.col === 'function' ? o.col(bx, by, R) : o.col;
        ops.push(smear({ pts, r: r * (0.9 + 0.2 * R()), col, load: (o.load ?? 0.1) * (0.85 + 0.3 * R()), decay: o.decay ?? 1.4, mask: o.sdf, seed: Math.floor(R() * 1e5), lump: o.lump, mix: o.mix }));
      }
    }
  }
  return group(ops, o.perPose ?? 1);
}

/** Bundle ops so `per` of them happen in one pose. */
export function group(ops, per = 1) {
  if (per <= 1) return ops;
  const out = [];
  for (let k = 0; k < ops.length; k += per) {
    const part = ops.slice(k, k + per);
    let bb = [1e9, 1e9, -1e9, -1e9];
    for (const p of part) bb = [Math.min(bb[0], p.bbox[0]), Math.min(bb[1], p.bbox[1]), Math.max(bb[2], p.bbox[2]), Math.max(bb[3], p.bbox[3])];
    out.push({ bbox: bb, poses: 1, apply(F, p, ph) { for (const q of part) q.apply(F, 1, ph); } });
  }
  return out;
}

/** Points along a function y=f(x) from xa to xb. */
export function line(xa, xb, f, step = 0.25) {
  const pts = [];
  const n = Math.max(2, Math.ceil(Math.abs(xb - xa) / step));
  for (let k = 0; k <= n; k++) { const x = xa + (xb - xa) * k / n; pts.push([x, f(x)]); }
  return pts;
}

/** Points along a parametric curve. */
export function curve(f, n = 40) { const pts = []; for (let k = 0; k <= n; k++) pts.push(f(k / n)); return pts; }

/** Straight segment with a hand wobble. */
export function seg(ax, ay, bx, by, wob = 0.05, seed = 1) {
  return curve((t) => { const w = wob * (vn(t * 3 + seed, seed * 0.7) - 0.5) * 2; const l = Math.hypot(bx - ax, by - ay) || 1; return [ax + (bx - ax) * t - (by - ay) / l * w, ay + (by - ay) * t + (bx - ax) / l * w]; }, Math.max(4, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.3)));
}

/** Tool pokes scattered over an area (sand, stone texture). */
export function stipple(o) {
  const R = rng(o.seed ?? 3), list = [];
  const [x0, y0, x1, y1] = o.bb;
  for (let k = 0; k < o.n * 6 && list.length < o.n; k++) {
    const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0);
    if (o.sdf(x, y) < 0.15) continue;
    list.push({ x, y, r: o.r * (0.7 + 0.6 * R()), d: o.d * (0.7 + 0.6 * R()) });
  }
  const per = o.per ?? 25, ops = [];
  for (let k = 0; k < list.length; k += per) ops.push(pokes({ list: list.slice(k, k + per) }));
  return ops;
}

/** Tiny balls sprinkled over an area. */
export function sprinkle(o) {
  const R = rng(o.seed ?? 5), list = [];
  const [x0, y0, x1, y1] = o.bb;
  for (let k = 0; k < o.n * 6 && list.length < o.n; k++) {
    const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0);
    if (o.sdf(x, y) < 0.1) continue;
    const cols = o.cols;
    list.push({ x, y, r: o.r * (0.7 + 0.6 * R()), col: cols[Math.floor(R() * cols.length)] });
  }
  const per = o.per ?? 12, ops = [];
  for (let k = 0; k < list.length; k += per) ops.push(balls({ list: list.slice(k, k + per), flat: o.flat ?? 0.7 }));
  return ops;
}

/** Brick courses scored with a tool into a wall. */
export function bricks(o) {
  const { x0, y0, x1, y1 } = o, h = o.h ?? 1.3, w = o.w ?? 2.2, ops = [];
  let row = 0;
  for (let y = y0 + h; y < y1 - 0.3; y += h, row++) ops.push(carve({ pts: seg(x0 + 0.25, y, x1 - 0.25, y, 0.06, row + 3), r: o.r ?? 0.07, d: o.d ?? 0.07 }));
  row = 0;
  const vs = [];
  for (let y = y0; y < y1 - 0.4; y += h, row++) {
    for (let x = x0 + (row % 2 ? w / 2 : w); x < x1 - 0.4; x += w) vs.push(seg(x, y + 0.12, x + 0.05, Math.min(y + h - 0.12, y1 - 0.2), 0.02, x));
  }
  for (const pts of vs) ops.push(carve({ pts, r: (o.r ?? 0.07) * 0.9, d: (o.d ?? 0.07) * 0.9 }));
  return group(ops, o.perPose ?? 3);
}
