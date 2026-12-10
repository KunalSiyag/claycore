// The white board the clay sits on, rendered from the clay field: displaced geometry, fine
// normals from the height map, a raking key light with heightfield self-shadow, contact
// occlusion, waxy clay sheen, a glossy board, and an aluminium frame on a wooden table.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const VERT = /* glsl */`
uniform sampler2D tH;
varying vec2 vUv;
varying vec3 vW;
void main(){
  vUv = uv;
  vec3 p = position;
  p.z += texture2D(tH, uv).r;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */`
precision highp float;
uniform sampler2D tH, tC;
uniform vec2 uTex, uSize;
uniform float uDx;
uniform vec3 uL, uLCol, uF, uFCol, uSky, uGround, uBoard;
varying vec2 vUv;
varying vec3 vW;

float H(vec2 uv){ return texture2D(tH, uv).r; }
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }

void main(){
  float h = H(vUv);
  vec2 e = uTex;
  float hl = H(vUv - vec2(e.x, 0.0)), hr = H(vUv + vec2(e.x, 0.0));
  float hd = H(vUv - vec2(0.0, e.y)), hu = H(vUv + vec2(0.0, e.y));
  vec3 n = normalize(vec3((hl - hr) / (2.0 * uDx), (hd - hu) / (2.0 * uDx), 1.0));
  float clay = smoothstep(0.004, 0.03, h);

  // micro surface: plasticine has a fine soft grain and the odd speck; the board is near-smooth
  vec2 wp = vW.xy;
  float g1 = vnoise(wp * 34.0), g2 = vnoise(wp * 34.0 + vec2(0.37, 0.0)), g3 = vnoise(wp * 34.0 + vec2(0.0, 0.37));
  float k1 = vnoise(wp * 90.0), k2 = vnoise(wp * 90.0 + vec2(0.13, 0.0)), k3 = vnoise(wp * 90.0 + vec2(0.0, 0.13));
  vec2 micro = vec2(g1 - g2, g1 - g3) * 0.55 + vec2(k1 - k2, k1 - k3) * 0.35;
  n = normalize(n + vec3(micro * mix(0.02, 0.32, clay), 0.0));

  vec3 cc = pow(texture2D(tC, vUv).rgb / 1.0, vec3(2.2));
  float speck = step(0.985, hash(floor(wp * 60.0))) * clay;
  cc *= 1.0 - 0.25 * speck;
  vec3 alb = mix(uBoard, cc, clay);
  // a thin smear lets the white board glow through
  alb = mix(alb, mix(alb, uBoard, 0.4), (1.0 - smoothstep(0.015, 0.08, h)) * clay);

  // heightfield shadow toward the key light, penumbra widening with distance
  vec2 Lxy = normalize(uL.xy);
  float tanE = uL.z / length(uL.xy);
  float sh = 1.0, d = 0.02;
  for (int i = 0; i < 42; i++) {
    vec2 p = vW.xy + Lxy * d;
    vec2 uv = p / uSize + 0.5;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) break;
    float rayH = h + d * tanE;
    float hs = H(uv);
    sh = min(sh, clamp((rayH - hs) / (0.07 * d + 0.004) + 0.15, 0.0, 1.0));
    if (rayH > 1.6 || sh < 0.01) break;
    d *= 1.12;
  }

  // contact occlusion from the surrounding clay
  float ao = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7854 + 0.4;
    vec2 dir = vec2(cos(a), sin(a));
    ao += clamp((H(vUv + dir * 0.12 / uSize) - h) / 0.12, 0.0, 1.0);
    ao += clamp((H(vUv + dir * 0.45 / uSize) - h) / 0.45, 0.0, 1.0) * 0.8;
    ao += clamp((H(vUv + dir * 1.2 / uSize) - h) / 1.2, 0.0, 1.0) * 0.5;
  }
  ao = clamp(1.0 - ao / 8.0 * 0.62, 0.0, 1.0);

  vec3 V = normalize(cameraPosition - vW);
  float NL = dot(n, uL);
  float wrap = 0.25 * clay;
  float diff = clamp((NL + wrap) / (1.0 + wrap), 0.0, 1.0);
  vec3 col = alb * uLCol * diff * sh;
  // light scattered inside the clay: a warm, saturated bloom past the terminator
  col += alb * alb * uLCol * 0.22 * clay * sh * smoothstep(-0.3, 0.4, NL) * (1.0 - diff);
  col += alb * uFCol * clamp(dot(n, uF) * 0.5 + 0.5, 0.0, 1.0) * ao;
  col += alb * mix(uGround, uSky, n.z * 0.5 + 0.5) * ao;

  // specular: soft waxy sheen on clay, a tighter gloss on the melamine board
  vec3 Hv = normalize(uL + V);
  float NH = max(dot(n, Hv), 0.0), NV = max(dot(n, V), 0.0);
  float rough = mix(0.16, 0.48 + 0.1 * g1, clay);
  float a2 = rough * rough * rough * rough;
  float D = a2 / (3.14159 * pow(NH * NH * (a2 - 1.0) + 1.0, 2.0));
  float F = mix(0.04, 0.03, clay) + (1.0 - mix(0.04, 0.03, clay)) * pow(1.0 - max(dot(Hv, V), 0.0), 5.0);
  col += uLCol * D * F * 0.25 * sh * max(NL, 0.0) * mix(1.0, 1.6, clay);
  // board reflects a big overhead softbox
  vec3 R = reflect(-V, n);
  float fres = 0.04 + 0.96 * pow(1.0 - NV, 5.0);
  col += uSky * 1.4 * smoothstep(0.55, 0.98, R.z) * fres * (1.0 - clay) * ao;

  gl_FragColor = vec4(col, 1.0);
}`;

export class Board {
  constructor(scene, field, o = {}) {
    this.field = field;
    const { nx, ny, W, Hh } = field;
    this.texH = new THREE.DataTexture(field.H, nx, ny, THREE.RedFormat, THREE.FloatType);
    this.texH.magFilter = this.texH.minFilter = THREE.LinearFilter;
    this.texH.needsUpdate = true;
    this.texC = new THREE.DataTexture(field.C, nx, ny, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.texC.magFilter = THREE.LinearFilter; this.texC.minFilter = THREE.LinearMipmapLinearFilter;
    this.texC.generateMipmaps = true; this.texC.anisotropy = 8;
    this.texC.needsUpdate = true;
    const key = new THREE.Vector3(-0.62, 0.52, 0.0); key.z = Math.tan(THREE.MathUtils.degToRad(o.keyElev ?? 36)) * Math.hypot(key.x, key.y); key.normalize();
    this.uniforms = {
      tH: { value: this.texH }, tC: { value: this.texC },
      uTex: { value: new THREE.Vector2(1 / nx, 1 / ny) }, uSize: { value: new THREE.Vector2(W, Hh) }, uDx: { value: field.dx },
      uL: { value: key }, uLCol: { value: new THREE.Vector3(2.35, 2.25, 2.1) },
      uF: { value: new THREE.Vector3(0.7, -0.5, 0.5).normalize() }, uFCol: { value: new THREE.Vector3(0.18, 0.2, 0.24) },
      uSky: { value: new THREE.Vector3(0.36, 0.38, 0.42) }, uGround: { value: new THREE.Vector3(0.1, 0.09, 0.08) },
      uBoard: { value: new THREE.Vector3(0.8, 0.8, 0.79) },
    };
    const geo = new THREE.PlaneGeometry(W, Hh, o.segX ?? 1400, Math.round((o.segX ?? 1400) * Hh / W));
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    // the board's body, its aluminium frame, and the table it lies on
    const white = new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.35 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, Hh + 0.1, 1.2), white);
    body.position.z = -0.61; body.receiveShadow = true; scene.add(body);
    const alu = new THREE.MeshStandardMaterial({ color: 0xc4c7cc, metalness: 1, roughness: 0.32 });
    const fw = 1.6, fh = 1.9;
    const bar = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, fh), alu); m.position.set(x, y, fh / 2 - 1.2); m.castShadow = m.receiveShadow = true; scene.add(m);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), alu); lip.position.set(x, y, fh - 1.2 + 0.06); scene.add(lip); };
    bar(W + 2 * fw, fw, 0, Hh / 2 + fw / 2); bar(W + 2 * fw, fw, 0, -Hh / 2 - fw / 2);
    bar(fw, Hh, W / 2 + fw / 2, 0); bar(fw, Hh, -W / 2 - fw / 2, 0);
    const table = new THREE.Mesh(new THREE.PlaneGeometry(600, 400), new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.55 }));
    table.position.z = -1.21; table.receiveShadow = true; scene.add(table);

    this.sun = new THREE.DirectionalLight(0xfff4e6, 2.6);
    this.sun.position.copy(key).multiplyScalar(150);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -60, right: 60, top: 50, bottom: -50, near: 10, far: 400 });
    this.sun.shadow.radius = 6; this.sun.shadow.bias = -0.0005;
    scene.add(this.sun);
    scene.add(new THREE.HemisphereLight(0xdde4ee, 0x2a2320, 0.7));
  }

  setEnv(renderer, scene) {
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.6;
  }

  update() {
    if (!this.field.dirty) return;
    this.texH.needsUpdate = true; this.texC.needsUpdate = true;
    this.field.dirty = false;
  }
}

function woodTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#5b3d27'; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y++) {
    const v = Math.sin(y * 0.07 + Math.sin(y * 0.011) * 6) * 0.5 + 0.5;
    const w = Math.sin(y * 0.53 + Math.sin(y * 0.031) * 3) * 0.5 + 0.5;
    g.fillStyle = `rgba(${30 + v * 40},${18 + v * 24},${10 + v * 12},${0.25 + 0.25 * w})`;
    g.fillRect(0, y, 1024, 1);
  }
  for (let k = 0; k < 2500; k++) { g.fillStyle = `rgba(20,12,6,${Math.random() * 0.12})`; g.fillRect(Math.random() * 1024, Math.random() * 1024, 30 + Math.random() * 140, 1); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); t.anisotropy = 8;
  return t;
}
