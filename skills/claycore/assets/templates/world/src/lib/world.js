// world.js
// Owns the renderer, scene, camera, lens, lighting rig and pose clock. Everything
// else in the game hangs off this object.

import * as THREE from 'three';
import { Lens } from './lens.js';
import { LightingRig } from './lightingRig.js';
import { PoseClock } from './poseClock.js';
import { updateClay, clayGlobals } from './clayMaterial.js';

export class World {
  constructor(stageEl, opts = {}) {
    this.width = opts.width ?? 1920;
    this.height = opts.height ?? 1080;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.shadowMap.enabled = true;
    // PCFShadowMap, not PCFSoftShadowMap. In three 0.170 the PCF_SOFT branch of
    // getShadow() never reads shadowRadius, so the rig's shadow radius and
    // blurSamples are dead settings and every shadow comes out hard. Only the
    // PCF branch scales its 17 taps by shadowRadius, which is what gives the
    // soft practical-light edge the style needs.
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    stageEl.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1c2422);

    this.camera = new THREE.PerspectiveCamera(28, this.width / this.height, 0.5, 140);
    this.camera.position.set(0, 3, 22);
    this.camera.lookAt(0, 2, 0);

    this.rig = new LightingRig(this.scene);
    // The practical-lamp uniforms, so a level can aim a warm lamp at the set
    // without reaching into the material library.
    this.lampUniforms = {
      uLampPos: clayGlobals.uLampPos, uLampDir: clayGlobals.uLampDir,
      uLampColor: clayGlobals.uLampColor, uLampCone: clayGlobals.uLampCone,
      uLampFall: clayGlobals.uLampFall,
    };
    this.wet = { value: 1.0 };
    this.sceneStats = () => {
      const info = this.renderer.info;
      info.autoReset = false;
      info.reset();
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
      const out = { calls: info.render.calls, triangles: info.render.triangles };
      this.renderer.setRenderTarget(null);
      return out;
    };
    this.lens = new Lens(this.renderer, { width: this.width, height: this.height });
    this.clock = new PoseClock();
    this.time = 0;
    this.fps = 60;
    this._frames = 0;
    this._fpsT = 0;
  }

  /** Advance clocks. dt in seconds (already clamped by the caller). */
  tick(dt) {
    this.clock.tick(dt);
    this.time += dt;
    this._frames++;
    this._fpsT += dt;
    if (this._fpsT >= 0.5) {
      this.fps = this._frames / this._fpsT;
      this._frames = 0; this._fpsT = 0;
    }
  }

  /** Push the pose clock into the clay shaders and render through the lens. */
  render() {
    updateClay(this.clock.pose, this.clock.poseSeconds, this.time);
    this.lens.render(this.scene, this.camera, this.time);
  }

  resize(w, h) {
    this.width = w; this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.lens.setSize(w, h);
  }
}
