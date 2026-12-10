// shapes.js
// Geometry helpers for handmade shapes: lumpy blobs, sausages, rolls, slabs.
// Every helper returns BufferGeometry with smooth normals, built from a seed so
// the result is reproducible.

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Deterministic PRNG (mulberry32)
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothNoise3(x, y, z) {
  // cheap value noise for geometry displacement
  const h = (i, j, k) => {
    let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(h(ix, iy, iz), h(ix + 1, iy, iz), fx), l(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), fx), fy),
    l(l(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), fx), l(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), fx), fy),
    fz
  );
}
export function fbm(x, y, z, oct = 3) {
  let a = 0.5, s = 0, f = 1;
  for (let i = 0; i < oct; i++) { s += a * smoothNoise3(x * f, y * f, z * f); f *= 2.03; a *= 0.5; }
  return s;
}

/** Displace a geometry along its normals by fbm. Recomputes normals.
 *
 *  Vertices are merged first and displaced along the SMOOTH vertex normal.
 *  Displacing a non-indexed mesh along its flat face normals tears every
 *  triangle apart from its neighbours, which shows up as a cracked grid on
 *  any dark, smooth, far-away surface. */
export function lumpify(geo, amount = 0.06, freq = 1.4, seed = 1) {
  const g = geo.index ? geo.clone() : mergeVertices(geo.clone(), 1e-4);
  g.computeVertexNormals();
  const pos = g.attributes.position, nrm = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const d = (fbm(x * freq + seed * 11.3, y * freq + seed * 5.1, z * freq + seed * 7.7) - 0.5) * 2 * amount;
    // A vertex whose normal came out zero-length (a degenerate triangle on a very thin
    // slab, after mergeVertices) would be displaced by NaN and poison the bounding sphere.
    const nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
    if (nx * nx + ny * ny + nz * nz < 1e-12) { pos.setXYZ(i, x, y, z); continue; }
    pos.setXYZ(i, x + nx * d, y + ny * d, z + nz * d);
  }
  g.computeVertexNormals();
  return g;
}

/** A lumpy ball. radius may be a number or [x,y,z]. */
export function blob(radius = 1, o = {}) {
  const r = Array.isArray(radius) ? radius : [radius, radius, radius];
  const g = new THREE.SphereGeometry(1, o.seg ?? 28, o.rings ?? 20);
  g.scale(r[0], r[1], r[2]);
  return lumpify(g, o.lump ?? 0.05, o.freq ?? 1.5, o.seed ?? 1);
}

/** A sausage / limb: a capsule along Y from 0 to length. */
export function sausage(radius = 0.2, length = 1, o = {}) {
  const g = new THREE.CapsuleGeometry(radius, Math.max(0.001, length - radius * 2), 8, o.seg ?? 18);
  g.translate(0, length / 2, 0);
  return lumpify(g, o.lump ?? 0.03, o.freq ?? 2.0, o.seed ?? 2);
}

/** A rolled clay slab: a rounded box with lumpy faces. */
export function slab(w = 1, h = 1, d = 1, o = {}) {
  const g = new THREE.BoxGeometry(w, h, d, o.seg ?? 10, o.segY ?? 10, o.seg ?? 10);
  // round the corners a little by pulling vertices toward a superellipsoid
  const pos = g.attributes.position;
  const p = o.round ?? 0.35;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (w / 2), y = pos.getY(i) / (h / 2), z = pos.getZ(i) / (d / 2);
    const m = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
    const len = Math.hypot(x, y, z) || 1;
    const k = 1 - p + p * (m / len);
    pos.setXYZ(i, x * k * (w / 2), y * k * (h / 2), z * k * (d / 2));
  }
  return lumpify(g, o.lump ?? 0.03, o.freq ?? 1.6, o.seed ?? 3);
}

/** A coil (spiral), for snail shells and rolled ropes. */
export function coil(radius = 0.5, turns = 2.5, tube = 0.12, o = {}) {
  const pts = [];
  const n = Math.floor(48 * turns);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * Math.PI * 2;
    const r = radius * (1 - t * 0.78);
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, (t - 0.5) * (o.depth ?? 0.1)));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, n * 2, tube, o.seg ?? 10, false);
  return lumpify(g, o.lump ?? 0.02, o.freq ?? 3.0, o.seed ?? 4);
}

/** Merge geometries that share a material into one draw call.
 *  Normals are kept from the parts: recomputing them on a non-indexed mesh
 *  would flat-shade every triangle. */
export function merge(geos) {
  const list = geos.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    return n;
  });
  return mergeGeometries(list, false);
}

/** Squash and stretch helper: returns a scale triple that preserves volume. */
export function squash(sy, sxz = null) {
  const s = sxz ?? 1 / Math.sqrt(Math.max(0.05, sy));
  return [s, sy, s];
}
