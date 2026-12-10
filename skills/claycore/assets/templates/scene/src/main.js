// claycore scene template
// A single tabletop set with one character, animated on twos. Replace the set and
// the character with your own; keep the clock, the materials and the lens.
//
//   npm install && npm run dev
//
// URL flags:
//   ?capture=1   deterministic stepping for recording (window.__step(n))
//   ?debug=1     show the fps readout

import * as THREE from 'three';
import { World } from './lib/world.js';
import { applyMood, practical } from './lib/moods.js';
import { makeClay, makeFelt, makeCotton, makePainted, makeCardboard, makeCellophane, updateClay } from './lib/clayMaterial.js';
import { blob, sausage, slab, rng, squash } from './lib/shapes.js';
import { poseTrack, StepSpring, poseNoise, poseNoiseHold } from './lib/poseClock.js';

const params = new URLSearchParams(location.search);
const CAPTURE = params.has('capture');
const world = new World(document.getElementById('stage'), { width: 1920, height: 1080, preserve: CAPTURE });
const { scene, camera } = world;

// ---- light: the lighthouse proof's storm-dusk rig, by name -----------------
// A daylight meadow is a deliberate choice made afterwards, and needs its own preset in
// MOODS; the library ships stormDusk, dawnAfterStorm and nightLantern.
const mood = applyMood(world, 'stormDusk');
world.rig.fitShadow(0, 1.5, 12, 8);

// ---- camera: the miniature-set angle. High, long lens, looking down at the table ----
camera.position.set(0.6, 7.2, 16.5);
camera.lookAt(0, 1.2, 0);
camera.updateMatrixWorld();
world.lens.focusOn(camera, new THREE.Vector3(-1.5, 1.0, 0.6));

// ---- backdrop: painted board, with a ground light behind it ----------------
const backdropMat = makePainted({ ...mood.backdrop, shadow: 0 });
backdropMat.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('gl_FragColor = vec4(col, uOpacity);',
    'col *= 0.55 + 1.9 * (1.0 - smoothstep(-1.0, 15.0, vWorldPos.y));\n' +
    'col += vec3(0.030, 0.050, 0.075) * (1.0 - smoothstep(0.0, 8.0, vWorldPos.y));\n' +
    'gl_FragColor = vec4(col, uOpacity);');
};
backdropMat.customProgramCacheKey = () => 'claycore-backdrop';
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(70, 30), backdropMat);
backdrop.position.set(0, 9, -11);
scene.add(backdrop);

// ---- the practical: a lantern on a post. Every clay and craft surface is lit by it ----
const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.2, 8), makeClay({ color: 0x4a3a2c, colorB: 0x3a2c22, blend: 0.4, texScale: 3, boil: 0 }));
post.position.set(3.2, 1.1, -0.6); post.castShadow = true; scene.add(post);
const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.5, 14, 1, true),
  makeCellophane({ color: 0xffe0a0, color2: 0xf2b860, texScale: 3, opacity: 0.6, side: THREE.DoubleSide, shadow: 0 }));
lampShade.position.set(3.2, 2.45, -0.6); scene.add(lampShade);
const lampFlame = new THREE.Mesh(blob([0.10, 0.16, 0.10], { seed: 91, lump: 0.015, seg: 10, rings: 8 }),
  makeClay({ color: 0xffd27a, texScale: 4, emissive: 7.0, boil: 1, shadow: 0 }));
lampFlame.position.set(3.2, 2.45, -0.6); scene.add(lampFlame);
const LAMP = new THREE.Vector3(3.2, 2.45, -0.6);

// ---- felt hills (mid set) --------------------------------------------------
for (const [x, s, z, seed] of [[-8, 3.4, -7, 11], [1, 4.2, -8, 12], [9, 3.2, -7, 13]]) {
  const hill = new THREE.Mesh(blob([s, s * 0.85, s * 0.7], { seed }),
    makeFelt({ color: 0x2c4a3e, color2: 0x223a32, texScale: 0.5 }));
  hill.position.set(x, 0, z);
  hill.castShadow = true; hill.receiveShadow = true;
  scene.add(hill);
}

// ---- cotton wool clouds ----------------------------------------------------
for (const [x, y, seed] of [[-6, 7.5, 21], [3, 8.5, 22], [9, 7.0, 23]]) {
  const g = new THREE.Group();
  const r = rng(seed);
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(blob(0.5 + r() * 0.45, { seed: seed + i }),
      makeCotton({ color: 0x74838f, texScale: 0.8 }));
    b.position.set((i - 2) * 0.6, (r() - 0.5) * 0.45, (r() - 0.5) * 0.4);
    b.castShadow = false;      // clouds sit far back; their shadows on the backdrop look wrong
    g.add(b);
  }
  g.position.set(x, y, -8.5);
  g.userData.x0 = x;
  scene.add(g);
  (world.clouds ??= []).push(g);
}

// ---- ground: a long slab of clay with two tones ----------------------------
const ground = new THREE.Mesh(
  slab(70, 6.0, 16, { lump: 0.05, seed: 5 }),
  makeClay({ color: 0x5f7f4a, colorB: 0x46603c, blend: 0.6, texScale: 0.6, boil: 0.0, lump: 0.02, wet: 0.4 }),
);
ground.position.set(0, -3.0, -1);
ground.receiveShadow = true;
scene.add(ground);

// ---- a pebble path ---------------------------------------------------------
for (let i = 0; i < 16; i++) {
  const p = new THREE.Mesh(blob([0.5, 0.14, 0.42], { seed: 40 + i, lump: 0.04 }),
    makeClay({ color: 0x8c734a, colorB: 0xa49e6a, blend: 0.5, texScale: 1.4, boil: 0.0 }));
  p.position.set(-8 + i * 1.05, 0.06, 1.3 + Math.sin(i * 1.3) * 0.4);
  p.castShadow = true; p.receiveShadow = true;
  scene.add(p);
}

// ---- a cardboard box as a platform ----------------------------------------
const box = new THREE.Mesh(slab(3, 1.6, 2.4, { seed: 60 }), makeCardboard({ color: 0x8c734a, color2: 0x635e42, texScale: 0.7 }));
box.position.set(5.5, 0.8, -0.4);
box.castShadow = true; box.receiveShadow = true;
scene.add(box);

// ---- the character ---------------------------------------------------------
function makeCharacter() {
  const root = new THREE.Group();
  const pivot = new THREE.Group();       // squash and stretch happen here
  root.add(pivot);
  const body = new THREE.Mesh(blob([0.95, 1.05, 0.85], { seed: 31, lump: 0.05 }),
    makeClay({ color: 0x3f9c96, colorB: 0x2f7f7c, blend: 0.35, texScale: 1.3, boil: 1.0, lump: 0.03 }));
  body.position.y = 1.05; body.castShadow = true;
  pivot.add(body);
  const belly = new THREE.Mesh(blob([0.62, 0.7, 0.4], { seed: 32 }),
    makeClay({ color: 0xd9cf9c, colorB: 0xc4bd9d, blend: 0.4, texScale: 1.5, boil: 1.0 }));
  belly.position.set(0, 0.72, 0.60);
  pivot.add(belly);
  const eyes = [];
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(blob(0.26, { seed: 40 + sx, lump: 0.015 }), makeClay({ color: 0xf4f0e6, boil: 0.4, texScale: 3 }));
    eye.position.set(sx * 0.24, 1.55, 0.72);
    pivot.add(eye);
    const pupil = new THREE.Mesh(blob(0.11, { seed: 50 + sx, lump: 0.01 }), makeClay({ color: 0x15120f, boil: 0.2, waxy: 1.6, texScale: 4 }));
    pupil.position.set(0, 0, 0.2);
    eye.add(pupil);
    eyes.push({ eye, pupil });
  }
  // replacement mouths: swap, never morph
  const mouths = {};
  const mouthMat = makeClay({ color: 0x2a1512, boil: 0.6, texScale: 4, waxy: 0.6 });
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 16, Math.PI), mouthMat);
  smile.rotation.z = Math.PI; smile.position.set(0, 1.30, 0.86);
  const open = new THREE.Mesh(blob([0.17, 0.14, 0.06], { seed: 70 }), mouthMat);
  open.position.set(0, 1.28, 0.86);
  const big = new THREE.Mesh(blob([0.24, 0.2, 0.06], { seed: 71 }), mouthMat);
  big.position.set(0, 1.27, 0.86);
  mouths.smile = smile; mouths.open = open; mouths.big = big;
  for (const m of Object.values(mouths)) pivot.add(m);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.90, 0.17, 10, 32),
    makeClay({ color: 0x8a2f1a, colorB: 0x5c1f12, blend: 0.5, texScale: 3, boil: 1 }));
  scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.98; scarf.castShadow = true;
  pivot.add(scarf);
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(sausage(0.16, 0.7, { seed: 80 + sx }), makeClay({ color: 0x3f9c96, colorB: 0x2f7f7c, blend: 0.3, boil: 1, texScale: 2 }));
    arm.position.set(sx * 0.85, 1.15, 0);
    arm.rotation.z = sx * -0.6;
    arm.castShadow = true;
    pivot.add(arm);
    arms.push(arm);
  }
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(sausage(0.2, 0.5, { seed: 90 + sx }), makeClay({ color: 0x2f7f7c, boil: 1, texScale: 2 }));
    leg.position.set(sx * 0.35, 0.5, 0);
    leg.rotation.z = Math.PI;
    leg.castShadow = true;
    root.add(leg);                      // legs are outside the pivot so they stay planted
    legs.push(leg);
  }
  return { root, pivot, eyes, mouths, arms, legs };
}

const actor = makeCharacter();
actor.root.position.set(-1.5, 0, 0.6);
scene.add(actor.root);

// ---- animation: everything below reads the pose clock ----------------------
const land = new StepSpring(3.2, 0.42, 1);
let lastPose = -1;
let jumpT = -1;      // seconds since the jump started, on the pose clock

function animate() {
  const pose = world.clock.pose;
  const t = pose / 12;                 // pose time in seconds

  // idle breathing: 4 poses per breath, 6% height change
  const breath = 1 + 0.06 * Math.sin((pose % 4) / 4 * Math.PI * 2);
  let sy = breath;

  // a jump every 3 seconds: anticipation (2 poses), launch (1 pose), air, squash landing
  const cycle = 3.0;
  const phase = (t % cycle) / cycle;
  if (phase < 0.11 && jumpT < 0) sy = 0.75;                 // anticipation crouch
  else if (phase >= 0.11 && phase < 0.17) sy = 1.22;        // launch stretch
  else if (phase >= 0.17 && phase < 0.55) sy = 1.05;        // air
  const yAir = (phase >= 0.17 && phase < 0.55)
    ? Math.sin((phase - 0.17) / 0.38 * Math.PI) * 2.4 : 0;
  actor.root.position.y = yAir;
  if (phase >= 0.55 && phase < 0.6 && lastPose >= 0) land.kick(-5);
  sy *= land.update(world.clock);

  actor.pivot.scale.set(...squash(sy));
  actor.pivot.position.y = 0;

  // arms up in the air, down on the ground
  const up = yAir > 0.2;
  actor.arms.forEach((a, i) => { a.rotation.z = (i === 0 ? -1 : 1) * (up ? 2.4 : 0.6); });

  // blink: 1 pose closed, irregular
  const blink = poseNoiseHold(world.clock, 7, 1) > 0.9;
  actor.eyes.forEach(({ eye }) => { eye.scale.y = blink ? 0.15 : 1; });
  // eye darts
  const dart = poseNoiseHold(world.clock, 9, 6);
  actor.eyes.forEach(({ pupil }) => { pupil.position.x = dart * 0.06; });

  // mouth swap
  const mouth = up ? (yAir > 1.8 ? 'big' : 'open') : 'smile';
  for (const [k, m] of Object.entries(actor.mouths)) m.visible = k === mouth;

  // clouds drift on twos
  for (const c of world.clouds) c.position.x = c.userData.x0 + Math.sin(t * 0.15 + c.userData.x0) * 0.6;
  // the practical lamp follows the flame, on twos
  practical(world, 0, { pos: LAMP, power: 0.8 * (0.92 + 0.08 * poseNoise({ pose }, 5)) });

  lastPose = pose;
}

// ---- loop ------------------------------------------------------------------
let last = performance.now();
const FIXED = 1 / 60;

function frame(dt) {
  world.tick(dt);
  animate();
  world.lens.focusOn(camera, new THREE.Vector3(actor.root.position.x, 1.2 + actor.root.position.y, 0.6));
  world.render();
}

if (CAPTURE) {
  window.__step = (n = 1) => { for (let i = 0; i < n; i++) frame(FIXED); return { pose: world.clock.pose, t: world.t }; };
  window.__world = world;
  window.__ready = true;
} else {
  // Wall-clock dt, capped at 0.25 s. The cap only exists to stop a tab that was
  // in the background from jumping the animation on return. A tighter cap (the
  // old 0.05 s, with a three-step accumulator) silently slows the pose clock
  // below about 20 fps: at 10 fps the shot runs at 6 poses a second instead of
  // 12, and nothing on screen says so. Keep the cap loose and let the pose
  // clock keep real time.
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now;
    frame(dt);
  };
  window.__world = world;
  window.__ready = true;
  requestAnimationFrame(loop);
}
