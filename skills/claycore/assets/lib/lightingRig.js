// lightingRig.js
// Practical tabletop lighting: one warm key (the only shadow caster), a soft
// cool fill, a warm rim from behind, a ground light for the backdrop horizon,
// and a little spill. One light, one shadow per object.
//
// How the lights actually reach a surface, which is not obvious:
//
//   The clay and craft shaders do NOT read three.js lights. They shade from
//   the shared uniforms in clayGlobals (uKeyDir, uKeyColor, uFillDir,
//   uFillColor, uRimDir, uRimColor, uAmbient, uGroundGlow, uGroundColor).
//   syncShader() copies the rig's directions into those uniforms, and setMood()
//   scales their colours. The three.js light objects exist for two reasons:
//   the key's shadow map (sampled through getShadowMask), and any standard
//   three.js material a builder adds to the scene.
//
//   So the fill, rim and spill THREE lights are visible only to standard
//   three.js materials. To change the fill or rim on clay, use setMood().
//
// The rig moves smoothly (motion-control), never on twos.

import * as THREE from 'three';
import { clayGlobals } from './clayMaterial.js';

export class LightingRig {
  /**
   * @param {THREE.Scene} scene
   * @param {object} o
   */
  constructor(scene, o = {}) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'lightingRig';
    scene.add(this.group);

    // --- Key: warm, upper left, in front. The only shadow caster. ---
    this.key = new THREE.DirectionalLight(0xffdcab, o.keyIntensity ?? 2.4);
    this.key.position.set(-9, 15, 9);
    this.key.target.position.set(0, 0, 0);
    this.key.castShadow = true;
    const s = o.shadowMapSize ?? 2048;
    this.key.shadow.mapSize.set(s, s);
    const sc = this.key.shadow.camera;
    sc.left = -16; sc.right = 16; sc.top = 12; sc.bottom = -8;
    sc.near = 1; sc.far = 60;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.03;
    this.key.shadow.radius = 5.5;      // soft shadow edge: needs renderer.shadowMap.type = PCFShadowMap
    this.key.shadow.blurSamples = 16;  // only used by VSMShadowMap, harmless otherwise
    this.group.add(this.key, this.key.target);

    // --- Fill: cool, large, from camera right, no shadow. ---
    this.fill = new THREE.DirectionalLight(0x8fb2d6, o.fillIntensity ?? 0.5);
    this.fill.position.set(8, 4, 12);
    this.group.add(this.fill);

    // --- Rim: warm, from behind and above, no shadow. ---
    this.rim = new THREE.DirectionalLight(0xffb877, o.rimIntensity ?? 1.1);
    this.rim.position.set(7, 6, -10);
    this.group.add(this.rim);

    // --- Ground light: up-light the backdrop for a bright horizon line. ---
    this.ground = new THREE.PointLight(0xffc98a, o.groundIntensity ?? 60, 60, 2.0);
    this.ground.position.set(0, -1.5, -14);
    this.group.add(this.ground);

    // --- Spill: a faint warm bounce from the table surface. ---
    this.spill = new THREE.HemisphereLight(0xffe9c9, 0x3a4a3a, o.spillIntensity ?? 0.35);
    this.group.add(this.spill);

    // The baselines setMood scales against, and the starting shader colours.
    this._keyBase = this.key.intensity;
    this._fillBase = this.fill.intensity;
    this._rimBase = this.rim.intensity;
    this._groundBase = this.ground.intensity;
    this._ambientBase = clayGlobals.uAmbient.value.clone();
    // The ambient COLOUR is separate from the scale above: a night set wants a
    // blue ambient, a cave a brown one, and both want it dark.
    this._ambientColorBase = clayGlobals.uAmbient.value.clone();
    this._groundColorBase = clayGlobals.uGroundColor.value.clone();
    // The horizon height of the ground glow. Kept separately from the ground
    // light's position so a mood's groundY survives follow()/fitShadow().
    this._groundY = this.ground.position.y;
    clayGlobals.uKeyColor.value.copy(this.key.color);
    clayGlobals.uFillColor.value.copy(this.fill.color);
    clayGlobals.uRimColor.value.copy(this.rim.color);

    // keep the shader's light directions in sync
    this.syncShader();
  }

  /** Point the key at a world position (the rig follows the action). */
  follow(target) {
    this.key.target.position.copy(target);
    this.key.position.set(target.x - 9, target.y + 15, target.z + 9);
    this.key.target.updateMatrixWorld();
    this.fill.position.set(target.x + 8, target.y + 4, 12);
    this.rim.position.set(target.x + 7, target.y + 6, -10);
    this.ground.position.set(target.x, -1.5, -14);
    this.syncShader();
  }

  /**
   * Set the look of a zone:
   *   { key, fill, rim, ground, keyColor, fillColor, rimColor, keyDir }
   *
   * The intensity numbers are RELATIVE to the defaults, not absolute: the clay
   * and craft shaders do their own shading from clayGlobals, so `key: 0.5`
   * halves the key light everywhere, including on the clay. (They used to set
   * only THREE.DirectionalLight.intensity, which no library shader reads, so
   * every mood in the references was unreachable through this method.)
   */
  setMood(m) {
    if (m.key !== undefined) {
      this.key.intensity = m.key;
      clayGlobals.uKeyColor.value.copy(this.key.color).multiplyScalar(m.key / this._keyBase);
    }
    if (m.fill !== undefined) {
      this.fill.intensity = m.fill;
      clayGlobals.uFillColor.value.copy(this.fill.color).multiplyScalar(m.fill / this._fillBase);
    }
    if (m.rim !== undefined) {
      this.rim.intensity = m.rim;
      clayGlobals.uRimColor.value.copy(this.rim.color).multiplyScalar(m.rim / this._rimBase);
    }
    if (m.ground !== undefined) {
      // The ground light is a real shader term now (uGroundGlow/uGroundColor):
      // a warm band at the horizon that falls off upward, on every clay and
      // craft surface. `ground: 0` turns it off; the default is a gentle band.
      this.ground.intensity = m.ground;
      const k = m.ground / this._groundBase;
      clayGlobals.uGroundColor.value.copy(this._groundColorBase).multiplyScalar(k);
      // Only apply the ground light's ambient coupling when the mood is not
      // setting ambient itself; otherwise the two fight and the last one wins.
      if (m.ambient === undefined) {
        clayGlobals.uAmbient.value.copy(this._ambientColorBase).multiplyScalar(0.6 + 0.4 * k);
      }
    }
    if (m.keyColor !== undefined) {
      this.key.color.set(m.keyColor);
      clayGlobals.uKeyColor.value.copy(this.key.color).multiplyScalar(this.key.intensity / this._keyBase);
    }
    if (m.fillColor !== undefined) {
      this.fill.color.set(m.fillColor);
      clayGlobals.uFillColor.value.copy(this.fill.color).multiplyScalar(this.fill.intensity / this._fillBase);
    }
    if (m.rimColor !== undefined) {
      this.rim.color.set(m.rimColor);
      clayGlobals.uRimColor.value.copy(this.rim.color).multiplyScalar(this.rim.intensity / this._rimBase);
    }
    if (m.keyDir !== undefined) clayGlobals.uKeyDir.value.copy(m.keyDir).normalize();
    if (m.fillDir !== undefined) clayGlobals.uFillDir.value.copy(m.fillDir).normalize();
    if (m.rimDir !== undefined) clayGlobals.uRimDir.value.copy(m.rimDir).normalize();
    // `ambient` scales how dark the unlit side is: 1 is the rig default, lower
    // means more contrast between the key and the shadow side. The lighthouse
    // proof scene reaches this by writing clayGlobals.uAmbient directly; a mood
    // can now do it.
    if (m.ambient !== undefined) {
      clayGlobals.uAmbient.value.copy(this._ambientColorBase).multiplyScalar(m.ambient);
    }
    // horizon height and falloff of the ground glow, in world units
    if (m.groundY !== undefined) {
      this._groundY = m.groundY;
      clayGlobals.uGroundGlow.value.x = m.groundY;
    }
    if (m.groundFalloff !== undefined) clayGlobals.uGroundGlow.value.y = m.groundFalloff;
  }

  /**
   * Set the ambient COLOUR as a LINEAR rgb triple or THREE.Color. Separate from
   * setMood({ ambient }), which scales it: a night set wants a blue ambient and
   * a cave a brown one, and both want it dark. Call this first, then a mood's
   * `ambient` scale applies on top.
   *
   * Pass linear rgb, not a hex. `Color.set(0x141a26)` converts from sRGB and
   * lands about 10x darker, which crushes every shadow to black.
   */
  setAmbientColor(rgb) {
    if (Array.isArray(rgb)) this._ambientColorBase.setRGB(rgb[0], rgb[1], rgb[2]);
    else this._ambientColorBase.copy(rgb);
    clayGlobals.uAmbient.value.copy(this._ambientColorBase);
  }

  syncShader() {
    clayGlobals.uKeyDir.value.copy(this.key.position).sub(this.key.target.position).normalize();
    clayGlobals.uRimDir.value.copy(this.rim.position).normalize();
    // The fill used to be hard-coded in the shader at (0.3, 0.2, 0.9), so the
    // rig's fill light could not actually be moved. It is a uniform now.
    clayGlobals.uFillDir.value.copy(this.fill.position).normalize();
    // The horizon height belongs to the mood, not to the rig's ground light:
    // writing the light's y here used to discard a setMood({ groundY }) on the
    // next follow() or fitShadow().
    clayGlobals.uGroundGlow.value.x = this._groundY;
  }

  /** Tighten the shadow frustum around the play area for crisper shadows. */
  /**
   * The lighthouse proof's storm rig, as a preset. Cool moon key at lower intensity,
   * cool fill, cool rim, no horizon glow, near-black blue ambient. Pair it with a warm
   * practical (world.lampUniforms) and a self-lit painted backdrop.
   */
  setStormDusk() {
    this.setAmbientColor([0.050, 0.065, 0.095]);
    this.setMood({ key: 1.5, fill: 0.5, rim: 1.5, ground: 0, ambient: 1,
      keyColor: 0xa9c3ea, fillColor: 0x5f7ea8, rimColor: 0xcfe0ff });
    // The proof writes the shader colours directly after setMood, because the three.js
    // colours are sRGB and the shader wants linear values a touch brighter.
    clayGlobals.uKeyColor.value.setRGB(0.62, 0.76, 1.00).multiplyScalar(1.15);
    clayGlobals.uFillColor.value.setRGB(0.32, 0.41, 0.58);
    clayGlobals.uRimColor.value.setRGB(0.62, 0.76, 1.00).multiplyScalar(0.85);
    return this;
  }

  fitShadow(cx, cy, halfW, halfH) {
    const sc = this.key.shadow.camera;
    sc.left = -halfW; sc.right = halfW; sc.top = halfH; sc.bottom = -halfH;
    sc.updateProjectionMatrix();
    this.key.target.position.set(cx, cy, 0);
    this.key.position.set(cx - 9, cy + 15, 9);
    this.key.target.updateMatrixWorld();
    this.syncShader();
  }
}
