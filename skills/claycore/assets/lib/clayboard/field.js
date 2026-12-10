// The clay field: a height map (cm of clay above the board) and a colour map over the whole
// white board. Strokes write into it; the board shader renders it.
export class Field {
  constructor({ w = 56, h = 34, res = 2400 } = {}) {
    this.W = w; this.Hh = h;
    this.nx = res; this.ny = Math.round(res * h / w);
    this.dx = w / res;
    const n = this.nx * this.ny;
    this.H = new Float32Array(n);
    this.C = new Uint8Array(n * 4).fill(255);
    // stroke buffer: nearest |u| (0 centre .. 1 edge), its sign, length along the path, radius
    this.SU = new Float32Array(n).fill(9);
    this.SS = new Float32Array(n);
    this.SL = new Float32Array(n);
    this.SR = new Float32Array(n);
    this.dirty = true;
  }

  clear() { this.H.fill(0); this.C.fill(255); this.dirty = true; }

  /** cm box -> clamped texel box [i0, j0, i1, j1] */
  box(x0, y0, x1, y1) {
    const d = this.dx;
    return [Math.max(0, Math.floor(x0 / d)), Math.max(0, Math.floor(y0 / d)),
      Math.min(this.nx - 1, Math.ceil(x1 / d)), Math.min(this.ny - 1, Math.ceil(y1 / d))];
  }

  snap(b) {
    const [i0, j0, i1, j1] = b, w = i1 - i0 + 1, h = j1 - j0 + 1;
    const H = new Float32Array(w * h), C = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) {
      const s = (j0 + j) * this.nx + i0;
      H.set(this.H.subarray(s, s + w), j * w);
      C.set(this.C.subarray(s * 4, (s + w) * 4), j * w * 4);
    }
    return { b, H, C };
  }

  restore(s) {
    const [i0, j0, i1, j1] = s.b, w = i1 - i0 + 1, h = j1 - j0 + 1;
    for (let j = 0; j < h; j++) {
      const d = (j0 + j) * this.nx + i0;
      this.H.set(s.H.subarray(j * w, (j + 1) * w), d);
      this.C.set(s.C.subarray(j * w * 4, (j + 1) * w * 4), d * 4);
    }
    this.dirty = true;
  }

  /** Stamp a path of capsules into the stroke buffer, up to `upto` cm of its length.
   *  Returns the texel box touched, or null. */
  stampPath(pts, rad, upto = Infinity) {
    const { dx, nx, SU, SS, SL, SR } = this;
    let bx0 = 1e9, by0 = 1e9, bx1 = -1, by1 = -1, L = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      if (L >= upto) break;
      const ax = pts[k][0], ay = pts[k][1];
      let bx = pts[k + 1][0], by = pts[k + 1][1];
      let sl = Math.hypot(bx - ax, by - ay);
      if (sl < 1e-6) continue;
      const ra = rad[k];
      let rb = rad[k + 1];
      if (L + sl > upto) { const f = (upto - L) / sl; bx = ax + (bx - ax) * f; by = ay + (by - ay) * f; rb = ra + (rb - ra) * f; sl *= f; }
      const r = Math.max(ra, rb);
      const [i0, j0, i1, j1] = this.box(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r);
      bx0 = Math.min(bx0, i0); by0 = Math.min(by0, j0); bx1 = Math.max(bx1, i1); by1 = Math.max(by1, j1);
      const ex = bx - ax, ey = by - ay, ee = ex * ex + ey * ey;
      for (let j = j0; j <= j1; j++) {
        const py = (j + 0.5) * dx;
        for (let i = i0; i <= i1; i++) {
          const px = (i + 0.5) * dx;
          const qx = px - ax, qy = py - ay;
          let t = (qx * ex + qy * ey) / ee; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const cx = qx - ex * t, cy = qy - ey * t;
          const rr = ra + (rb - ra) * t;
          const u = Math.sqrt(cx * cx + cy * cy) / rr;
          const idx = j * nx + i;
          if (u < 1 && u < SU[idx]) {
            SU[idx] = u;
            SS[idx] = (ex * qy - ey * qx) >= 0 ? 1 : -1;
            SL[idx] = L + t * sl;
            SR[idx] = rr;
          }
        }
      }
      L += sl;
    }
    return bx1 < 0 ? null : [bx0, by0, bx1, by1];
  }

  /** Visit every texel the stamped stroke covers, then clear the stroke buffer. */
  eachStroke(b, fn) {
    if (!b) return;
    const { dx, nx, SU, SS, SL, SR } = this;
    for (let j = b[1]; j <= b[3]; j++) {
      const y = (j + 0.5) * dx;
      for (let i = b[0]; i <= b[2]; i++) {
        const idx = j * nx + i;
        if (SU[idx] < 1) { fn(idx, SU[idx] * SS[idx], SL[idx], SR[idx], (i + 0.5) * dx, y); SU[idx] = 9; }
      }
    }
    this.dirty = true;
  }

  /** Visit every texel of a cm box with its signed distance (positive inside). */
  eachShape(bb, sdf, pad, fn) {
    const b = this.box(bb[0] - pad, bb[1] - pad, bb[2] + pad, bb[3] + pad);
    const { dx, nx } = this;
    for (let j = b[1]; j <= b[3]; j++) {
      const y = (j + 0.5) * dx;
      for (let i = b[0]; i <= b[2]; i++) {
        const x = (i + 0.5) * dx;
        const s = sdf(x, y);
        if (s > -pad) fn(j * nx + i, s, x, y);
      }
    }
    this.dirty = true;
  }

  /** Blend the colour of texel idx toward rgb by a. */
  tint(idx, rgb, a) {
    const C = this.C, k = idx * 4;
    C[k] += (rgb[0] - C[k]) * a; C[k + 1] += (rgb[1] - C[k + 1]) * a; C[k + 2] += (rgb[2] - C[k + 2]) * a;
  }

  hAt(x, y) {
    const i = Math.min(this.nx - 1, Math.max(0, Math.floor(x / this.dx)));
    const j = Math.min(this.ny - 1, Math.max(0, Math.floor(y / this.dx)));
    return this.H[j * this.nx + i];
  }
}
