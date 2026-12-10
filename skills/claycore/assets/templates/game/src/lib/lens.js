// lens.js
// The macro lens and the photographic post stack.
//  - Render the scene to a float target with a depth texture.
//  - Depth of field: a gather blur whose radius grows with circle of confusion,
//    with highlights boosted so out-of-focus speculars become bokeh discs.
//  - Vignette, film grain, a hair of chromatic aberration at the frame edge,
//    and a warm/cool colour grade that matches the reference key art.
//  - The lens runs on the SMOOTH clock. Grain re-seeds every frame, like a
//    sensor, not every pose.

import * as THREE from 'three';

const FS_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// ---- CoC from depth -------------------------------------------------------
const COC_FRAG = /* glsl */ `
uniform sampler2D tDepth;
uniform float uNear; uniform float uFar;
uniform float uFocus;      // focus distance in view units
uniform float uAperture;   // lens strength
varying vec2 vUv;
float viewZ(vec2 uv){
  float d = texture2D(tDepth, uv).x;
  float z = d * 2.0 - 1.0;
  return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear));
}
void main(){
  float z = viewZ(vUv);
  // signed circle of confusion, clamped to a sane maximum
  float coc = (z - uFocus) / max(z, 0.001) * uAperture;
  gl_FragColor = vec4(clamp(coc, -1.0, 1.0), 0.0, 0.0, 1.0);
}
`;

// ---- Bokeh gather ---------------------------------------------------------
const DOF_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tCoc;
uniform vec2 uTexel;
uniform float uMaxRadius;   // in pixels
uniform float uBokehBoost;
varying vec2 vUv;
#define TAPS 32
void main(){
  float coc = texture2D(tCoc, vUv).x;
  float r = abs(coc) * uMaxRadius;
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  // golden-angle spiral: even disc coverage with few taps
  for(int i=0;i<TAPS;i++){
    float fi = float(i) + 0.5;
    float a = fi * 2.39996323;
    float rr = sqrt(fi / float(TAPS)) * r;
    vec2 o = vec2(cos(a), sin(a)) * rr * uTexel;
    vec3 c = texture2D(tColor, vUv + o).rgb;
    float s = texture2D(tCoc, vUv + o).x;
    // a sample contributes if its own blur reaches us (prevents sharp foreground bleeding)
    float w = smoothstep(0.0, 1.0, abs(s) * uMaxRadius - rr + 1.0);
    // highlights bloom into discs
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    w *= 1.0 + uBokehBoost * smoothstep(0.75, 1.6, lum);
    acc += c * w;
    wsum += w;
  }
  vec3 base = texture2D(tColor, vUv).rgb;
  vec3 outc = wsum > 0.001 ? acc / wsum : base;
  // blend between sharp and blurred by the local blur amount
  float mixv = clamp(r / max(uMaxRadius * 0.35, 1.0), 0.0, 1.0);
  gl_FragColor = vec4(mix(base, outc, mixv), 1.0);
}
`;

// ---- Final grade: vignette, grain, CA, tone ---------------------------------
const GRADE_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform vec2 uTexel;
uniform float uTime;
uniform float uVignette;
uniform float uGrain;
uniform float uCA;
uniform float uExposure;
uniform vec3 uLift; uniform vec3 uGamma; uniform vec3 uGain;
uniform float uWarmth;
uniform float uFade;        // 0 = normal, 1 = black (for transitions)
varying vec2 vUv;
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 aces(vec3 x){
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
void main(){
  vec2 c = vUv - 0.5;
  float r2 = dot(c, c);
  // lateral chromatic aberration grows toward the frame edge
  vec2 off = c * r2 * uCA;
  vec3 col;
  col.r = texture2D(tColor, vUv + off).r;
  col.g = texture2D(tColor, vUv).g;
  col.b = texture2D(tColor, vUv - off).b;
  col *= uExposure;
  // vignette: a real lens loses light toward the corners
  float vig = 1.0 - uVignette * smoothstep(0.08, 0.62, r2 * 1.9);
  col *= vig;
  // grade
  col = aces(col);
  col = pow(max(col, 0.0), uGamma);
  col = col * uGain + uLift * (1.0 - col);
  // warmth split: shadows cool, highlights warm
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(col * vec3(0.96, 1.0, 1.06), col * vec3(1.05, 1.0, 0.94), smoothstep(0.2, 0.8, lum));
  col = mix(col, col * vec3(1.04, 1.0, 0.95), uWarmth);
  // film grain: luminance-weighted, re-seeded every frame
  float g = hash(gl_FragCoord.xy + fract(uTime) * 517.0) - 0.5;
  float g2 = hash(gl_FragCoord.yx * 1.3 + fract(uTime * 1.7) * 311.0) - 0.5;
  col += (g * 0.7 + g2 * 0.3) * uGrain * (0.6 + 0.8 * (1.0 - lum));
  col *= 1.0 - uFade;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export class Lens {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {object} o
   */
  constructor(renderer, o = {}) {
    this.renderer = renderer;
    this.width = o.width ?? 1920;
    this.height = o.height ?? 1080;
    this.enabled = o.enabled ?? true;

    const depthTex = new THREE.DepthTexture(this.width, this.height);
    depthTex.type = THREE.UnsignedIntType;
    this.sceneRT = new THREE.WebGLRenderTarget(this.width, this.height, {
      type: THREE.HalfFloatType,
      depthTexture: depthTex,
      depthBuffer: true,
      samples: 0,
    });
    this.cocRT = new THREE.WebGLRenderTarget(this.width / 2, this.height / 2, {
      type: THREE.HalfFloatType, depthBuffer: false,
    });
    this.dofRT = new THREE.WebGLRenderTarget(this.width, this.height, {
      type: THREE.HalfFloatType, depthBuffer: false,
    });

    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    this.quad.frustumCulled = false;
    this.fsScene.add(this.quad);

    this.cocMat = new THREE.ShaderMaterial({
      uniforms: {
        tDepth: { value: depthTex }, uNear: { value: 0.1 }, uFar: { value: 200 },
        uFocus: { value: 10 }, uAperture: { value: 1.0 },
      },
      vertexShader: FS_VERT, fragmentShader: COC_FRAG, depthTest: false, depthWrite: false,
    });
    this.dofMat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: this.sceneRT.texture }, tCoc: { value: this.cocRT.texture },
        uTexel: { value: new THREE.Vector2(1 / this.width, 1 / this.height) },
        uMaxRadius: { value: 22 }, uBokehBoost: { value: 2.5 },
      },
      vertexShader: FS_VERT, fragmentShader: DOF_FRAG, depthTest: false, depthWrite: false,
    });
    this.gradeMat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: this.dofRT.texture },
        uTexel: { value: new THREE.Vector2(1 / this.width, 1 / this.height) },
        uTime: { value: 0 },
        uVignette: { value: o.vignette ?? 0.55 },
        uGrain: { value: o.grain ?? 0.045 },
        uCA: { value: o.ca ?? 0.012 },
        uExposure: { value: o.exposure ?? 1.0 },
        uLift: { value: new THREE.Vector3(0.02, 0.025, 0.035) },
        uGamma: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
        uGain: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
        uWarmth: { value: o.warmth ?? 0.5 },
        uFade: { value: 0 },
      },
      vertexShader: FS_VERT, fragmentShader: GRADE_FRAG, depthTest: false, depthWrite: false,
    });

    this.focus = 10;
    this.aperture = o.aperture ?? 1.0;
    this.maxRadius = o.maxRadius ?? 22;
  }

  setSize(w, h) {
    this.width = w; this.height = h;
    this.sceneRT.setSize(w, h);
    this.cocRT.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    this.dofRT.setSize(w, h);
    this.dofMat.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.gradeMat.uniforms.uTexel.value.set(1 / w, 1 / h);
  }

  /** Render the scene through the lens. */
  render(scene, camera, time) {
    const r = this.renderer;
    if (!this.enabled) {
      r.setRenderTarget(null);
      r.render(scene, camera);
      return;
    }
    r.setRenderTarget(this.sceneRT);
    r.clear();
    r.render(scene, camera);

    this.cocMat.uniforms.uNear.value = camera.near;
    this.cocMat.uniforms.uFar.value = camera.far;
    this.cocMat.uniforms.uFocus.value = this.focus;
    this.cocMat.uniforms.uAperture.value = this.aperture;
    this._pass(this.cocMat, this.cocRT);

    this.dofMat.uniforms.uMaxRadius.value = this.maxRadius * (this.height / 1080);
    this._pass(this.dofMat, this.dofRT);

    this.gradeMat.uniforms.uTime.value = time;
    this._pass(this.gradeMat, null);
  }

  _pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.fsScene, this.fsCam);
  }

  /** Convenience: set the focus from a world position. */
  focusOn(camera, worldPos) {
    const v = worldPos.clone().applyMatrix4(camera.matrixWorldInverse);
    this.focus = Math.max(0.5, -v.z);
  }
}
