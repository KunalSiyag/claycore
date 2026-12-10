// claycore tabletop template
//
// A small tabletop game set that is NOT a platformer and does not assume one: a felt board
// with a clay rim, a cellophane pond, a candle as the warm practical, cotton-wool banks, a
// painted backdrop, and a marker the player moves with the arrow keys and places with Space.
// No hero, no gravity, no side view.
//
// The lighting is the lighthouse proof's recipe by default (assets/lib/moods.js): a dark
// cool ambient, one warm practical in frame, a cool key, a self-lit backdrop. That is what
// the earlier daylight tabletops were missing. A daylight look is a deliberate choice made
// afterwards, and needs its own preset in MOODS; the library ships stormDusk,
// dawnAfterStorm and nightLantern.
//
//   npm install && npm run dev
//
// URL flags:
//   ?capture=1   deterministic stepping for recording (window.__step(n), __input, __press)
//   ?debug=1     fps and draw-call readout (hidden otherwise)

import * as THREE from 'three';
import { World } from './lib/world.js';
import { applyMood, practical } from './lib/moods.js';
import { Input } from './lib/input.js';
import { Fx } from './lib/fx.js';
import { Audio } from './lib/audio.js';
import { makeClay, makeFelt, makeCotton, makePainted, makeCardboard, makeWire, makeCellophane, updateClay } from './lib/clayMaterial.js';
import { blob, slab, lumpify, merge, rng } from './lib/shapes.js';
import { poseNoise, poseNoiseHold, POSE_FPS } from './lib/poseClock.js';

const params = new URLSearchParams(location.search);
const CAPTURE = params.has('capture');
const DEBUG = params.has('debug');

const world = new World(document.getElementById('stage'), { width: 1920, height: 1080, preserve: CAPTURE });
const { scene, camera } = world;
const input = new Input(window);
const fx = new Fx(world);
const audio = new Audio();

// ---------------------------------------------------------------------------
// Light: the proof's recipe, by name. A warm candle is the practical.
// ---------------------------------------------------------------------------
const mood = applyMood(world, 'stormDusk');
world.rig.fitShadow(0, 1.0, 9.5, 7.5);
world.rig.key.shadow.mapSize.set(1536, 1536);
const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------
// Camera: the miniature-set angle. High, long lens, looking down at the table.
// ---------------------------------------------------------------------------
camera.position.set(0.8, 9.5, 15.5);
camera.lookAt(0, 0.6, 0);
camera.updateMatrixWorld();
world.lens.focusOn(camera, new THREE.Vector3(0, 0.6, 0));

// ---------------------------------------------------------------------------
// Set
// ---------------------------------------------------------------------------
// painted backdrop, lit from below by its own paint. It uses the mood's own backdrop
// colours and selfLit, so the board shows its paint rather than the dark ambient.
const backdropMat = makePainted({ ...mood.backdrop, shadow: 0 });
backdropMat.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('gl_FragColor = vec4(col, uOpacity);',
    'col *= 0.55 + 1.9 * (1.0 - smoothstep(-1.0, 12.0, vWorldPos.y));\n' +
    'col += vec3(0.030, 0.050, 0.075) * (1.0 - smoothstep(0.0, 7.0, vWorldPos.y));\n' +
    'gl_FragColor = vec4(col, uOpacity);');
};
backdropMat.customProgramCacheKey = () => 'claycore-backdrop';
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(70, 30), backdropMat);
backdrop.position.set(0, 9, -13);
scene.add(backdrop);

// cotton-wool banks behind the board
{
  const r = rng(404), geos = [];
  for (let i = 0; i < 9; i++) {
    const x = -16 + i * 4.2 + (r() - 0.5) * 2, y = 1.6 + r() * 1.2, z = -9 - r() * 1.5, s = 1.8 + r() * 0.6, seed = 500 + i;
    const rr = rng(seed), n = 14;
    for (let k = 0; k < n; k++) {
      const q = 0.30 + rr() * 0.36;
      const g = blob([s * q, s * q * 0.8, s * q * 0.9], { seed: seed * 13 + k, lump: s * q * 0.34, freq: 2.6, seg: 12, rings: 9 });
      g.translate(x + (k - n / 2) * s * 0.42 + (rr() - 0.5) * s * 0.6, y + (rr() - 0.5) * s * 0.7, z + (rr() - 0.5) * s * 0.6);
      geos.push(g);
    }
  }
  scene.add(new THREE.Mesh(merge(geos), makeCotton({ color: 0x74838f, texScale: 1.3, shadow: 0 })));
}

// the table: a slab of clay under a felt board
const table = new THREE.Mesh(slab(22, 1.0, 13, { seed: 5, round: 0.2, lump: 0.06 }), makeClay({ color: 0x5a4a3c, colorB: 0x40342a, blend: 0.5, texScale: 0.7, boil: 0, relief: 0.5, wet: 0.3 }));
table.position.set(0, -0.5, 0); table.receiveShadow = true; table.castShadow = true;
scene.add(table);
const board = new THREE.Mesh(slab(11, 0.16, 7, { seed: 6, round: 0.3, lump: 0.03 }), makeFelt({ color: 0x3f5a3a, color2: 0x2f4630, texScale: 0.9 }));
board.position.set(0, 0.08, 0); board.receiveShadow = true; board.castShadow = true;
scene.add(board);

// a clay rim round a cellophane pond
const rim = new THREE.Mesh(lumpify(new THREE.TorusGeometry(1.7, 0.22, 10, 44), 0.05, 1.6, 21), makeClay({ color: 0x8a7a66, colorB: 0x64584a, blend: 0.5, texScale: 1.2, boil: 0, wet: 0.8 }));
rim.rotation.x = Math.PI / 2; rim.scale.set(1.25, 0.8, 1); rim.position.set(-1.6, 0.22, 0.2); rim.castShadow = true; rim.receiveShadow = true;
scene.add(rim);
const pond = new THREE.Mesh(new THREE.CircleGeometry(1.65, 40), makeCellophane({ color: 0x1f4c60, color2: 0x143544, texScale: 0.5 }));
pond.rotation.x = -Math.PI / 2; pond.scale.set(1.25, 0.8, 1); pond.position.set(-1.6, 0.20, 0.2); pond.receiveShadow = true;
scene.add(pond);

// the practical: a candle on a clay saucer
const candle = new THREE.Group();
candle.position.set(3.4, 0.16, -1.2);
const saucer = new THREE.Mesh(lumpify(new THREE.CylinderGeometry(0.55, 0.62, 0.10, 24, 1), 0.02, 2, 31), makeClay({ color: 0xb99a45, color2: 0x8c734a, blend: 0.5, texScale: 4, boil: 0, waxy: 1.6 }));
saucer.position.y = 0.05; saucer.castShadow = true; candle.add(saucer);
const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.9, 14), makeClay({ color: 0xe8e0cc, colorB: 0xcfc5ab, blend: 0.4, texScale: 3, boil: 0 }));
stick.position.y = 0.55; stick.castShadow = true; candle.add(stick);
const flame = new THREE.Mesh(blob([0.07, 0.13, 0.07], { seed: 33, lump: 0.015, seg: 10, rings: 8 }), makeClay({ color: 0xffd27a, texScale: 4, emissive: 7.0, boil: 1, shadow: 0 }));
flame.position.y = 1.12; candle.add(flame);
scene.add(candle);
const FLAME_W = new THREE.Vector3(3.4, 1.3, -1.2);

// props: a few clay pebbles, a cardboard box, a wire with a paper flag
{
  const r = rng(77), geos = [];
  for (let i = 0; i < 16; i++) {
    const s = 0.12 + r() * 0.16;
    const g = blob([s, s * 0.6, s], { seed: 80 + i, lump: s * 0.3, seg: 12, rings: 8 });
    g.translate(-5 + r() * 10, 0.16 + s * 0.3, -3 + r() * 6);
    geos.push(g);
  }
  const peb = new THREE.Mesh(merge(geos), makeClay({ color: 0x8f8a80, colorB: 0x6f6a62, blend: 0.5, texScale: 2.2, boil: 0, wet: 0.7 }));
  peb.castShadow = true; peb.receiveShadow = true; scene.add(peb);
  const box = new THREE.Mesh(slab(1.3, 0.8, 1.0, { seed: 90, round: 0.08, lump: 0.02 }), makeCardboard({ color: 0xa88a5c, color2: 0x7d6a48, texScale: 1.6 }));
  box.position.set(4.2, 0.56, 1.8); box.rotation.y = 0.4; box.castShadow = true; box.receiveShadow = true; scene.add(box);
}

// ---------------------------------------------------------------------------
// The marker the player moves: a clay bead on a wire stand
// ---------------------------------------------------------------------------
const M = { x: 0.6, z: 1.6, placed: 0 };
const marker = new THREE.Group();
const bead = new THREE.Mesh(blob([0.22, 0.20, 0.22], { seed: 41, lump: 0.02, seg: 18, rings: 12 }), makeClay({ color: 0xd9a530, colorB: 0xb88420, blend: 0.45, texScale: 1.5, boil: 1, relief: 0.36 }));
bead.position.y = 0.42; bead.castShadow = true; marker.add(bead);
const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6), makeWire({ color: 0x8a7a5a, texScale: 3 }));
stem.position.y = 0.21; marker.add(stem);
scene.add(marker);
const marks = [];
const markGeo = blob([0.16, 0.04, 0.16], { seed: 44, lump: 0.01, seg: 12, rings: 6 });
const markMat = makeClay({ color: 0xc94a2c, colorB: 0xa23820, blend: 0.4, texScale: 2, boil: 0.2, relief: 0.3 });
const G = { title: !CAPTURE, time: 0 };

// ---------------------------------------------------------------------------
// Frame
// ---------------------------------------------------------------------------
const FIXED = 1 / 60;
world.renderer.info.autoReset = false;
let frameCount = 0;

function step(dt, inp) {
  // move on the board plane: left/right/up/down, no gravity
  const sp = 2.2;
  M.x = Math.max(-5.2, Math.min(5.2, M.x + inp.moveX * sp * dt));
  M.z = Math.max(-3.2, Math.min(3.2, M.z + inp.moveZ * sp * dt));
  if (inp.jumpPressed) {
    const m = new THREE.Mesh(markGeo, markMat);
    m.position.set(M.x, 0.19, M.z); m.castShadow = true; m.receiveShadow = true;
    scene.add(m); marks.push(m);
    if (marks.length > 12) scene.remove(marks.shift());
    M.placed++;
    audio.sfx('tap', { gain: 0.8, pitch: 0.9 + 0.2 * (M.placed % 5) / 5 });
    fx.puff(M.x, 0.2, M.z, 'dust');
  }
}

function animate() {
  const pose = world.clock.pose;
  marker.position.set(M.x, 0.16, M.z);
  marker.rotation.y = 0.3 * poseNoise({ pose }, 3);
  bead.position.y = 0.42 + 0.015 * poseNoise({ pose }, 4);
  // the candle flickers on twos, and the practical lamp follows it
  const fl = 0.9 + 0.1 * poseNoise({ pose }, 5);
  flame.scale.set(1, fl, 1);
  flame.rotation.y = poseNoise({ pose }, 6) * 0.5;
  practical(world, 0, { pos: FLAME_W, color: [1.0, 0.76, 0.42], power: 0.85 * fl, cone: [-1, -1], fall: [0.30, 0.55] });
}

function frame(dt) {
  world.renderer.info.reset();
  world.tick(frameCount === 0 ? FIXED * 0.5 : dt);
  G.time += dt;
  const inp = input.poll();
  step(dt, G.title ? { moveX: 0, moveZ: 0, jumpPressed: false } : inp);
  animate();
  fx.update(dt);
  const lp = world.clock.pose % 72;
  updateClay(lp, lp / POSE_FPS, lp / POSE_FPS);
  world.lens.render(scene, camera, frameCount * FIXED);
  frameCount++;
  if (DEBUG) { const el = document.getElementById('fps'); if (el) el.textContent = `${world.fps.toFixed(0)} fps  pose ${world.clock.pose}  calls ${world.renderer.info.render.calls}`; }
}

// ---------------------------------------------------------------------------
// Title card, loop and capture hooks. The hooks are generic: no hero, no warp.
// ---------------------------------------------------------------------------
const titleEl = document.getElementById('title');
function startGame() {
  if (!G.title) return;
  G.title = false;
  if (titleEl) { titleEl.classList.remove('on'); titleEl.style.opacity = 0; }
  audio.resume();
  audio.music('dusk');
  audio.ambience(0.35, 0.3);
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
  window.__state = () => ({ x: +M.x.toFixed(3), z: +M.z.toFixed(3), placed: M.placed, pose: world.clock.pose, t: +G.time.toFixed(3) });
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
  window.__state = () => ({ x: M.x, z: M.z, placed: M.placed, pose: world.clock.pose });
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
