// moods.js -- the lighting presets that ship with the skill.
//
// The default is the lighthouse proof's storm-dusk rig. A developer who installs the skill
// gets that look by calling one function, not by finding the right numbers.
//
// Every preset:
//   1. sets the ambient COLOUR (linear rgb) and the mood scales,
//   2. writes the shader colours the clay actually shades from,
//   3. sets the lens,
//   4. leaves the practical lamps to the caller (see `practical()` below).
//
// The clay and craft shaders do not read three.js lights. They shade from the shared
// uniforms in clayGlobals, so a preset that only set three.js intensities would do nothing.

import * as THREE from 'three';
import { clayGlobals } from './clayMaterial.js';

export const MOODS = {
  // The proof's own numbers. A cool moon key at low intensity, a cool fill, a cool rim, a
  // near-black blue ambient, no horizon glow, and a warm practical somewhere in frame.
  stormDusk: {
    ambient: [0.050, 0.065, 0.095],
    key: 1.5, fill: 0.5, rim: 1.5, ground: 0,
    keyColor: 0xa9c3ea, fillColor: 0x5f7ea8, rimColor: 0xcfe0ff,
    shaderKey: [0.62, 0.76, 1.00, 1.15],
    shaderFill: [0.32, 0.41, 0.58, 1.0],
    shaderRim: [0.62, 0.76, 1.00, 0.85],
    background: 0x05080c,
    lens: { aperture: 1.15, maxRadius: 24, exposure: 1.25, grain: 0.05, vignette: 0.6 },
    // what a practical lamp looks like in this mood
    lamp: { color: [1.0, 0.80, 0.46], cone: [0.90, 0.985], fall: [0.010, 0.30] },
    backdrop: { color: 0x24384c, color2: 0x1a2a3b, texScale: 0.11, selfLit: 1 },
  },
  // The same set after the storm passes: the key warms and lifts, the ambient opens, the
  // painted board warms. Used as the ending of the island build.
  dawnAfterStorm: {
    ambient: [0.130, 0.112, 0.095],
    key: 1.5, fill: 0.5, rim: 1.5, ground: 0,
    keyColor: 0xffd69a, fillColor: 0x8f8c96, rimColor: 0xffcc8f,
    shaderKey: [1.0, 0.84, 0.62, 1.40],
    shaderFill: [0.46, 0.44, 0.46, 1.0],
    shaderRim: [1.0, 0.80, 0.56, 1.0],
    background: 0x1b1a18,
    lens: { aperture: 1.15, maxRadius: 24, exposure: 1.47, grain: 0.05, vignette: 0.6 },
    lamp: { color: [1.0, 0.80, 0.46], cone: [0.90, 0.985], fall: [0.010, 0.30] },
    backdrop: { color: 0x24384c, color2: 0x1a2a3b, texScale: 0.11, selfLit: 1 },
  },
  // A night set lit by one lamp the player carries: darker still, so the practical does the
  // work. The same recipe as the proof with the key turned down.
  nightLantern: {
    ambient: [0.040, 0.050, 0.072],
    key: 1.0, fill: 0.35, rim: 1.3, ground: 0,
    keyColor: 0xa9c3ea, fillColor: 0x5f7ea8, rimColor: 0xcfe0ff,
    shaderKey: [0.62, 0.76, 1.00, 0.75],
    shaderFill: [0.32, 0.41, 0.58, 0.7],
    shaderRim: [0.62, 0.76, 1.00, 0.75],
    background: 0x04060a,
    lens: { aperture: 1.25, maxRadius: 24, exposure: 1.35, grain: 0.055, vignette: 0.65 },
    lamp: { color: [1.0, 0.78, 0.42], cone: [-1, -1], fall: [0.55, 1.6] },
    backdrop: { color: 0x1c2a3a, color2: 0x121d2a, texScale: 0.11, selfLit: 1 },
  },
};

/**
 * Apply a mood preset to a World. Returns the preset so the caller can read `lamp`.
 *   const m = applyMood(world, 'stormDusk');
 */
export function applyMood(world, name = 'stormDusk') {
  const m = MOODS[name] ?? MOODS.stormDusk;
  const rig = world.rig;
  rig.setAmbientColor(m.ambient);
  rig.setMood({ key: m.key, fill: m.fill, rim: m.rim, ground: m.ground, ambient: 1,
    keyColor: m.keyColor, fillColor: m.fillColor, rimColor: m.rimColor });
  const set = (u, a) => clayGlobals[u].value.setRGB(a[0], a[1], a[2]).multiplyScalar(a[3]);
  set('uKeyColor', m.shaderKey);
  set('uFillColor', m.shaderFill);
  set('uRimColor', m.shaderRim);
  world.scene.background = new THREE.Color(m.background);
  world.lens.aperture = m.lens.aperture;
  world.lens.maxRadius = m.lens.maxRadius;
  world.lens.gradeMat.uniforms.uExposure.value = m.lens.exposure;
  world.lens.gradeMat.uniforms.uGrain.value = m.lens.grain;
  world.lens.gradeMat.uniforms.uVignette.value = m.lens.vignette;
  world.mood = m;
  world.moodName = name;
  return m;
}

/**
 * Blend the current shader colours toward another preset by t (0..1). Call once per frame
 * for a mood change; the rig is a dimmer being turned, never a cut.
 */
export function blendMood(world, name, t) {
  const m = MOODS[name];
  if (!m) return;
  const cur = world.mood;
  const lerp = (u, a) => { const v = clayGlobals[u].value; v.setRGB(a[0], a[1], a[2]).multiplyScalar(a[3]); return v; };
  const k = new THREE.Color(), f = new THREE.Color(), r = new THREE.Color(), a = new THREE.Color();
  k.copy(cur.shaderKey ? new THREE.Color(cur.shaderKey[0], cur.shaderKey[1], cur.shaderKey[2]).multiplyScalar(cur.shaderKey[3]) : clayGlobals.uKeyColor.value);
  f.copy(cur.shaderFill ? new THREE.Color(cur.shaderFill[0], cur.shaderFill[1], cur.shaderFill[2]).multiplyScalar(cur.shaderFill[3]) : clayGlobals.uFillColor.value);
  r.copy(cur.shaderRim ? new THREE.Color(cur.shaderRim[0], cur.shaderRim[1], cur.shaderRim[2]).multiplyScalar(cur.shaderRim[3]) : clayGlobals.uRimColor.value);
  a.copy(cur.ambient ? new THREE.Color(cur.ambient[0], cur.ambient[1], cur.ambient[2]) : clayGlobals.uAmbient.value);
  lerp('uKeyColor', [k.r + (m.shaderKey[0] * m.shaderKey[3] - k.r) * t, k.g + (m.shaderKey[1] * m.shaderKey[3] - k.g) * t, k.b + (m.shaderKey[2] * m.shaderKey[3] - k.b) * t, 1]);
  lerp('uFillColor', [f.r + (m.shaderFill[0] * m.shaderFill[3] - f.r) * t, f.g + (m.shaderFill[1] * m.shaderFill[3] - f.g) * t, f.b + (m.shaderFill[2] * m.shaderFill[3] - f.b) * t, 1]);
  lerp('uRimColor', [r.r + (m.shaderRim[0] * m.shaderRim[3] - r.r) * t, r.g + (m.shaderRim[1] * m.shaderRim[3] - r.g) * t, r.b + (m.shaderRim[2] * m.shaderRim[3] - r.b) * t, 1]);
  lerp('uAmbient', [a.r + (m.ambient[0] - a.r) * t, a.g + (m.ambient[1] - a.g) * t, a.b + (m.ambient[2] - a.b) * t, 1]);
  world.lens.gradeMat.uniforms.uExposure.value = world.lens.gradeMat.uniforms.uExposure.value + (m.lens.exposure - world.lens.gradeMat.uniforms.uExposure.value) * t;
  if (t >= 1) { world.mood = m; world.moodName = name; }
}

/**
 * Aim one of the four practical lamp slots. Every clay and craft surface, cellophane
 * included, is lit by them.
 *   practical(world, 0, { pos, dir, color, power, cone, fall })
 * `cone` is [cosOuter, cosInner]; pass [-1, -1] for an omni lamp (a lantern, a window).
 */
export function practical(world, slot, o = {}) {
  const u = world.lampUniforms;
  const m = world.mood ?? MOODS.stormDusk;
  if (o.pos) u.uLampPos.value[slot].copy(o.pos);
  if (o.dir) u.uLampDir.value[slot].copy(o.dir).normalize();
  const c = o.color ?? m.lamp.color;
  const p = o.power ?? 1;
  u.uLampColor.value[slot].setRGB(c[0], c[1], c[2]).multiplyScalar(p);
  const cone = o.cone ?? m.lamp.cone;
  const fall = o.fall ?? m.lamp.fall;
  u.uLampCone.value[slot].set(cone[0], cone[1]);
  u.uLampFall.value[slot].set(fall[0], fall[1]);
}
