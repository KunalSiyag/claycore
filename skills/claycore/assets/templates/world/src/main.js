// claycore 3D world template
//
// A stripped-down storm-dusk island: a cellophane sea with clay wave crests, a clay rock
// with a lighthouse, a cliff path, cotton-wool storm banks, cellophane rain, a painted
// backdrop, and one clay character who walks, runs, jumps and carries a lantern that lights
// what is near it. The mood is the lighthouse proof's, from assets/lib/moods.js.
//
//   npm install && npm run dev
//
// URL flags:
//   ?capture=1   deterministic stepping for recording (window.__step(n), __input, __press)
//   ?debug=1     fps and draw-call readout (hidden otherwise)
//
// What to change: the heightfield in heightAt(), the props, and the goal. What to keep: the
// mood, the lens, the two clocks, the camera rig, the capture hooks.

import * as THREE from 'three';
import { World } from './lib/world.js';
import { applyMood, practical } from './lib/moods.js';
import { Input } from './lib/input.js';
import { Fx } from './lib/fx.js';
import { Audio } from './lib/audio.js';
import { makeClay, makeFelt, makeCotton, makePainted, makeCardboard, makeCellophane, updateClay } from './lib/clayMaterial.js';
import { blob, slab, lumpify, merge, squash, rng } from './lib/shapes.js';
import { StepSpring, poseNoise, poseNoiseHold, POSE_FPS } from './lib/poseClock.js';

const params = new URLSearchParams(location.search);
const CAPTURE = params.has('capture');
const DEBUG = params.has('debug');

const world = new World(document.getElementById('stage'), { width: 1920, height: 1080, preserve: CAPTURE });
const { scene, camera } = world;
const input = new Input(window);
const fx = new Fx(world);
const audio = new Audio();

// ---------------------------------------------------------------------------
// Light: the lighthouse proof's storm-dusk rig, by name.
// ---------------------------------------------------------------------------
const mood = applyMood(world, 'stormDusk');
world.rig.fitShadow(-0.4, 2.4, 11.5, 9.5);
world.rig.key.shadow.mapSize.set(1536, 1536);

const TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------------------
// The ground: one heightfield, and the same function the character walks on
// ---------------------------------------------------------------------------
const PLATEAU = 2.5;
function heightAt(x, z) {
  const e = Math.hypot(x / 7.3, z / 5.1);
  const island = 1 - smooth(0.86, 1.0, e);
  let h = 0.50 - 0.95 * (1 - island);
  const dc = Math.hypot(x + 3.2, z + 2.0) / 4.3;
  h += (PLATEAU - h) * (1 - smooth(0.58, 1.0, dc));
  return h;
}
const walkable = (x, z) => heightAt(x, z) > 0.30 && Math.hypot(x + 3.2, z + 1.6) > 1.24;

// ---------------------------------------------------------------------------
// Set
// ---------------------------------------------------------------------------
// painted backdrop: a board that shows its paint, with the proof's painted horizon glow
const backdropMat = makePainted({ ...mood.backdrop, shadow: 0 });
backdropMat.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('gl_FragColor = vec4(col, uOpacity);',
    'col *= 0.55 + 1.9 * (1.0 - smoothstep(-1.0, 15.0, vWorldPos.y));\n' +
    'col += vec3(0.030, 0.050, 0.075) * (1.0 - smoothstep(0.0, 8.0, vWorldPos.y));\n' +
    'gl_FragColor = vec4(col, uOpacity);');
};
backdropMat.customProgramCacheKey = () => 'claycore-backdrop';
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(150, 62), backdropMat);
backdrop.position.set(0, 14, -17);
scene.add(backdrop);

// cotton-wool storm banks
function cottonBank(list, color, name) {
  const geos = [];
  for (const [x, y, z, s, seed] of list) {
    const r = rng(seed), n = 15 + Math.floor(r() * 5);
    for (let i = 0; i < n; i++) {
      const k = 0.30 + r() * 0.36;
      const g = blob([s * k, s * k * (0.7 + r() * 0.25), s * k * 0.9], { seed: seed * 13 + i, lump: s * k * 0.34, freq: 2.6, seg: 12, rings: 9 });
      g.translate(x + (i - n / 2) * s * 0.42 + (r() - 0.5) * s * 0.6, y + (r() - 0.5) * s * 0.7, z + (r() - 0.5) * s * 0.6);
      geos.push(g);
    }
  }
  const m = new THREE.Mesh(merge(geos), makeCotton({ color, texScale: 1.3, shadow: 0 }));
  m.name = name; scene.add(m);
  return m;
}
{
  const r = rng(404), low = [], high = [];
  for (let i = 0; i < 14; i++) low.push([-30 + i * 4.6 + (r() - 0.5) * 2, 2.6 + r() * 1.3, -13.5 - r() * 1.5, 2.0 + r() * 0.7, 500 + i]);
  for (let i = 0; i < 15; i++) high.push([-32 + i * 4.5 + (r() - 0.5) * 2, 9.4 + r() * 2.4, -13 - r() * 2, 2.6 + r() * 1.0, 600 + i]);
  cottonBank(low, 0x74838f, 'cottonLow');
  cottonBank(high, 0x55636f, 'cottonHigh');
}

// the sea: a crinkled cellophane sheet, re-posed on twos
const seaGeo = new THREE.PlaneGeometry(84, 44, 64, 34);
seaGeo.rotateX(-Math.PI / 2);
const seaMat = makeCellophane({ color: 0x1f4c60, color2: 0x143544, texScale: 0.30 });
seaMat.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('gl_FragColor = vec4(col, uOpacity);',
    'vec3 cn = normalize(wn + (vec3(ccNoise3(vObjPos * 4.1 + uSeed), ccNoise3(vObjPos * 4.1 + 7.0), ccNoise3(vObjPos * 4.1 + 13.0)) - 0.5) * 1.3);\n' +
    '  float ck = clamp(dot(cn, normalize(uKeyDir + v)), 0.0, 1.0);\n' +
    '  col *= 0.50;\n' +
    '  col += uKeyColor * (pow(ck, 40.0) * 0.45 + pow(ck, 9.0) * 0.12);\n' +
    '  col += vec3(0.40, 0.58, 0.75) * pow(clamp(1.0 - dot(cn, v), 0.0, 1.0), 3.0) * 0.16;\n' +
    '  col *= mix(1.0, getShadowMask(), 0.85);\n' +
    '  gl_FragColor = vec4(col, uOpacity);');
};
seaMat.customProgramCacheKey = () => 'claycore-sea';
const sea = new THREE.Mesh(seaGeo, seaMat);
sea.position.set(0, 0.22, -1); sea.receiveShadow = true; sea.name = 'sea';
scene.add(sea);
const seaBase = Float32Array.from(seaGeo.attributes.position.array);

// the island: a clay heightfield
{
  const NX = 120, NZ = 90, pos = [], idx = [];
  for (let iz = 0; iz <= NZ; iz++) for (let ix = 0; ix <= NX; ix++) {
    const x = -8.6 + 17.2 * ix / NX, z = -6.6 + 13.8 * iz / NZ;
    pos.push(x, heightAt(x, z), z);
  }
  for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
    const p = iz * (NX + 1) + ix, q = p + 1, r = p + NX + 1, s = r + 1;
    if (pos[p * 3 + 1] < -0.55 && pos[q * 3 + 1] < -0.55 && pos[r * 3 + 1] < -0.55 && pos[s * 3 + 1] < -0.55) continue;
    idx.push(p, r, q, q, r, s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const ground = new THREE.Mesh(g, makeClay({ color: 0x7a6a5c, colorB: 0x4d4037, blend: 0.5, texScale: 0.9, boil: 0, lump: 0, relief: 0.4, wet: 0.55 }));
  ground.receiveShadow = true; ground.name = 'island';
  scene.add(ground);
}

// the lighthouse: a clay tower, cardboard gallery, wire railing, cellophane lantern room
const lh = new THREE.Group();
lh.position.set(-3.2, PLATEAU, -1.6);
scene.add(lh);
const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; lh.add(m); return m; };
const clay = (a, b, o = {}) => makeClay({ color: a, colorB: b, blend: 0.45, boil: 0, ...o });
const TOWER_H = 3.6, R0 = 1.0, R1 = 0.62, FOOT = 0.30;
add(lumpify(new THREE.CylinderGeometry(1.28, 1.38, FOOT, 32, 3), 0.04, 1.6, 201), clay(0x6d645a, 0x51483f, { texScale: 1.2 }), 0, FOOT / 2, 0);
add(lumpify(new THREE.CylinderGeometry(R1, R0, TOWER_H, 36, 14), 0.035, 1.4, 202), clay(0xe8e0cc, 0xcfc5ab, { texScale: 1.5 }), 0, FOOT + TOWER_H / 2, 0);
for (const [y, seed] of [[1.25, 211], [2.55, 212]]) {
  const rr = (v) => R0 + (R1 - R0) * ((v - FOOT) / TOWER_H);
  add(lumpify(new THREE.CylinderGeometry(rr(y + 0.27) + 0.035, rr(y - 0.27) + 0.035, 0.54, 36, 3), 0.02, 2.2, seed), clay(0xa9351f, 0x7c2415, { texScale: 1.6 }), 0, y, 0);
}
const DECK_Y = FOOT + TOWER_H, LANT_Y = DECK_Y + 0.11;
add(lumpify(new THREE.CylinderGeometry(1.0, 0.96, 0.11, 36, 1), 0.012, 2.0, 241), makeCardboard({ color: 0xa88a5c, color2: 0x7d6a48, texScale: 1.6 }), 0, DECK_Y + 0.055, 0);
add(new THREE.CylinderGeometry(0.50, 0.50, 0.78, 28, 1, true), makeCellophane({ color: 0xffe6a8, color2: 0xf2c46a, texScale: 1.5, opacity: 0.42, side: THREE.DoubleSide, shadow: 0 }), 0, LANT_Y + 0.39, 0).castShadow = false;
add(lumpify(new THREE.ConeGeometry(0.72, 0.62, 28, 5), 0.03, 2.0, 251), clay(0x8c3a22, 0x66271a, { texScale: 1.8 }), 0, LANT_Y + 0.78 + 0.31, 0);
const LAMP_W = new THREE.Vector3(0, LANT_Y + 0.40, 0).add(lh.position);
const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.02, 0.02, 0.02), toneMapped: false });
const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), bulbMat);
bulb.position.copy(LAMP_W).sub(lh.position);
lh.add(bulb);

// clay wave crests: swept strips that pinch to nothing between crests
function waveStrip(w) {
  const { width, height, depth, curl, seed } = w;
  const ctrl = [[-depth, 0], [-depth * 0.62, height * 0.30], [-depth * 0.25, height * 0.74], [0, height], [curl * 0.38, height * 0.95], [curl * 0.72, height * 0.66], [curl * 0.86, height * 0.30], [curl * 0.78, 0]]
    .map(([z, y]) => new THREE.Vector3(z, y, 0));
  const curve = new THREE.CatmullRomCurve3(ctrl, false, 'catmullrom', 0.5);
  const nV = 22, prof = [];
  for (let i = 0; i <= nV; i++) prof.push(curve.getPoint(i / nV));
  const r = rng(seed);
  const f1 = 0.62 + r() * 0.22, ph1 = r() * TAU, f2 = 1.3 + r() * 0.5, ph2 = r() * TAU;
  const crestAt = (x) => 0.03 + 1.10 * Math.pow(0.5 + 0.5 * Math.sin(x * f1 + ph1), 1.7) * (0.82 + 0.26 * Math.sin(x * f2 + ph2));
  const pos = [], idx = [], segX = 120, row = nV + 1;
  for (let ix = 0; ix <= segX; ix++) {
    const x = (ix / segX - 0.5) * width, m = crestAt(x);
    for (let iv = 0; iv <= nV; iv++) pos.push(x, prof[iv].y * m, prof[iv].x);
  }
  for (let ix = 0; ix < segX; ix++) for (let iv = 0; iv < nV; iv++) {
    const a = ix * row + iv, b = (ix + 1) * row + iv, c = a + 1, d = b + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return { geo: lumpify(g, 0.05, 1.5, seed), crestAt, f1, ph1, height };
}
const waves = [
  { z: 12.6, width: 30, height: 2.15, depth: 1.8, curl: 1.0, seed: 18, ph: 0.55, amp: 0.9, c: [0x244656, 0x162c38] },
  { z: 9.6, width: 40, height: 1.30, depth: 1.6, curl: 0.90, seed: 11, ph: 0.00, amp: 0.75, c: [0x3c6f80, 0x274c5c] },
  { z: 7.4, width: 44, height: 1.15, depth: 1.5, curl: 0.85, seed: 12, ph: 0.30, amp: 0.60, c: [0x407486, 0x2a5262] },
  { z: -6.8, width: 46, height: 1.05, depth: 1.4, curl: 0.70, seed: 14, ph: 0.15, amp: 0.45, c: [0x386475, 0x234656] },
  { z: -9.2, width: 48, height: 1.00, depth: 1.4, curl: 0.65, seed: 15, ph: 0.50, amp: 0.40, c: [0x33596a, 0x204050] },
].map((row) => {
  const w = waveStrip(row);
  const mesh = new THREE.Mesh(w.geo, makeClay({ color: row.c[0], colorB: row.c[1], blend: 0.55, texScale: 1.15, boil: 1, lump: 0.05, relief: 0.6 }));
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.position.set(0, 0.02, row.z);
  scene.add(mesh);
  return { ...row, mesh };
});

// ---------------------------------------------------------------------------
// The character
// ---------------------------------------------------------------------------
const H = { x: 3.3, y: heightAt(3.3, 2.7), z: 2.7, vx: 0, vz: 0, vy: 0, grounded: true, facing: -2.2, speed: 0, stride: 0, run: false };
function makeHero() {
  const root = new THREE.Group(), pivot = new THREE.Group();
  root.add(pivot);
  const c = (a, b, o = {}) => makeClay({ color: a, colorB: b, blend: 0.45, texScale: 1.5, boil: 1, relief: 0.36, lump: 0.03, ...o });
  const body = new THREE.Mesh(blob([0.30, 0.36, 0.27], { seed: 31, lump: 0.03, seg: 22, rings: 16 }), c(0xd9a530, 0xb88420));
  body.position.y = 0.46; body.castShadow = true; pivot.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.86, 0.02); pivot.add(head);
  const skull = new THREE.Mesh(blob([0.235, 0.22, 0.225], { seed: 33, lump: 0.02, seg: 20, rings: 14 }), c(0xe9c9a4, 0xd4ad86));
  skull.castShadow = true; head.add(skull);
  const hat = new THREE.Mesh(blob([0.31, 0.05, 0.33], { seed: 34, lump: 0.02, seg: 20, rings: 8 }), c(0xc94a2c, 0xa23820));
  hat.position.set(0, 0.10, -0.03); hat.rotation.x = -0.16; hat.castShadow = true; head.add(hat);
  const crown = new THREE.Mesh(blob([0.21, 0.14, 0.21], { seed: 35, lump: 0.02, seg: 18, rings: 10 }), c(0xc94a2c, 0xa23820));
  crown.position.y = 0.19; crown.castShadow = true; head.add(crown);
  const eyes = [];
  for (const sx of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(sx * 0.088, 0.035, 0.200);
    eye.add(new THREE.Mesh(blob(0.070, { seed: 40 + sx, lump: 0.004, seg: 12, rings: 8 }), c(0xf2efe6, 0xe0dccf, { waxy: 1.4 })));
    const pupil = new THREE.Mesh(blob(0.034, { seed: 43 + sx, lump: 0.002, seg: 10, rings: 6 }), c(0x14161a, 0x0c0d10, { waxy: 1.8 }));
    pupil.position.set(-sx * 0.014, 0, 0.054); eye.add(pupil);
    head.add(eye); eyes.push(eye);
  }
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(sx * 0.27, 0.60, 0.02);
    const m = new THREE.Mesh(blob([0.075, 0.20, 0.075], { seed: 60 + sx, lump: 0.012, seg: 12, rings: 8 }), c(0xd9a530, 0xb88420));
    m.position.y = -0.15; m.castShadow = true; arm.add(m);
    pivot.add(arm); arms.push(arm);
  }
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(sx * 0.12, 0.22, 0);
    const m = new THREE.Mesh(blob([0.085, 0.13, 0.10], { seed: 70 + sx, lump: 0.01, seg: 12, rings: 8 }), c(0x3c4a5c, 0x2c3848));
    m.position.y = -0.10; m.castShadow = true; leg.add(m);
    const boot = new THREE.Mesh(blob([0.09, 0.06, 0.14], { seed: 73 + sx, lump: 0.008, seg: 12, rings: 8 }), c(0x2a2622, 0x1c1a18));
    boot.position.set(0, -0.20, 0.035); boot.castShadow = true; leg.add(boot);
    root.add(leg); legs.push(leg);
  }
  // the hand lantern: a cellophane shade round an emissive clay flame
  const lantern = new THREE.Group();
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.10, 0.19, 12, 1, true), makeCellophane({ color: 0xffe0a0, color2: 0xf2b860, texScale: 3, opacity: 0.62, side: THREE.DoubleSide, shadow: 0 }));
  shade.position.y = -0.20; lantern.add(shade);
  const flame = new THREE.Mesh(blob([0.04, 0.062, 0.04], { seed: 81, lump: 0.008, seg: 8, rings: 6 }), makeClay({ color: 0xffd27a, texScale: 4, emissive: 6.5, boil: 1, shadow: 0 }));
  flame.position.y = -0.20; lantern.add(flame);
  arms[1].add(lantern);
  lantern.position.set(0, -0.40, 0);
  return { root, pivot, head, eyes, arms, legs, lantern };
}
const hero = makeHero();
scene.add(hero.root);
const squashSpring = new StepSpring(3.2, 0.42, 1);
const G = { lit: false, litT: 0, title: !CAPTURE, time: 0 };
const lanternPos = new THREE.Vector3();
const focus = new THREE.Vector3();

// ---------------------------------------------------------------------------
// Camera: the miniature-set rig. High, long lens, looking down at the table.
// ---------------------------------------------------------------------------
const CAM = { yaw: 0, yawTarget: 0, dist: 16.5, height: 5.9, lift: 1.5, look: new THREE.Vector3(H.x, H.y + 0.9, H.z) };
function updateCamera(dt) {
  const nudge = (input.down.has('camL') ? 1 : 0) - (input.down.has('camR') ? 1 : 0);
  CAM.yawTarget = Math.max(-0.75, Math.min(0.75, CAM.yawTarget + nudge * 1.1 * dt));
  if (!nudge) CAM.yawTarget *= Math.exp(-0.6 * dt);
  CAM.yaw += (CAM.yawTarget - CAM.yaw) * (1 - Math.exp(-6 * dt));
  const k = 1 - Math.exp(-3.2 * dt);
  CAM.look.x += (H.x + H.vx * 0.25 - CAM.look.x) * k;
  CAM.look.z += (H.z + H.vz * 0.25 - CAM.look.z) * k;
  CAM.look.y += (Math.max(0.4, H.y) * 0.72 + 0.7 - CAM.look.y) * (1 - Math.exp(-2.0 * dt));
  const sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw);
  camera.position.set(CAM.look.x + sy * CAM.dist + 1.2 * cy, CAM.look.y + CAM.height - CAM.lift, CAM.look.z + cy * CAM.dist - 1.2 * sy);
  camera.lookAt(CAM.look.x, CAM.look.y + 0.35, CAM.look.z);
  camera.updateMatrixWorld();
}

// ---------------------------------------------------------------------------
// Frame
// ---------------------------------------------------------------------------
const FIXED = 1 / 60;
world.renderer.info.autoReset = false;
let frameCount = 0;

function stepHero(dt, inp) {
  const sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw);
  let mx = inp.moveX, mz = inp.moveZ;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }
  const wx = mx * cy + mz * sy, wz = -mx * sy + mz * cy;
  const top = inp.run ? 3.1 : 1.6;
  H.vx += (wx * top - H.vx) * (1 - Math.exp(-(H.grounded ? 14 : 6) * dt));
  H.vz += (wz * top - H.vz) * (1 - Math.exp(-(H.grounded ? 14 : 6) * dt));
  H.speed = Math.hypot(H.vx, H.vz);
  H.run = inp.run && H.speed > 2.0;
  if (H.speed > 0.25) {
    let d = Math.atan2(H.vx, H.vz) - H.facing;
    while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    H.facing += d * (1 - Math.exp(-10 * dt));
  }
  const nx = H.x + H.vx * dt, nz = H.z + H.vz * dt;
  if (walkable(nx, nz)) { H.x = nx; H.z = nz; }
  else if (walkable(nx, H.z)) { H.x = nx; H.vz = 0; }
  else if (walkable(H.x, nz)) { H.z = nz; H.vx = 0; }
  else { H.vx = H.vz = 0; }
  const ground = heightAt(H.x, H.z);
  if (inp.jumpPressed && H.grounded) { H.vy = 5.2; H.grounded = false; squashSpring.kick(5.5); audio.sfx('jump', { gain: 0.6 }); }
  if (!H.grounded) {
    H.vy -= 16 * dt; H.y += H.vy * dt;
    if (H.y <= ground) { H.y = ground; H.grounded = true; squashSpring.kick(-7); audio.sfx('land', { gain: 0.7 }); fx.puff(H.x, H.y + 0.05, H.z, 'dust'); }
  } else H.y += (ground - H.y) * (1 - Math.exp(-18 * dt));
  if (H.grounded && H.speed > 0.6) {
    const before = Math.floor(H.stride);
    H.stride += H.speed * dt / (H.run ? 0.52 : 0.40);
    if (Math.floor(H.stride) !== before) audio.sfx('step', { gain: H.run ? 0.55 : 0.42, pitch: 0.85 + 0.3 * (Math.floor(H.stride * 7.3) % 5) / 5 });
  }
}

function animate() {
  const pose = world.clock.pose, lp = (pose % 72) / 72;
  const run = H.run, cyc = run ? 6 : 8;
  const ph = (Math.floor(H.stride * 2) % cyc) / cyc;      // stepped: the stride is read per pose
  let sy = 1, lean = 0, arm = 0, leg = 0, bob = 0;
  if (!H.grounded) { sy = H.vy > 0 ? 1.18 : 1.06; leg = H.vy > 0 ? 0.5 : -0.3; arm = H.vy > 0 ? -0.9 : 0.6; }
  else if (H.speed > 0.5) {
    const s = Math.sin(ph * TAU), c = Math.cos(ph * TAU);
    leg = (run ? 0.85 : 0.6) * s; arm = (run ? 0.9 : 0.55) * s;
    bob = (run ? 0.07 : 0.035) * Math.abs(c); sy = 1 + (run ? 0.07 : 0.03) * Math.abs(c) - 0.02;
    lean = (run ? 0.22 : 0.08) * Math.min(1, H.speed / 2);
  } else sy = 1 + 0.03 * Math.sin((pose % 4) / 4 * TAU);   // idle breathing, four poses
  sy *= squashSpring.update(world.clock);
  hero.pivot.scale.set(...squash(sy));
  hero.pivot.rotation.x = lean;
  hero.pivot.position.y = bob;
  hero.root.position.set(H.x, H.y, H.z);
  hero.root.rotation.y = H.facing;
  hero.legs[0].rotation.x = leg; hero.legs[1].rotation.x = -leg;
  hero.arms[1].rotation.set(-0.95 + 0.05 * poseNoise({ pose }, 5), 0, 0.30);
  hero.arms[0].rotation.set(-arm, 0, -0.12);
  hero.lantern.rotation.x = 0.95 + 0.12 * poseNoise({ pose }, 6);
  const blink = poseNoiseHold(world.clock, 7, 1) > 0.86;
  hero.eyes.forEach((e) => { e.scale.y = blink ? 0.15 : 1; });

  // the sea, the waves and the lamp, on twos
  const p = seaGeo.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) {
    const x = seaBase[i], z = seaBase[i + 2];
    p[i + 1] = 0.10 * Math.sin(z * 0.85 - TAU * 3 * lp + Math.sin(x * 0.35) * 1.2) + 0.045 * Math.sin(x * 1.3 + z * 0.5 + TAU * 2 * lp);
  }
  seaGeo.attributes.position.needsUpdate = true;
  seaGeo.computeVertexNormals();
  for (const w of waves) {
    w.mesh.position.x = w.amp * Math.sin(TAU * (w.ph + 2 * lp));
    w.mesh.position.y = 0.10 * Math.sin(TAU * (w.ph * 2 + 4 * lp));
    w.mesh.rotation.z = 0.018 * Math.sin(TAU * (w.ph + 2 * lp + 0.2));
  }
  const ang = -0.55 + TAU * lp;
  const dir = new THREE.Vector3(Math.cos(ang), Math.tan(-0.17), -Math.sin(ang)).normalize();
  const power = G.lit ? 1 : 0;
  practical(world, 0, { pos: LAMP_W, dir, power: power * (1.0 + 1.6 * Math.max(0, dir.dot(new THREE.Vector3(camera.position.x - LAMP_W.x, 0, camera.position.z - LAMP_W.z).normalize())) ** 3) });
  bulbMat.color.setRGB(7.0, 5.4, 2.9).multiplyScalar(power);
  hero.lantern.getWorldPosition(lanternPos);
  practical(world, 1, { pos: lanternPos, power: 0.62 });
}

function frame(dt) {
  world.renderer.info.reset();
  world.tick(frameCount === 0 ? FIXED * 0.5 : dt);
  G.time += dt;
  const inp = input.poll();
  stepHero(dt, G.title ? { moveX: 0, moveZ: 0, run: false, jumpPressed: false } : inp);
  if (!G.lit && !G.title && Math.hypot(H.x + 3.15, H.z + 0.38) < 0.85) { G.lit = true; audio.sfx('lamp'); fx.puff(LAMP_W.x, LAMP_W.y, LAMP_W.z, 'spark'); }
  if (G.lit) G.litT += dt;
  animate();
  fx.update(dt);
  updateCamera(dt);
  focus.set(H.x, H.y + 0.55, H.z);
  world.lens.focusOn(camera, focus);
  const lp = world.clock.pose % 72;
  updateClay(lp, lp / POSE_FPS, lp / POSE_FPS);
  world.lens.render(scene, camera, frameCount * FIXED);
  frameCount++;
  if (DEBUG) { const el = document.getElementById('fps'); if (el) el.textContent = `${world.fps.toFixed(0)} fps  pose ${world.clock.pose}  calls ${world.renderer.info.render.calls}`; }
}

// ---------------------------------------------------------------------------
// Title card, loop and capture hooks
// ---------------------------------------------------------------------------
const titleEl = document.getElementById('title');
function startGame() {
  if (!G.title) return;
  G.title = false;
  if (titleEl) { titleEl.classList.remove('on'); titleEl.style.opacity = 0; }
  audio.resume();
  audio.music('dusk');
  audio.ambience(0.55, 1);
}
if (titleEl && !CAPTURE) titleEl.classList.add('on');

if (CAPTURE) {
  let held = { moveX: 0, moveZ: 0, run: false };
  const press = new Set();
  audio.log = []; audio.musicLog = [];
  audio.sfx = (name, opts = {}) => { audio.log.push({ t: G.time, name, opts: { gain: opts.gain ?? 1, pitch: opts.pitch ?? 1 } }); };
  audio.ambience = (level = 0.5, storm = 1) => { audio.log.push({ t: G.time, name: 'ambience', opts: { gain: level, pitch: storm } }); };
  audio.music = (zone) => { audio.musicLog.push({ t: G.time, zone }); };
  window.__step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      const inp = { moveX: held.moveX, moveZ: held.moveZ, run: held.run, jumpPressed: i === 0 && press.has('jump') };
      if (i === 0) press.clear();
      const save = input.poll; input.poll = () => inp; frame(FIXED); input.poll = save;
    }
    return window.__state();
  };
  window.__input = (o) => { held = { ...held, ...o }; };
  window.__press = (k) => { press.add(k); };
  window.__start = startGame;
  window.__frame = frame;
  window.__world = world;
  // One line per game: what a recorder or a test wants to know.
  window.__state = () => ({ x: +H.x.toFixed(3), y: +H.y.toFixed(3), z: +H.z.toFixed(3), pose: world.clock.pose, lit: G.lit, t: +G.time.toFixed(3) });
  // The logged sounds rendered offline, as a 16-bit WAV, so a recording has the same
  // sound as live play (music bed and ambience included).
  window.__audioWav = async (seconds) => {
    const buf = await audio.renderOffline({ duration: seconds, events: audio.log, musicEvents: audio.musicLog });
    const n = buf.length, ch = buf.numberOfChannels;
    const out = new DataView(new ArrayBuffer(44 + n * ch * 2));
    const w = (o, str) => { for (let i = 0; i < str.length; i++) out.setUint8(o + i, str.charCodeAt(i)); };
    w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVEfmt ');
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
    out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * ch * 2, true);
    out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); w(36, 'data');
    out.setUint32(40, n * ch * 2, true);
    const chans = []; for (let c = 0; c < ch; c++) chans.push(buf.getChannelData(c));
    let o = 44;
    for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { out.setInt16(o, Math.max(-1, Math.min(1, chans[c][i])) * 32767, true); o += 2; }
    return Array.from(new Uint8Array(out.buffer));
  };
  window.__ready = true;
} else {
  input.onKey = (k) => { if (k === 'start') startGame(); if (k === 'mute') audio.setMuted(!audio.muted); };
  input.onAny = () => { audio.resume(); };
  window.__world = world;
  window.__start = startGame;
  window.__state = () => ({ x: H.x, y: H.y, z: H.z, pose: world.clock.pose, lit: G.lit });
  window.__ready = true;
  let last = performance.now(), acc = 0;
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    acc += dt; let steps = 0;
    while (acc >= FIXED && steps < 6) { frame(FIXED); acc -= FIXED; steps++; }
  };
  requestAnimationFrame(loop);
}
