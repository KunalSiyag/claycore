import * as THREE from 'three';
import { Field } from './board/field.js';
import { Board } from './board/board.js';
import { Player } from './board/player.js';
import { Lens } from './board/lens.js';
import { beach } from './pieces/beach.js';
import { bottle } from './pieces/bottle.js';

const PIECES = { beach, bottle };
const capture = new URLSearchParams(location.search).has('capture');
if (capture) document.body.classList.add('capture');

const stage = document.getElementById('stage');
const W = capture ? 1920 : innerWidth, Hh = capture ? 1080 : innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: capture });
renderer.setPixelRatio(1); renderer.setSize(W, Hh);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1612);
const camera = new THREE.PerspectiveCamera(24, W / Hh, 5, 900);
camera.up.set(0, 1, 0);

const field = new Field();
const board = new Board(scene, field);
board.setEnv(renderer, scene);
const lens = new Lens(renderer, { width: W, height: Hh, grain: 0.035, vignette: 0.42, ca: 0.003, warmth: 0.15, exposure: 1.0 });
lens.gradeMat.uniforms.uGamma.value.set(1 / 2.2, 1 / 2.2, 1 / 2.2);
lens.gradeMat.uniforms.uLift.value.set(0.0, 0.0, 0.005);
lens.aperture = 0.35; lens.maxRadius = 14;

// camera: an overhead rig over the board's centre; capture drives it with __cam
const CAM = { pos: new THREE.Vector3(0, -14, 94), look: new THREE.Vector3(0, 0, 0), fov: 24, aperture: 0.35, focus: null };
function placeCamera() {
  camera.position.copy(CAM.pos); camera.lookAt(CAM.look); camera.fov = CAM.fov; camera.updateProjectionMatrix();
  lens.aperture = CAM.aperture;
  if (CAM.focus) lens.focusOn(camera, new THREE.Vector3(...CAM.focus)); else lens.focusOn(camera, CAM.look);
}

let player = null, livePh = 0, pieceName = 'beach';
function load(name) {
  pieceName = name;
  field.clear();
  player = new Player(field, PIECES[name]());
  livePh = 0;
}

function render(t = performance.now() / 1000) {
  board.update();
  placeCamera();
  lens.render(scene, camera, t);
}

if (capture) {
  window.__load = (name) => { load(name); return player.total; };
  window.__poses = (k = 1) => { for (let i = 0; i < k; i++) player.step(); return { pose: player.pose, done: player.done, total: player.total }; };
  window.__finish = () => { player.finish(); return player.pose; };
  window.__live = (ph) => { player.livePose(ph); };
  window.__cam = (o) => {
    if (o.pos) CAM.pos.set(...o.pos); if (o.look) CAM.look.set(...o.look);
    if (o.fov) CAM.fov = o.fov; if (o.aperture != null) CAM.aperture = o.aperture; if ('focus' in o) CAM.focus = o.focus;
  };
  window.__render = (t) => { render(t); return true; };
  window.__piece = () => player.piece;
  load('beach');
  render(0);
  window.__ready = true;
} else {
  load(pieceName);
  let paused = false, acc = 0, last = performance.now();
  let yaw = 0, pitch = 0, drag = null;
  addEventListener('keydown', (e) => {
    if (e.key === '1') load('beach'); if (e.key === '2') load('bottle');
    if (e.key === 'r' || e.key === 'R') load(pieceName);
    if (e.code === 'Space') paused = !paused;
  });
  addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, yaw, pitch]; });
  addEventListener('pointerup', () => { drag = null; });
  addEventListener('pointermove', (e) => { if (!drag) return; yaw = drag[2] + (e.clientX - drag[0]) * 0.004; pitch = Math.max(0, Math.min(1.1, drag[3] + (e.clientY - drag[1]) * 0.004)); });
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; lens.setSize(innerWidth, innerHeight); });
  const tick = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!paused) {
      acc += dt;
      while (acc >= 1 / 12) {
        acc -= 1 / 12;
        if (!player.done) player.step(); else player.livePose(++livePh);
      }
    }
    const d = 94, el = Math.PI / 2 - 0.15 - pitch;
    CAM.pos.set(Math.sin(yaw) * Math.cos(el) * d, -Math.cos(yaw) * Math.cos(el) * d, Math.sin(el) * d);
    render(now / 1000);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
