// clayBody.js
// A puppet whose clay actually changes shape, pose by pose.
//
// Real claymation is resculpting: between two exposures the animator pushes the whole mass
// into the next shape. So the deformation here is one field over the WHOLE puppet, in the
// puppet's own space (feet at y = 0, facing +z), applied after the limbs are posed: the coat,
// the head, the hat and the limbs squash, bend, flatten and dent together, like one lump.
// It runs on the CPU and only when the pose changes (12 times a second), never in between.
//
// Pieces that are not clay (resin eye beads, a wire handle, a cellophane shade) are "pinned":
// they ride on the field at their centre but keep their shape.

import * as THREE from 'three';

const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _rootInv = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _c = new THREE.Vector3();
const _w = new THREE.Vector3();

/** Default pose parameters: no deformation. */
export function restShape() {
  return {
    anchor: new THREE.Vector3(0, 0, 0),   // the point squash and stretch keep still
    axis: new THREE.Vector3(0, 1, 0),     // stretch direction (puppet space, unit)
    s: 1,                                 // stretch along axis; across it scales by 1/sqrt(s)
    bend: new THREE.Vector2(0, 0),        // banana bend of the top: x (side), z (forward), in units at the top
    height: 1.15,                         // puppet height, for the bend and bulge profile
    bulge: 0, bulgeY: 0.45, bulgeW: 0.22, // a belt of clay pushed out sideways (a crouch, a landing)
    flatten: 0, flattenBand: 0.2,         // the base pressed flat against the ground and spread
    smear: 0, smearDir: new THREE.Vector3(0, 1, 0), smearC: new THREE.Vector3(0, 0.5, 0), // trailing clay pulled back
    lopside: new THREE.Vector2(0, 0),     // hand asymmetry: one side fuller than the other
  };
}

export class ClayBody {
  /**
   * @param {THREE.Object3D} root   the puppet's root (its space is the deformation space)
   * @param {object} o
   * @param {THREE.Mesh[]} [o.pinned] meshes that move with the clay but keep their shape
   */
  constructor(root, o = {}) {
    this.root = root;
    this.parts = [];
    this.pins = [];
    this.dents = [];
    const pinned = new Set(o.pinned ?? []);
    for (const obj of pinned) this.pins.push({ mesh: obj, rest: obj.position.clone() });
    const underPin = (obj) => { for (let a = obj; a; a = a.parent) { if (pinned.has(a)) return true; if (a === root) break; } return false; };
    root.traverse((obj) => {
      if (!obj.isMesh || obj.userData.rigid || underPin(obj)) return;
      const geo = obj.geometry.clone();          // own copy: blob geometries are not shared, but be safe
      obj.geometry = geo;
      obj.frustumCulled = false;
      this.parts.push({ mesh: obj, rest: Float32Array.from(geo.attributes.position.array) });
    });
  }

  /**
   * Press a dent into the clay. Dents are in puppet space and do not spring back: they are
   * smoothed out pose by pose (`heal` per pose, 0..1), as an animator would rework the surface.
   */
  dent(at, normal, radius, depth, heal = 0.22) {
    this.dents.push({ at: at.clone(), n: normal.clone().normalize(), r: radius, d: depth, heal });
    if (this.dents.length > 12) this.dents.shift();
  }

  /** Age the dents by one pose. */
  healDents() {
    for (const d of this.dents) d.d *= 1 - d.heal;
    this.dents = this.dents.filter((d) => d.d > 0.002);
  }

  /** Displace one point in puppet space by the field. */
  deform(p, k) {
    // smear: the clay behind the direction of travel is dragged out into a tail
    if (k.smear > 0) {
      _c.copy(p).sub(k.smearC);
      const d = _c.dot(k.smearDir);
      if (d < 0) p.addScaledVector(k.smearDir, d * k.smear);
    }
    // squash and stretch about the anchor, keeping volume
    if (k.s !== 1) {
      _c.copy(p).sub(k.anchor);
      const along = _c.dot(k.axis);
      const across = 1 / Math.sqrt(k.s);
      _w.copy(k.axis).multiplyScalar(along);
      _c.sub(_w).multiplyScalar(across);
      p.copy(k.anchor).add(_c).addScaledVector(k.axis, along * k.s);
    }
    const h = Math.max(0, p.y) / k.height;
    // a belt of clay pushed outward
    if (k.bulge) {
      const g = Math.exp(-(((p.y - k.bulgeY) / k.bulgeW) ** 2));
      p.x *= 1 + k.bulge * g; p.z *= 1 + k.bulge * g * 0.8;
    }
    // the base pressed against the ground: lower, and spread
    if (k.flatten > 0 && p.y < k.flattenBand) {
      const t = 1 - Math.max(0, p.y) / k.flattenBand;
      p.y = p.y * (1 - k.flatten * t * 0.85);
      const spread = 1 + k.flatten * 0.55 * t * t;
      p.x *= spread; p.z *= spread;
    }
    // hand asymmetry: the left or right side a little fuller
    if (k.lopside.x || k.lopside.y) {
      const b = h * (1 - h) * 2;
      p.x += k.lopside.x * b; p.z += k.lopside.y * b;
    }
    // bend: the top swings over the base on a curve, as a clay column does
    if (k.bend.x || k.bend.y) {
      const b = h * h;
      p.x += k.bend.x * b;
      p.z += k.bend.y * b;
      p.y -= (Math.abs(k.bend.x) + Math.abs(k.bend.y)) * b * 0.35;   // a bent column is shorter
    }
    // dents
    for (const d of this.dents) {
      const dist = p.distanceTo(d.at) / d.r;
      if (dist < 1) {
        const f = (1 - dist * dist) ** 2;
        p.addScaledVector(d.n, -d.d * f);
      }
    }
    return p;
  }

  /** Apply the shape `k` to every part. Call once per pose, after the limbs are posed. */
  apply(k) {
    this.root.updateMatrixWorld(true);
    _rootInv.copy(this.root.matrixWorld).invert();
    for (const part of this.parts) {
      const { mesh, rest } = part;
      _m.multiplyMatrices(_rootInv, mesh.matrixWorld);          // mesh -> puppet space
      _inv.copy(_m).invert();
      const pos = mesh.geometry.attributes.position;
      const a = pos.array;
      for (let i = 0; i < a.length; i += 3) {
        _v.set(rest[i], rest[i + 1], rest[i + 2]).applyMatrix4(_m);
        this.deform(_v, k);
        _v.applyMatrix4(_inv);
        a[i] = _v.x; a[i + 1] = _v.y; a[i + 2] = _v.z;
      }
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
    // pinned pieces ride the field at their centre
    for (const pin of this.pins) {
      const { mesh, rest } = pin;
      mesh.position.copy(rest);
      mesh.parent.updateMatrixWorld(true);
      _m.multiplyMatrices(_rootInv, mesh.parent.matrixWorld);
      _inv.copy(_m).invert();
      _v.copy(rest).applyMatrix4(_m);
      this.deform(_v, k);
      mesh.position.copy(_v.applyMatrix4(_inv));
    }
  }
}

/** Blend two shapes (a = 0 gives k0). Used to hold part of the last pose into the next. */
export function mixShape(k0, k1, a) {
  const k = restShape();
  const l = (x, y) => x + (y - x) * a;
  k.anchor.lerpVectors(k0.anchor, k1.anchor, a);
  k.axis.lerpVectors(k0.axis, k1.axis, a).normalize();
  k.s = l(k0.s, k1.s);
  k.bend.lerpVectors(k0.bend, k1.bend, a);
  k.height = l(k0.height, k1.height);
  k.bulge = l(k0.bulge, k1.bulge); k.bulgeY = l(k0.bulgeY, k1.bulgeY); k.bulgeW = l(k0.bulgeW, k1.bulgeW);
  k.flatten = l(k0.flatten, k1.flatten); k.flattenBand = l(k0.flattenBand, k1.flattenBand);
  k.smear = l(k0.smear, k1.smear);
  k.smearDir.lerpVectors(k0.smearDir, k1.smearDir, a).normalize();
  k.smearC.lerpVectors(k0.smearC, k1.smearC, a);
  k.lopside.lerpVectors(k0.lopside, k1.lopside, a);
  return k;
}
