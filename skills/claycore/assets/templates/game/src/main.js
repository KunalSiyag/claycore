// claycore game template
//
// A minimal side-scroller: a clay hero on a clay ground with a stepped camera rig.
// Replace the level and the hero with your own; keep the clock, the materials,
// the lens and the input wiring.
//
// This is the one template that is still a daylight side-scroller, kept for projects that
// really are side-scrollers. It does not set a mood, so it renders with the rig's default
// daylight. For anything else start from ../world/ (a 3D world) or ../tabletop/ (a small
// tabletop game): both apply the storm-dusk default look. To give this one a mood, call
// applyMood(world, 'stormDusk') from ./lib/moods.js after the World is created.
//
//   npm install && npm run dev
//
// URL flags:
//   ?capture=1   deterministic stepping for recording (window.__step(n), __input, __press)
//   ?debug=1     show the fps readout

import * as THREE from 'three';
import { World } from './lib/world.js';
import { Input } from './lib/input.js';
import { Fx } from './lib/fx.js';
import { Audio } from './lib/audio.js';
import { makeClay, makeFelt, makePainted, makeCotton } from './lib/clayMaterial.js';
import { blob, slab, squash, rng } from './lib/shapes.js';
import { StepSpring, poseNoiseHold } from './lib/poseClock.js';

const params = new URLSearchParams(location.search);
const CAPTURE = params.has('capture');
const DEBUG = params.has('debug');
const world = new World(document.getElementById('stage'), { width: 1920, height: 1080, preserve: CAPTURE });
const { scene, camera } = world;
const input = new Input(window);
const fx = new Fx(world);
const audio = new Audio();
const fpsEl = document.getElementById('fps');

// ---- constants -------------------------------------------------------------
const RUN = 7, JUMP = 14.3, GRAVITY = 34, DASH_SPEED = 16, DASH_TIME = 0.45;
const GROUND_Y = 0;

// ---- set -------------------------------------------------------------------
camera.position.set(0, 3, 15);
camera.lookAt(0, 1.7, 0);

const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(200, 34), makePainted({ color: 0x86a6a2, color2: 0x6d8f8c, texScale: 0.15 }));
backdrop.position.set(0, 10, -11); backdrop.receiveShadow = true; scene.add(backdrop);

for (let i = -3; i < 12; i++) {
  const s = 3 + rng(i + 50)() * 1.6;
  const hill = new THREE.Mesh(blob([s, s * 0.85, s * 0.7], { seed: i + 50 }), makeFelt({ color: 0x557b38, color2: 0x46522b, texScale: 0.5 }));
  hill.position.set(i * 7, 0, -7); hill.castShadow = true; hill.receiveShadow = true; scene.add(hill);
}

const ground = new THREE.Mesh(slab(200, 6, 16, { lump: 0.05, seed: 5 }), makeClay({ color: 0x73994f, colorB: 0x557b38, blend: 0.6, texScale: 0.6, boil: 0, lump: 0.02 }));
ground.position.set(0, -3, -1); ground.receiveShadow = true; scene.add(ground);

// platforms: {x, y, w, h} boxes, top surface at y + h/2 + ... (top is the walkable surface)
const platforms = [
  { x: 8, top: 1.4, w: 3 }, { x: 14, top: 2.6, w: 3 }, { x: 22, top: 1.4, w: 4 },
];
for (const p of platforms) {
  const m = new THREE.Mesh(slab(p.w, 0.5, 2.4, { seed: Math.round(p.x) }), makeClay({ color: 0x8c734a, colorB: 0xa49e6a, blend: 0.5, texScale: 1.2, boil: 0.1 }));
  m.position.set(p.x, p.top - 0.25, 0); m.castShadow = true; m.receiveShadow = true; scene.add(m);
}

// ---- hero ------------------------------------------------------------------
function makeHero() {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  root.add(pivot);
  const body = new THREE.Mesh(blob([0.8, 0.9, 0.72], { seed: 31, lump: 0.05 }), makeClay({ color: 0x3f9c96, colorB: 0x2f7f7c, blend: 0.35, texScale: 1.4, boil: 1, lump: 0.03 }));
  body.position.y = 0.95; body.castShadow = true; pivot.add(body);
  const belly = new THREE.Mesh(blob([0.5, 0.56, 0.34], { seed: 32 }), makeClay({ color: 0xd9cf9c, colorB: 0xc4bd9d, blend: 0.4, texScale: 1.6, boil: 1 }));
  belly.position.set(0, 0.72, 0.5); pivot.add(belly);
  const eyes = [];
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(blob(0.22, { seed: 40 + sx, lump: 0.015 }), makeClay({ color: 0xf4f0e6, boil: 0.4, texScale: 3 }));
    eye.position.set(sx * 0.2, 1.32, 0.6); pivot.add(eye);
    const pupil = new THREE.Mesh(blob(0.09, { seed: 50 + sx, lump: 0.01 }), makeClay({ color: 0x15120f, boil: 0.2, waxy: 1.6, texScale: 4 }));
    pupil.position.set(0, 0, 0.17); eye.add(pupil);
    eyes.push(eye);
  }
  const mouthMat = makeClay({ color: 0x2a1512, boil: 0.6, texScale: 4, waxy: 0.6 });
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 16, Math.PI), mouthMat);
  smile.rotation.z = Math.PI; smile.position.set(0, 1.12, 0.72); pivot.add(smile);
  return { root, pivot, eyes, smile };
}
const hero = makeHero();
scene.add(hero.root);

const H = { x: 0, y: GROUND_Y, vx: 0, vy: 0, w: 0.8, h: 1.7, facing: 1, grounded: true, coyote: 0, buffer: 0, dashT: 0, dashCd: 0, airDash: false, cut: false };
const squashSpring = new StepSpring(3.2, 0.42, 1);

// ---- camera rig: smooth, with a stepped shake ------------------------------
const cam = { x: 0, y: 0, shake: 0, shakePose: -1, ox: 0, oy: 0 };
function updateCamera(dt) {
  const targetX = H.x + H.facing * 1.6;
  cam.x += (targetX - cam.x) * Math.min(1, dt * 4.5);
  cam.y += ((H.y + 1.6) - cam.y) * Math.min(1, dt * 3.0);
  // shake is stepped: it only re-rolls when the pose changes
  if (world.clock.pose !== cam.shakePose) {
    cam.shakePose = world.clock.pose;
    cam.ox = (poseNoiseHold(world.clock, 31, 1)) * cam.shake;
    cam.oy = (poseNoiseHold(world.clock, 32, 1)) * cam.shake;
    cam.shake *= 0.72;
  }
  camera.position.set(cam.x + cam.ox, 3 + (cam.y - 1.6) * 0.5 + cam.oy, 15);
  camera.lookAt(cam.x + cam.ox, 1.7 + (cam.y - 1.6) * 0.5 + cam.oy, 0);
  world.lens.focusOn(camera, new THREE.Vector3(H.x, H.y + 1, 0));
}

// ---- physics ---------------------------------------------------------------
function groundTopAt(x, prevY, newY) {
  // One-way platforms: the hero lands on a platform only if he was above it on the
  // previous frame and is at or below it now. He can walk underneath and jump up
  // through it from below.
  let top = GROUND_Y;
  for (const p of platforms) {
    const over = Math.abs(x - p.x) < p.w / 2 + H.w / 2;
    if (over && prevY >= p.top - 0.05 && newY <= p.top) top = Math.max(top, p.top);
  }
  return top;
}

function stepHero(dt, inp) {
  H.dashCd = Math.max(0, H.dashCd - dt);
  if (inp.jumpPressed) H.buffer = 0.12; else H.buffer = Math.max(0, H.buffer - dt);

  if (inp.dashPressed && H.dashCd <= 0 && (H.grounded || !H.airDash)) {
    H.dashT = DASH_TIME; H.dashCd = 0.8; H.airDash = !H.grounded;
    fx.puff(H.x, H.y + 0.6, 0.3, 'dust');
    audio.sfx('dash');
  }

  if (H.dashT > 0) {
    H.dashT -= dt;
    H.vx = H.facing * DASH_SPEED;
    H.vy = 0;
  } else {
    const target = inp.move * RUN;
    H.vx += (target - H.vx) * Math.min(1, dt * (H.grounded ? 18 : 10));
    if (Math.abs(inp.move) > 0.1) H.facing = Math.sign(inp.move);
    H.vy -= GRAVITY * dt * (H.vy < 0 ? 1.35 : 1);
    // variable jump height: cutting only applies while rising, and only once
    if (!inp.jump && H.vy > 0 && !H.cut) { H.vy *= 0.45; H.cut = true; }
  }

  const prevY = H.y;
  H.x += H.vx * dt;
  H.y += H.vy * dt;

  if (H.vy <= 0) {
    const top = groundTopAt(H.x, prevY, H.y);
    if (H.y <= top) {
      if (!H.grounded) { squashSpring.kick(-Math.min(9, Math.abs(H.vy) * 0.5)); fx.puff(H.x, top + 0.05, 0.2, 'dust'); audio.sfx('land'); }
      H.y = top; H.vy = 0; H.grounded = true; H.airDash = false; H.cut = false;
    } else H.grounded = false;
  } else H.grounded = false;

  H.coyote = H.grounded ? 0.09 : Math.max(0, H.coyote - dt);
  if (H.buffer > 0 && H.coyote > 0) {
    H.vy = JUMP; H.grounded = false; H.coyote = 0; H.buffer = 0; H.cut = false;
    squashSpring.kick(4);
    fx.puff(H.x, H.y + 0.05, 0.2, 'dust');
    audio.sfx('jump');
  }
  if (H.y < -12) { H.x = 0; H.y = GROUND_Y; H.vx = H.vy = 0; }
}

// ---- animation: reads the pose clock --------------------------------------
function animate() {
  const pose = world.clock.pose;
  const t = pose / 12;
  const speed = Math.abs(H.vx);
  let sy = 1 + 0.06 * Math.sin((pose % 4) / 4 * Math.PI * 2);
  let lean = 0;
  if (H.dashT > 0) { sy = 0.72; lean = 0.6; }
  else if (!H.grounded) { sy = H.vy > 0 ? 1.2 : 1.08; }
  else if (speed > 1) {
    sy = 1 + 0.10 * Math.abs(Math.sin(t * Math.PI * 4));     // run bob, 6 poses a cycle
    lean = -0.2 * H.facing;
  }
  sy *= squashSpring.update(world.clock);
  hero.pivot.scale.set(...squash(sy));
  hero.pivot.rotation.z = lean;
  hero.root.position.set(H.x, H.y, 0);
  hero.root.scale.x = H.facing;
  const blink = poseNoiseHold(world.clock, 7, 1) > 0.9;
  hero.eyes.forEach((e) => { e.scale.y = blink ? 0.15 : 1; });
  hero.smile.rotation.z = Math.PI + (H.grounded ? 0 : 0.4);
}

// ---- loop ------------------------------------------------------------------
const FIXED = 1 / 60;
let last = performance.now(), acc = 0, simTime = 0;
function frame(dt) {
  const inp = input.poll();
  simTime += dt;
  world.tick(dt);
  stepHero(dt, inp);
  animate();
  fx.update(dt);
  updateCamera(dt);
  world.render();
  if (DEBUG) fpsEl.textContent = world.fps.toFixed(0) + ' fps';
}

if (CAPTURE) {
  let held = { move: 0, jump: false };
  const press = new Set();
  window.__step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      const inp = { move: held.move, jump: held.jump, jumpPressed: i === 0 && press.has('jump'), dashPressed: i === 0 && press.has('dash') };
      if (i === 0) press.clear();
      const save = input.poll; input.poll = () => inp; frame(FIXED); input.poll = save;
    }
    return { x: H.x, y: H.y, pose: world.clock.pose };
  };
  window.__input = (o) => { held = { ...held, ...o }; };
  // Capture mode logs every sound with its frame time; the recorder renders the log
  // offline and muxes it, so video and sound are the same run.
  audio.log = []; audio.logT = 0; audio.musicLog = [];
  audio.sfx = (name, opts = {}) => { audio.log.push({ t: simTime, name, opts: { gain: opts.gain ?? 1, pitch: opts.pitch ?? 1 } }); };
  audio.ambience = (level = 0.5, storm = 1) => { audio.log.push({ t: simTime, name: 'ambience', opts: { gain: level, pitch: storm } }); };
  audio.music = (zone) => { audio.musicLog.push({ t: simTime, zone }); };
  window.__audioWav = async (seconds) => {
    // the music log and the ambience log go through too: a recording made with these hooks
    // has the same bed as live play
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
  window.__press = (k) => { press.add(k); };
  window.__start = () => {};
  window.__game = { world, hero: H, cam };
  // One line per game: what a recorder or a test wants to know.
  window.__state = () => ({ x: H.x, y: H.y, pose: world.clock.pose, t: simTime });
  window.__ready = true;
} else {
  window.__game = { world, hero: H, cam };
  window.__ready = true;
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    acc += dt; let steps = 0;
    while (acc >= FIXED && steps < 3) { frame(FIXED); acc -= FIXED; steps++; }
  };
  requestAnimationFrame(loop);
}
