// The things a hand does to plasticine on a board. Each op is { bbox, poses, apply(F, p, phase) }:
// apply(p) redraws the op at progress p (0..1] on top of what was under it, so a stroke can be
// shown being made over several poses. All sizes are in cm.
import { vn, fbm, clamp, smooth } from './noise.js';

export const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const jit = (c, a, s) => { const k = 1 + a * (vn(s * 3.7, 1.3) - 0.5) * 2; return c.map((v) => clamp(v * k, 0, 255)); };

function pathInfo(pts) {
  const cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { cum, len: cum[cum.length - 1], bb: [x0, y0, x1, y1] };
}
const padBox = (b, r) => [b[0] - r, b[1] - r, b[2] + r, b[3] + r];

/** A thumbprint: fine concentric ridges in an oval, slightly whorled. */
export function printRidges(x, y, pr) {
  const c = Math.cos(pr.a), s = Math.sin(pr.a);
  const lx = (x - pr.x) * c + (y - pr.y) * s, ly = -(x - pr.x) * s + (y - pr.y) * c;
  const q = Math.hypot(lx, ly / 1.35) / pr.s;
  if (q > 1) return 0;
  const ang = Math.atan2(ly, lx);
  const ph = q * pr.s / 0.075 + 0.8 * Math.sin(ang + q * 2.4) + 1.5 * vn(lx * 3 + pr.x, ly * 3);
  return Math.sin(ph * 6.2832) * (1 - smooth(0.55, 1, q));
}

/**
 * A lump pressed onto the board: a ball on the first pose, then thumbed flat into its shape.
 * o: { sdf(x,y) (positive inside), bb:[x0,y0,x1,y1], h, col, round, inr, dome, prints, col2, seed, ball }
 */
export function slab(o) {
  const round = o.round ?? 0.25, inr = o.inr ?? 1, dome = o.dome ?? 0.25, seed = o.seed ?? 1;
  const col = jit(o.col, 0.03, seed);
  const cx = (o.bb[0] + o.bb[2]) / 2, cy = (o.bb[1] + o.bb[3]) / 2;
  const prints = o.prints ?? [{ x: cx + 0.2 * inr, y: cy - 0.1 * inr, a: seed, s: Math.min(1.1, inr * 0.9) }];
  const sink = o.sink ?? 0.35;
  return {
    bbox: padBox(o.bb, 0.3), poses: o.poses ?? (o.ball === false ? 1 : 2),
    apply(F, p) {
      const H = F.H;
      if (p < 0.99 && this.poses > 1) {
        // the lump before it is pressed: a rough ball sitting where it will go
        const R = Math.min(inr * 1.1, 1.6), hb = Math.min(R * 0.9, o.h * 3);
        F.eachShape([cx - R, cy - R, cx + R, cy + R], (x, y) => R - Math.hypot(x - cx, y - cy) + 0.06 * (vn(x * 5 + seed, y * 5) - 0.5), 0, (i, s) => {
          if (s <= 0) return;
          const d = 1 - s / R, t = hb * Math.sqrt(Math.max(0, 1 - d * d)) * (1 + 0.05 * (vn(i * 0.001, seed) - 0.5));
          H[i] += t; F.tint(i, col, smooth(0, 0.02, t));
        });
        return;
      }
      F.eachShape(o.bb, (x, y) => o.sdf(x, y) + (o.wobble ?? 0.05) * (fbm(x * 1.7 + seed, y * 1.7) - 0.5), 0.02, (i, s, x, y) => {
        if (s <= 0) return;
        const e = clamp(s / round);
        let t = o.h * Math.sqrt(1 - (1 - e) * (1 - e));
        t *= 1 + dome * clamp(s / inr) + 0.1 * (fbm(x * 1.1 + seed, y * 1.1) - 0.5);
        let pr = 0;
        for (const q of prints) pr += printRidges(x, y, q);
        t += e * (0.0075 * pr);
        const H0 = H[i];
        H[i] = H0 * (1 - sink * smooth(0, 0.3, H0) * e) + t;
        let c = col;
        if (o.col2) {
          const m = smooth(0.42, 0.58, vn(x * 1.4 + seed, y * 0.35 + 2 * vn(x * 0.5, y * 0.5)));
          c = [col[0] + (o.col2[0] - col[0]) * m, col[1] + (o.col2[1] - col[1]) * m, col[2] + (o.col2[2] - col[2]) * m];
        }
        F.tint(i, c, smooth(0, 0.015, t));
      });
    },
  };
}

/**
 * A thumb smear: a lump pressed down at the start and dragged, thinning and breaking into
 * streaks as it runs out. o: { pts, r, col, load, decay, mask(x,y) (positive inside), seed }
 */
export function smear(o) {
  const { pts } = o, info = pathInfo(pts), seed = o.seed ?? 1;
  const load = o.load ?? 0.1, decay = (o.decay ?? 1.2) * info.len, col = jit(o.col, o.jitter ?? 0.025, seed);
  const rad = pts.map((_, k) => o.r * (1 + 0.14 * (vn(seed * 7.1 + k * 0.4, 2.2) - 0.5)) * (1 - 0.22 * info.cum[k] / (info.len || 1)));
  const mixK = o.mix ?? 0.45;
  const lump = (o.lump ?? 0.35) * (0.3 + 0.9 * vn(seed * 0.37, 8.8));
  return {
    bbox: padBox(info.bb, o.r * 1.2), poses: o.poses ?? 1,
    apply(F, p) {
      const len = p * info.len + 1e-4;
      const b = F.stampPath(pts, rad, len);
      const H = F.H, mask = o.mask;
      F.eachStroke(b, (i, us, l, r, x, y) => {
        const au = Math.abs(us);
        const tm = load * Math.exp(-l * 0.693 / decay), t = tm + load * lump * Math.exp(-(((l - r * 0.9) / (r * 0.9)) ** 2));
        const edge = 1 - smooth(0.68, 1.0, au + 0.2 * (vn(l * 1.5 + seed, 3.1) - 0.5));
        const streak = 1 + 0.5 * (vn(us * 7 + seed, l * 0.3) - 0.5) + 0.25 * (vn(us * 19, l * 0.8 + seed) - 0.5);
        let tt = t * edge * streak;
        tt = Math.max(0, tt - load * 0.26 * vn(us * 11 + seed * 3, l * 0.45));
        tt += tm * 0.12 * Math.exp(-(((au - 0.9) / 0.07) ** 2)) * smooth(0, r * 1.5, l);
        // no round caps: the thumb comes down and lifts off, so both ends feather out
        const ragA = 0.5 * r * vn(us * 3 + seed, 4.4), ragB = 0.8 * r * vn(us * 2.5 + seed, 6.6);
        tt *= smooth(-0.2 * r, r * 0.55, l - ragA) * smooth(0, r * 1.1, len - l - ragB);
        if (mask) tt *= smooth(-0.04, 0.08, mask(x, y) + 0.06 * (vn(x * 4, y * 4) - 0.5));
        if (tt <= 0) return;
        const H0 = H[i];
        H[i] = H0 + tt * (1 - 0.6 * smooth(0, 2.5 * load, H0));
        F.tint(i, col, Math.pow(clamp(tt / (tt + mixK * H0 + 0.003)), 0.8));
      });
    },
  };
}

/** A rolled noodle of clay laid along a path. o: { pts, r, col, flat, col2, twist, seed } */
export function rope(o) {
  const { pts } = o, info = pathInfo(pts), seed = o.seed ?? 1, flat = o.flat ?? 0.8;
  const col = jit(o.col, 0.025, seed);
  const taper = o.taper ?? 0.15;
  const rad = pts.map((_, k) => {
    const f = info.cum[k] / (info.len || 1);
    return o.r * (1 + 0.12 * (vn(seed * 3.3 + info.cum[k] * 0.7, 5.5) - 0.5)) * (1 - taper * (Math.max(0, 1 - f * 8) + Math.max(0, f * 8 - 7)));
  });
  return {
    bbox: padBox(info.bb, o.r * 1.3), poses: o.poses ?? 1, live: o.live,
    apply(F, p) {
      const b = F.stampPath(pts, rad, p * info.len + 1e-4);
      const H = F.H;
      F.eachStroke(b, (i, us, l, r) => {
        let prof = r * flat * Math.sqrt(Math.max(0, 1 - us * us));
        prof *= 1 + 0.03 * Math.sin(us * 20 + 3 * vn(l * 2, seed)) + 0.04 * (vn(l * 1.3 + seed, us * 2) - 0.5);
        const H0 = H[i];
        H[i] = H0 + prof * (1 - 0.25 * smooth(0, 0.15, H0));
        let c = col;
        if (o.col2) { const s = Math.sin((l + us * r * 1.4) * 6.2832 / (o.twist ?? 1)); if (s > 0) c = o.col2; }
        F.tint(i, c, smooth(0, 0.012, prof));
      });
    },
  };
}

/** Little balls rolled between the fingers and dropped on. o: { list:[{x,y,r,col}], flat } */
export function balls(o) {
  const flat = o.flat ?? 0.75;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const b of o.list) { x0 = Math.min(x0, b.x - b.r); y0 = Math.min(y0, b.y - b.r); x1 = Math.max(x1, b.x + b.r); y1 = Math.max(y1, b.y + b.r); }
  return {
    bbox: [x0, y0, x1, y1], poses: o.poses ?? 1,
    apply(F, p) {
      const n = Math.ceil(p * o.list.length), H = F.H;
      for (let k = 0; k < n; k++) {
        const b = o.list[k];
        F.eachShape([b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r], (x, y) => b.r - Math.hypot(x - b.x, y - b.y), 0, (i, s, x, y) => {
          if (s <= 0) return;
          const d = 1 - s / b.r;
          const t = b.r * flat * Math.sqrt(Math.max(0, 1 - d * d)) * (1 + 0.06 * (vn(x * 9, y * 9) - 0.5));
          H[i] += t; F.tint(i, b.col, smooth(0, 0.01, t));
        });
      }
    },
  };
}

/** A modelling tool dragged through the clay: a groove with raised lips. o: { pts, r, d } */
export function carve(o) {
  const { pts } = o, info = pathInfo(pts), w = o.lip ?? 1.9;
  const rad = pts.map(() => o.r * w);
  return {
    bbox: padBox(info.bb, o.r * w + 0.1), poses: o.poses ?? 1,
    apply(F, p) {
      const b = F.stampPath(pts, rad, p * info.len + 1e-4);
      const H = F.H;
      F.eachStroke(b, (i, us, l) => {
        const u = Math.abs(us) * w, H0 = H[i];
        const f = smooth(0.02, 0.12, H0);
        if (f <= 0) return;
        const dd = o.d * (1 + 0.25 * (vn(l * 2.5, 7.7) - 0.5));
        const g = u < 1 ? dd * Math.pow(1 - u * u, 0.8) : 0;
        const lip = dd * 0.4 * Math.exp(-(((u - 1.25) / 0.32) ** 2));
        H[i] = Math.max(0.004, H0 + (lip - g) * f);
        if (u < 1) F.tint(i, [F.C[i * 4] * 0.9, F.C[i * 4 + 1] * 0.9, F.C[i * 4 + 2] * 0.9], 0.6 * (1 - u) * f);
      });
    },
  };
}

/** Pokes with a round tool tip. o: { list:[{x,y,r,d}] } */
export function pokes(o) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const b of o.list) { x0 = Math.min(x0, b.x - b.r * 1.7); y0 = Math.min(y0, b.y - b.r * 1.7); x1 = Math.max(x1, b.x + b.r * 1.7); y1 = Math.max(y1, b.y + b.r * 1.7); }
  return {
    bbox: [x0, y0, x1, y1], poses: o.poses ?? 1,
    apply(F, p) {
      const n = Math.ceil(p * o.list.length), H = F.H;
      for (let k = 0; k < n; k++) {
        const b = o.list[k], R = b.r * 1.7;
        F.eachShape([b.x - R, b.y - R, b.x + R, b.y + R], (x, y) => R - Math.hypot(x - b.x, y - b.y), 0, (i, s) => {
          if (s <= 0) return;
          const q = (R - s) / b.r, H0 = H[i], f = smooth(0.02, 0.1, H0);
          const dd = q < 1 ? b.d * (1 - q * q) : 0, rim = b.d * 0.35 * Math.exp(-(((q - 1.2) / 0.25) ** 2));
          H[i] = Math.max(0.004, H0 + (rim - dd) * f);
        });
      }
    },
  };
}

// ---------- shapes (signed distance, positive inside) ----------
export const circle = (cx, cy, r) => (x, y) => r - Math.hypot(x - cx, y - cy);
export const ellipse = (cx, cy, rx, ry) => (x, y) => { const q = Math.hypot((x - cx) / rx, (y - cy) / ry); return (1 - q) * Math.min(rx, ry); };
export const rrect = (x0, y0, x1, y1, rr = 0.2) => (x, y) => {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2 - rr, hy = (y1 - y0) / 2 - rr;
  const qx = Math.abs(x - cx) - hx, qy = Math.abs(y - cy) - hy;
  return -(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr);
};
export function poly(pts) {
  return (x, y) => {
    let d = Infinity, s = 1;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[j], [bx, by] = pts[i];
      const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
      const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey));
      d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
      const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return -s * d;
  };
}
export const union = (...f) => (x, y) => Math.max(...f.map((g) => g(x, y)));
export const inter = (...f) => (x, y) => Math.min(...f.map((g) => g(x, y)));
export const minus = (a, b) => (x, y) => Math.min(a(x, y), -b(x, y));
export const polyBB = (pts) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];

/**
 * A finger worked over an area to smooth it: heights pulled toward their neighbourhood mean,
 * colours softly blended. o: { sdf, bb, k (0..1), rad (cm), keep (fraction of the texture kept) }
 */
export function smoothArea(o) {
  return {
    bbox: [o.bb[0] - 0.4, o.bb[1] - 0.4, o.bb[2] + 0.4, o.bb[3] + 0.4], poses: o.poses ?? 1,
    apply(F, p) {
      const [i0, j0, i1, j1] = F.box(...this.bbox), w = i1 - i0 + 1, h = j1 - j0 + 1;
      const R = Math.max(1, Math.round((o.rad ?? 0.3) / F.dx));
      const src = new Float32Array(w * h), tmp = new Float32Array(w * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) src[j * w + i] = F.H[(j0 + j) * F.nx + i0 + i];
      // two box passes each way, a soft blur
      const blur = (a, b, horiz) => {
        const n = horiz ? w : h, m = horiz ? h : w;
        for (let q = 0; q < m; q++) {
          let acc = 0, cnt = 0;
          const at = (k) => (horiz ? q * w + k : k * w + q);
          for (let k = -R; k <= R; k++) { const kk = Math.min(n - 1, Math.max(0, k)); acc += a[at(kk)]; cnt++; }
          for (let k = 0; k < n; k++) {
            b[at(k)] = acc / cnt;
            const add = Math.min(n - 1, k + R + 1), sub = Math.max(0, k - R);
            acc += a[at(add)] - a[at(sub)];
          }
        }
      };
      blur(src, tmp, true); const b1 = new Float32Array(w * h); blur(tmp, b1, false);
      blur(b1, tmp, true); blur(tmp, b1, false);
      const k = (o.k ?? 0.7) * p, keep = o.keep ?? 0.25;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const x = (i0 + i + 0.5) * F.dx, y = (j0 + j + 0.5) * F.dx;
        const m = smooth(-0.1, 0.25, o.sdf(x, y));
        if (m <= 0) continue;
        const s0 = src[j * w + i], bl = b1[j * w + i];
        const target = bl + (s0 - bl) * keep;
        F.H[(j0 + j) * F.nx + i0 + i] = s0 + (target - s0) * k * m;
      }
      F.dirty = true;
    },
  };
}
