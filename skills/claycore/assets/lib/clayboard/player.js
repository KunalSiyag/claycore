// Plays a piece's ops onto the field, one pose at a time, and keeps the finished piece alive
// afterwards by re-making its `live` ops each pose (waves re-laid, flags re-bent).
export class Player {
  constructor(field, piece) {
    this.F = field; this.piece = piece;
    this.ops = piece.ops; this.k = 0; this.sub = 0; this.snap = null; this.pose = 0;
    this.live = null;
  }

  get done() { return this.k >= this.ops.length; }
  get total() { return this.ops.reduce((s, o) => s + (o.poses || 0), 0); }

  step() {
    const F = this.F;
    while (!this.done) {
      const e = this.ops[this.k];
      if (e.mark) { this._mark(e.mark); this.k++; continue; }
      if (!e.poses) { e.apply(F, 1, 0); this.k++; continue; }
      if (this.sub === 0 && e.poses > 1) this.snap = F.snap(F.box(...e.bbox));
      else if (this.sub > 0) F.restore(this.snap);
      this.sub++;
      e.apply(F, this.sub / e.poses, 0);
      if (this.sub >= e.poses) { this.k++; this.sub = 0; this.snap = null; }
      this.pose++;
      break;
    }
    if (this.done && this.liveState && !this.liveState.final) this._finishLive();
  }

  finish() { while (!this.done) this.step(); }

  _mark(m) {
    const F = this.F;
    if (m === 'liveStart') this.liveState = { pre: { H: F.H.slice(), C: F.C.slice() }, ops: [], start: this.k };
    if (m === 'liveEnd' && this.liveState) {
      const L = this.liveState;
      L.ops = this.ops.slice(L.start + 1, this.k).filter((o) => o.apply && !o.mark);
      L.post = { H: F.H.slice(), C: F.C.slice() };
    }
  }

  _finishLive() {
    const F = this.F, L = this.liveState;
    let bb = [1e9, 1e9, -1e9, -1e9];
    for (const o of L.ops) bb = [Math.min(bb[0], o.bbox[0]), Math.min(bb[1], o.bbox[1]), Math.max(bb[2], o.bbox[2]), Math.max(bb[3], o.bbox[3])];
    L.box = F.box(bb[0] - 0.5, bb[1] - 0.5, bb[2] + 0.5, bb[3] + 0.5);
    // texels changed after the live layer was made stay as they finished (things on top)
    const [i0, j0, i1, j1] = L.box, w = i1 - i0 + 1, h = j1 - j0 + 1;
    L.over = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const idx = (j0 + j) * F.nx + i0 + i;
      if (Math.abs(F.H[idx] - L.post.H[idx]) > 1e-4 || F.C[idx * 4] !== L.post.C[idx * 4] || F.C[idx * 4 + 2] !== L.post.C[idx * 4 + 2]) L.over[j * w + i] = 1;
    }
    L.final = F.snap(L.box);
    L.preSnap = { b: L.box, H: null, C: null };
    // pre values within the box
    const tmpH = F.H, tmpC = F.C;
    F.H = L.pre.H; F.C = L.pre.C; L.preSnap = F.snap(L.box); F.H = tmpH; F.C = tmpC;
    L.pre = null; L.post = null;
  }

  /** Re-make the live layer for animation phase `ph` (integer pose count after the finish). */
  livePose(ph) {
    const L = this.liveState;
    if (!L || !L.final) return;
    const F = this.F;
    F.restore(L.preSnap);
    for (const o of L.ops) o.apply(F, 1, ph);
    const [i0, j0, i1, j1] = L.box, w = i1 - i0 + 1, h = j1 - j0 + 1;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (!L.over[j * w + i]) continue;
      const idx = (j0 + j) * F.nx + i0 + i, s = j * w + i;
      F.H[idx] = L.final.H[s];
      F.C[idx * 4] = L.final.C[s * 4]; F.C[idx * 4 + 1] = L.final.C[s * 4 + 1]; F.C[idx * 4 + 2] = L.final.C[s * 4 + 2];
    }
    F.dirty = true;
  }
}
