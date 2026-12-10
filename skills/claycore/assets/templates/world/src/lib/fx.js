// fx.js
// Small handmade effects: puffs of cotton wool and dust, crumbs, sparks and
// stars. Everything here is a real little object that pops into existence and
// is animated on twos, the way a stop-motion animator would swap a cotton ball
// in for a frame or two.

import * as THREE from 'three';
import { makeClay, makeCotton } from './clayMaterial.js';
import { blob, rng } from './shapes.js';
import { poseRand } from './poseClock.js';

const KINDS = {
  dust: { color: 0xc9b78f, mat: 'clay', n: 4, size: 0.16, life: 7, spread: 0.9, rise: 0.5, gravity: -0.02 },
  cotton: { color: 0xf3eee2, mat: 'cotton', n: 5, size: 0.3, life: 9, spread: 1.4, rise: 0.9, gravity: -0.03 },
  crumb: { color: 0x8c734a, mat: 'clay', n: 6, size: 0.09, life: 12, spread: 1.6, rise: 1.6, gravity: -0.12 },
  spark: { color: 0xffd27a, mat: 'clay', n: 5, size: 0.08, life: 6, spread: 2.0, rise: 1.2, gravity: -0.05, glow: 1.0 },
  star: { color: 0xf2c94c, mat: 'clay', n: 3, size: 0.14, life: 8, spread: 1.2, rise: 1.4, gravity: -0.04, glow: 1.0 },
};

export class Fx {
  constructor(world) {
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'fx';
    world.scene.add(this.group);
    this.parts = [];
    this.geoCache = new Map();
    this.matCache = new Map();
    this.seed = 1;
  }

  _geo(kind, i) {
    const k = kind + ':' + i;
    if (!this.geoCache.has(k)) {
      const def = KINDS[kind];
      this.geoCache.set(k, blob(def.size, { seed: 900 + i, lump: def.size * 0.3, seg: 10, rings: 8 }));
    }
    return this.geoCache.get(k);
  }

  _mat(kind) {
    if (!this.matCache.has(kind)) {
      const def = KINDS[kind];
      this.matCache.set(kind, def.mat === 'cotton'
        ? makeCotton({ color: def.color, texScale: 2.0, shadow: 0.4 })
        : makeClay({ color: def.color, texScale: 3.0, boil: 1.0, waxy: 1.2, glow: def.glow ?? 0.6, shadow: 0.3, lump: 0.0 }));
    }
    return this.matCache.get(kind);
  }

  /** Spawn a puff at a world position. */
  puff(x, y, z, kind = 'dust') {
    const def = KINDS[kind] ?? KINDS.dust;
    const r = rng(this.seed++);
    for (let i = 0; i < def.n; i++) {
      const m = new THREE.Mesh(this._geo(kind, i % 3), this._mat(kind));
      m.castShadow = false;
      m.position.set(x + (r() - 0.5) * 0.3, y + r() * 0.2, z + (r() - 0.5) * 0.4);
      m.scale.setScalar(0.4 + r() * 0.6);
      m.userData = {
        vx: (r() - 0.5) * 2 * def.spread,
        vy: def.rise * (0.5 + r() * 0.8),
        vz: (r() - 0.5) * 0.6,
        g: def.gravity,
        age: 0,
        life: def.life + Math.floor(r() * 3),
        s0: m.scale.x,
        seed: Math.floor(r() * 1000),
      };
      this.group.add(m);
      this.parts.push(m);
    }
  }

  update(dt) {
    const pose = this.world.clock.pose;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const m = this.parts[i];
      const u = m.userData;
      // everything moves on twos: only advance when the pose changes
      if (u.lastPose === pose) continue;
      u.lastPose = pose;
      u.age++;
      const step = 1 / 12;
      m.position.x += u.vx * step;
      m.position.y += u.vy * step;
      m.position.z += u.vz * step;
      u.vy += u.g * 12 * step;
      u.vx *= 0.86;
      const t = u.age / u.life;
      // pop in big, shrink away: replacement-style
      const s = t < 0.15 ? 1.25 : t > 0.7 ? Math.max(0.01, 1 - (t - 0.7) / 0.3) : 1.0;
      m.scale.setScalar(u.s0 * s);
      m.rotation.z = poseRand(this.world.clock, u.seed) * 0.8;
      if (u.age >= u.life) {
        this.group.remove(m);
        this.parts.splice(i, 1);
      }
    }
  }

  clear() {
    for (const m of this.parts) this.group.remove(m);
    this.parts.length = 0;
  }
}
