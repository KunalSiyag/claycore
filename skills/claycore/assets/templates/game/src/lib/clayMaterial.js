// clayMaterial.js
// The plasticine surface: thumbprints, tool marks, smears, lint, waxy specular,
// thin-edge glow, two-tone blends, and "boil" that re-seeds on every pose.
//
// Design notes (see concept/RESEARCH.md):
//  - Boil is tied to the POSE clock (12 per second), never the render clock. A global
//    uniform `uBoil` is set by the animation clock; every clay material re-seeds its
//    fingerprint field from that value. Characters that are being handled boil hard;
//    set pieces that nobody touched boil only faintly (uBoilAmount per material).
//  - The relief is a normal perturbation built from a thumbprint cell field plus a
//    low-frequency lump field. Amplitudes are kept small on purpose: plasticine is
//    smooth with dents, not rough rock.
//  - Real soft shadows come from the lighting rig's shadow map. These shaders do their
//    own key/fill/rim shading but multiply the key term by three's shadow mask.
//  - Everything is procedural: no textures are downloaded.

import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Shared uniforms. One object per uniform, shared by reference across materials.
// ---------------------------------------------------------------------------
export const clayGlobals = {
  uBoil: { value: 0 },            // integer pose index (0,1,2,...) - set by the pose clock
  uBoilClock: { value: 0 },       // seconds on the pose clock, for slow drift inside a pose
  uTime: { value: 0 },            // smooth render time, for smooth things only
  uCrinkle: { value: 0 },         // pose-quantised time, for the cellophane crinkle
  uKeyDir: { value: new THREE.Vector3(-0.45, 0.78, 0.44).normalize() },
  uKeyColor: { value: new THREE.Color(1.0, 0.88, 0.70) },
  uRimDir: { value: new THREE.Vector3(0.55, 0.35, -0.76).normalize() },
  uRimColor: { value: new THREE.Color(1.0, 0.74, 0.46) },
  uFillDir: { value: new THREE.Vector3(0.3, 0.2, 0.9).normalize() },
  uFillColor: { value: new THREE.Color(0.50, 0.60, 0.70) },
  uAmbient: { value: new THREE.Color(0.20, 0.19, 0.17) },
  // Backdrop ground light: a warm horizon glow that falls off upward. `y` is
  // the world height where the glow is strongest, `falloff` is how fast it
  // dies above that, and `color` carries the strength. Set color to black to
  // turn it off. Read by the clay and painted-board shaders.
  uGroundGlow: { value: new THREE.Vector3(-1.5, 0.22, 0.0) },
  uGroundColor: { value: new THREE.Color(1.0, 0.79, 0.54).multiplyScalar(0.35) },
  // Practical lamps: up to four warm local lights (a lantern, a window, a beam)
  // that the shaders add on top of the key/fill/rim. This is what gives a set
  // its contrast: a warm pool of light against cool ambient, instead of even
  // daylight everywhere. The lighthouse proof scene had to add this itself
  // through onBeforeCompile; it is in the library now.
  //   uLampPos[i]   world position
  //   uLampDir[i]   world direction the lamp points (normalised)
  //   uLampColor[i] colour * strength; black switches the lamp off
  //   uLampCone[i]  x = cos of the outer cone half-angle, y = cos of the inner
  //                 edge. Set x to -1 for an omni lamp with no cone.
  //   uLampFall[i]  x = distance falloff (1 / (1 + k d^2)), y = omni glow radius
  uLampPos: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, -999, 0)) },
  uLampDir: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(1, 0, 0)) },
  uLampColor: { value: [0, 1, 2, 3].map(() => new THREE.Color(0, 0, 0)) },
  uLampCone: { value: [0, 1, 2, 3].map(() => new THREE.Vector2(-1, -1)) },
  uLampFall: { value: [0, 1, 2, 3].map(() => new THREE.Vector2(0.010, 0.30)) },
};

// The three.js light uniforms, shared by reference: the renderer only ever
// overwrites `.value` on these, so one set serves every material.
const LIGHT_UNIFORMS = { ...THREE.UniformsLib.lights };

// ---------------------------------------------------------------------------
// GLSL: hash and noise
// ---------------------------------------------------------------------------
export const NOISE_GLSL = /* glsl */ `
float ccHash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float ccHash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2  ccHash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float ccHash31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3  ccHash33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }

float ccNoise3(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = ccHash31(i + vec3(0,0,0)), n100 = ccHash31(i + vec3(1,0,0));
  float n010 = ccHash31(i + vec3(0,1,0)), n110 = ccHash31(i + vec3(1,1,0));
  float n001 = ccHash31(i + vec3(0,0,1)), n101 = ccHash31(i + vec3(1,0,1));
  float n011 = ccHash31(i + vec3(0,1,1)), n111 = ccHash31(i + vec3(1,1,1));
  return mix(mix(mix(n000,n100,f.x), mix(n010,n110,f.x), f.y),
             mix(mix(n001,n101,f.x), mix(n011,n111,f.x), f.y), f.z);
}
float ccFbm3(vec3 p){
  float a = 0.5, s = 0.0;
  for(int i=0;i<4;i++){ s += a * ccNoise3(p); p = p * 2.03 + vec3(17.1, 9.2, 3.7); a *= 0.5; }
  return s;
}
`;

// The backdrop ground light: a warm band at the horizon that falls off upward
// and fades out below it. uGroundGlow = (worldY of the horizon, falloff, 0).
// Kept out of NOISE_GLSL because that block is also included by vertex shaders,
// which do not declare uGroundGlow.
export const GROUND_GLOW_GLSL = /* glsl */ `
float ccGroundGlow(float worldY){
  float d = worldY - uGroundGlow.x;
  return d < 0.0 ? exp(d * uGroundGlow.y * 3.0) : exp(-d * uGroundGlow.y);
}
`;

// Practical lamps: a warm local light added on top of the key/fill/rim.
// This is the term that makes a set read as a miniature lit by a real lamp
// rather than a game level under even daylight: a warm pool against cool
// ambient. Declared here because both the clay shader and every craft shader
// include it, so one lamp lights clay, felt, cardboard, cotton and board alike.
export const LAMP_GLSL = /* glsl */ `
uniform vec3 uLampPos[4];
uniform vec3 uLampDir[4];
uniform vec3 uLampColor[4];
uniform vec2 uLampCone[4];
uniform vec2 uLampFall[4];
vec3 ccLampOne(vec3 albedo, vec3 wn, vec3 wp, vec3 pos, vec3 dir, vec3 color, vec2 cone, vec2 fall){
  vec3 L = pos - wp;
  float d = length(L);
  L /= max(d, 0.001);
  // a spot cone with a soft edge; cone.x < 0 means an omni lamp
  float coneMask = cone.x < 0.0 ? 1.0 : smoothstep(cone.x, cone.y, dot(-L, dir));
  // wrapped diffuse: clay is soft, so the terminator is not a hard line
  float nl = clamp(dot(wn, L) * 0.65 + 0.35, 0.0, 1.0);
  float att = 1.0 / (1.0 + fall.x * d * d);
  // a weak omni glow so the lamp reads as a source even outside its cone
  float glow = 0.55 / (1.0 + fall.y * d * d);
  return albedo * color * nl * (coneMask * att * 2.2 + glow * 0.6);
}
vec3 ccLamp(vec3 albedo, vec3 wn, vec3 wp){
  return ccLampOne(albedo, wn, wp, uLampPos[0], uLampDir[0], uLampColor[0], uLampCone[0], uLampFall[0])
       + ccLampOne(albedo, wn, wp, uLampPos[1], uLampDir[1], uLampColor[1], uLampCone[1], uLampFall[1])
       + ccLampOne(albedo, wn, wp, uLampPos[2], uLampDir[2], uLampColor[2], uLampCone[2], uLampFall[2])
       + ccLampOne(albedo, wn, wp, uLampPos[3], uLampDir[3], uLampColor[3], uLampCone[3], uLampFall[3]);
}
`;

// ---------------------------------------------------------------------------
// GLSL: the clay relief field.
// Input:  pos   - object-space position scaled by uTexScale
//         boil  - pose index (integer), scaled by how much the object is handled
// Output: height (small units), plus aux = how deep a dent is here (0..1).
// ---------------------------------------------------------------------------
export const CLAY_FIELD_GLSL = /* glsl */ `
// A thumbprint: an oval dent with a soft rim and a fine ridge pattern inside.
float ccThumbprint(vec2 uv, vec2 cell, float boil, out float ridge){
  vec2 g = floor(uv), f = fract(uv);
  float best = 0.0; ridge = 0.0;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 o = vec2(float(i), float(j));
    vec2 id = g + o;
    vec2 h = ccHash22(id + cell * 17.0 + boil * 3.17);
    float present = step(0.46, ccHash21(id * 1.7 + cell + boil * 1.31));
    vec2 c = o + 0.15 + 0.7 * h;
    vec2 d = f - c;
    float ang = 6.2831 * ccHash21(id + 3.3 + boil);
    float ca = cos(ang), sa = sin(ang);
    vec2 r = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
    r /= vec2(0.60, 0.42);                       // oval
    float q = dot(r, r);
    float dent = exp(-q * 2.4) * present;
    if(dent > best){
      best = dent;
      ridge = sin((r.x * 8.0 + r.y * 2.5) + 4.0 * ccHash21(id + boil)) * dent;
    }
  }
  return best;
}

// A tool mark: a short groove pressed with a modelling tool.
// The groove is broad with soft shoulders, not a hairline: at gameplay framing
// a 0.05-wide groove was about 3 px and read as a scratch in a plastic shell.
float ccToolMark(vec2 uv, vec2 cell, float boil){
  vec2 g = floor(uv), f = fract(uv);
  float best = 0.0;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 o = vec2(float(i), float(j));
    vec2 id = g + o;
    vec2 h = ccHash22(id * 2.3 + cell * 5.0 + boil * 2.11);
    float present = step(0.78, ccHash21(id * 3.1 + cell * 2.0 + boil));
    vec2 c = o + h;
    vec2 d = f - c;
    float ang = 6.2831 * ccHash21(id + 9.1 + boil * 0.7);
    vec2 dir = vec2(cos(ang), sin(ang));
    float along = dot(d, dir);
    float across = dot(d, vec2(-dir.y, dir.x));
    float len = 0.20 + 0.25 * ccHash21(id + 5.5);
    float m = smoothstep(len, len * 0.5, abs(along)) * smoothstep(0.17, 0.0, abs(across));
    best = max(best, m * present);
  }
  return best;
}

// Triplanar projection helper. Returns the dominant-axis 2D uv from a 3D point.
// The seam output is 1 where the projection is about to switch axis, so the
// caller can fade the relief out there.
//
// A hard axis switch is what causes faceting: the height field is sampled by
// finite differences, and a step that straddles the switch sees two unrelated
// uvs, so the gradient explodes and pins the normal to a flat facet. Blending
// the three projections removes the discontinuity.
vec2 ccTriUV(vec3 p, vec3 n, out float seam){
  vec3 w = pow(abs(n), vec3(6.0));
  w /= (w.x + w.y + w.z);
  seam = 1.0 - smoothstep(0.55, 0.95, max(w.x, max(w.y, w.z)));
  vec2 ux = p.zy, uy = p.xz, uz = p.xy;
  // blend in the dominant projection's frame: scale each by its weight and
  // let the caller see a continuous field
  return ux * w.x + uy * w.y + uz * w.z;
}
vec2 ccTriUV(vec3 p, vec3 n){ float s; return ccTriUV(p, n, s); }

// Full clay height field. Keep amplitudes small: this is a normal map, not a
// displacement map. Slopes stay under ~0.3 so the clay reads as smooth and waxy.
float ccClayHeight(vec3 pos, vec3 nrm, float seed, float boil, float drift, out float aux){
  vec3 p = pos + seed * 13.37;
  float seam;
  vec2 uv = ccTriUV(p, nrm, seam);

  float lump = ccFbm3(p * 1.35) * 2.0 - 1.0;         // was never smooth
  float ridge;
  float prints = ccThumbprint(uv * 2.6, vec2(seed), boil, ridge);
  float tools = ccToolMark(uv * 1.9, vec2(seed + 4.0), boil);
  float grain = ccNoise3(p * 26.0) * 2.0 - 1.0;      // micro surface

  // fade the pressed marks out where the projection blends, so the relief
  // stays continuous across the whole surface
  float fade = 1.0 - seam * 0.85;
  prints *= fade;
  tools *= fade;

  aux = clamp(prints * 1.1 + tools, 0.0, 1.0);
  float h = lump * 0.10
          - prints * 0.16 + ridge * 0.008
          - tools * 0.10
          + grain * 0.0012;
  h += drift * 0.004 * (ccNoise3(p * 6.0 + drift) - 0.5);
  return h;
}
`;

// ---------------------------------------------------------------------------
// Clay shader
// ---------------------------------------------------------------------------
const VERT = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
uniform float uBoil;
uniform float uBoilClock;
uniform float uSeed;
uniform float uTexScale;
uniform float uLump;        // silhouette lump amplitude (object units)
varying vec3 vObjPos;
varying vec3 vObjNrm;
varying vec3 vWorldPos;
varying vec3 vWorldNrm;
varying vec3 vViewDir;
varying mat3 vObjToWorld;
#ifdef CC_TINT
attribute vec3 aTint;
varying vec3 vTint;
#endif
${NOISE_GLSL}
void main(){
  vec3 p = position;
#ifdef CC_TINT
  vTint = aTint;
#endif
  vec3 n = normalize(normal);
  vObjToWorld = mat3(modelMatrix);
  // Lumpy silhouette: displace along the normal by a low-frequency field.
  // The field is anchored to the object so it does not swim when the object moves.
  float l = ccFbm3(p * uTexScale * 1.2 + uSeed * 7.0) - 0.5;
  p += n * l * uLump;
  vObjPos = position * uTexScale;
  vObjNrm = n;
  vec4 worldPosition = modelMatrix * vec4(p, 1.0);
  vWorldPos = worldPosition.xyz;
  vWorldNrm = normalize(mat3(modelMatrix) * n);
  vViewDir = normalize(cameraPosition - worldPosition.xyz);
  vec3 transformedNormal = normalize(normalMatrix * n);
  #include <shadowmap_vertex>
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform float uBoil;
uniform float uBoilClock;
uniform float uSeed;
uniform float uTexScale;
uniform float uBoilAmount;   // 0 = set piece nobody touched, 1 = handled every pose
uniform float uRelief;       // bump strength
uniform vec3  uColorA;       // main clay colour
uniform vec3  uColorB;       // second colour pressed into it (two-tone blend)
uniform float uBlend;        // 0..1 how much of colour B is marbled in
uniform float uBlendScale;
uniform float uWaxy;         // specular softness / strength
uniform float uGlow;         // thin-edge subsurface glow
uniform float uEmissive;    // lit surface (lamp room, lantern globe). 0 = off.
uniform float uWet;         // rain-wet surface: darker, with a tighter and stronger sheen
uniform float uDust;         // dust and lint amount
uniform vec3  uKeyDir;
uniform vec3  uKeyColor;
uniform vec3  uRimDir;
uniform vec3  uRimColor;
uniform vec3  uFillDir;
uniform vec3  uFillColor;
uniform vec3  uAmbient;
uniform vec3  uGroundGlow;
uniform vec3  uGroundColor;
uniform float uFlash;
uniform float uOpacity;
uniform float uShadow;
varying vec3 vObjPos;
varying vec3 vObjNrm;
varying vec3 vWorldPos;
varying vec3 vWorldNrm;
varying vec3 vViewDir;
varying mat3 vObjToWorld;
#ifdef CC_TINT
varying vec3 vTint;
#endif
${NOISE_GLSL}
${GROUND_GLOW_GLSL}
${LAMP_GLSL}
${CLAY_FIELD_GLSL}

void main(){
  vec3 n = normalize(vObjNrm);
  float boil = floor(uBoil + 0.5) * uBoilAmount;
  float drift = uBoilClock * uBoilAmount;
  float aux;
  // A wider step than 0.012: the pressed marks are broad dents, and a step
  // narrower than the noise's own features turns the normal into facets.
  float eps = 0.03;
  float h0 = ccClayHeight(vObjPos, n, uSeed, boil, drift, aux);
  vec3 t1 = normalize(abs(n.y) < 0.99 ? cross(n, vec3(0.0,1.0,0.0)) : cross(n, vec3(1.0,0.0,0.0)));
  vec3 t2 = cross(n, t1);
  float a1;
  float hx = ccClayHeight(vObjPos + t1 * eps, n, uSeed, boil, drift, a1);
  float hy = ccClayHeight(vObjPos + t2 * eps, n, uSeed, boil, drift, a1);
  // Clamp the slope. No single sample may pin the normal to a flat facet.
  float d1 = clamp((hx - h0) / eps, -1.5, 1.5), d2 = clamp((hy - h0) / eps, -1.5, 1.5);
  vec3 objN = normalize(n - (t1 * d1 + t2 * d2) * uRelief);
  vec3 wn = normalize(vObjToWorld * objN);
  vec3 v = normalize(vViewDir);

  // ---- albedo: two-tone marbled blend + faint dent darkening + dust ----
  float marble = ccFbm3(vObjPos * uBlendScale + uSeed * 3.1 + vec3(0.0, boil * 0.05, 0.0));
  float m = smoothstep(0.42, 0.62, marble) * uBlend;
  vec3 albedo = mix(uColorA, uColorB, m);
  // smears: slightly lighter streaks where a finger dragged
  float smear = smoothstep(0.55, 0.9, ccFbm3(vObjPos * vec3(1.5, 9.0, 1.5) + uSeed));
  albedo = mix(albedo, albedo * 1.10 + 0.015, smear * 0.35);
  // dents collect a little dirt and read a touch darker
  albedo *= 1.0 - aux * 0.06;
  // wet clay is darker
  albedo *= 1.0 - 0.16 * uWet;
#ifdef CC_TINT
  // per-vertex tint, for one mesh that carries several ground colours
  albedo *= vTint;
#endif
  // dust and lint: a few pale fibres and specks, not a field of salt. A 55-unit
  // cell gave about 277 single-pixel dots on the hero's body, which read as
  // noise; a coarser cell and a much higher threshold leave a handful.
  float fleck = step(0.9995, ccHash31(floor(vObjPos * 22.0) + uSeed));
  float lint  = step(0.9990, ccNoise3(vObjPos * 9.0 + uSeed));
  albedo = mix(albedo, vec3(0.92, 0.9, 0.84), (fleck * 0.45 + lint * 0.5) * uDust);

  // ---- lighting: one warm key (shadowed), soft fill, rim, waxy specular ----
  float shadow = mix(1.0, getShadowMask(), uShadow);
  float ndl = dot(wn, uKeyDir);
  float key = smoothstep(-0.22, 0.85, ndl) * shadow;
  float fill = 0.5 + 0.5 * dot(wn, uFillDir);
  float rim = pow(clamp(1.0 - dot(wn, v), 0.0, 1.0), 2.6) * (0.35 + 0.65 * clamp(dot(wn, uRimDir), 0.0, 1.0));
  vec3 col = albedo * (uKeyColor * key * 1.25 + uFillColor * fill * 0.62 + uAmbient);
  col += albedo * uRimColor * rim * 0.55;
  // ground light: warm glow from the horizon up, strongest just above uGroundGlow.y
  col += albedo * uGroundColor * ccGroundGlow(vWorldPos.y) * (0.6 + 0.4 * clamp(-wn.z, 0.0, 1.0));
  // practical lamps: the warm local pools that give the set its contrast
  col += ccLamp(albedo, wn, vWorldPos);

  // waxy specular: a broad soft lobe plus a tighter one that the pressed marks break up.
  // These are the lighthouse proof's own numbers (pow 16 / pow 80). A later build cut them
  // to pow 6 / pow 26 for a platformer hero that had to stay matte at close range; at
  // miniature-set distance that left the set with no wet highlights at all, which is the
  // difference between the proof's wet rock and a flat game render.
  vec3 hv = normalize(uKeyDir + v);
  float ndh = clamp(dot(wn, hv), 0.0, 1.0);
  float specBroad = pow(ndh, 16.0) * 0.20;
  float specTight = pow(ndh, 80.0) * 0.28 * (1.0 - aux * 0.6);
  // wet: a second, tighter lobe on top, as a rain-wet surface has
  float specWet = pow(ndh, 140.0) * 0.55 * (1.0 - aux * 0.5);
  col += uKeyColor * (specBroad + specTight + specWet * uWet) * uWaxy * shadow;

  // subsurface-ish glow at thin edges and in the shadow side
  float thin = pow(clamp(1.0 - abs(dot(wn, v)), 0.0, 1.0), 1.6);
  col += albedo * uRimColor * thin * 0.28 * uGlow;
  col += albedo * vec3(0.9, 0.45, 0.25) * 0.06 * uGlow * (1.0 - key);

  // a little occlusion inside the dents
  col *= mix(1.0, clamp(1.0 - aux * 0.12, 0.0, 1.0), 0.8);

  // emissive: a lit clay surface, for a lamp room or a lantern globe. Added
  // after the occlusion so it is not dented, and before the tonemap so it still
  // rolls off like everything else.
  col += albedo * uEmissive;

  // hit flash: mix toward a pale warm white, keeping the shading underneath
  col = mix(col, col * 1.35 + vec3(0.30, 0.27, 0.22), uFlash * 0.55);

  gl_FragColor = vec4(col, uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------
let _seedCounter = 0;

/**
 * Make a clay material.
 * @param {object} o
 * @param {number|THREE.Color} o.color   main clay colour
 * @param {number|THREE.Color} [o.colorB] second colour marbled in
 * @param {number} [o.blend]   0..1 amount of colour B
 * @param {number} [o.texScale] relief frequency; larger = finer prints. Default 1.
 * @param {number} [o.relief]  bump strength, default 0.55
 * @param {number} [o.lump]    silhouette lump amplitude in object units, default 0.04
 * @param {number} [o.boil]    0 set piece .. 1 handled every pose, default 0.5
 * @param {number} [o.waxy]    specular strength, default 1
 * @param {number} [o.glow]    thin-edge glow, default 1
 * @param {number} [o.dust]    dust and lint, default 1
 * @param {number} [o.shadow]  how much the shadow map affects this material, default 1
 * @param {number} [o.seed]    explicit seed
 */
export function makeClay(o = {}) {
  const cA = new THREE.Color(o.color ?? 0x3f8f8a);
  const cB = new THREE.Color(o.colorB ?? o.color ?? 0x3f8f8a);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...LIGHT_UNIFORMS,
      uBoil: clayGlobals.uBoil,
      uBoilClock: clayGlobals.uBoilClock,
      uKeyDir: clayGlobals.uKeyDir,
      uKeyColor: clayGlobals.uKeyColor,
      uRimDir: clayGlobals.uRimDir,
      uRimColor: clayGlobals.uRimColor,
      uFillDir: clayGlobals.uFillDir,
      uFillColor: clayGlobals.uFillColor,
      uAmbient: clayGlobals.uAmbient,
      uGroundGlow: clayGlobals.uGroundGlow,
      uGroundColor: clayGlobals.uGroundColor,
      uLampPos: clayGlobals.uLampPos,
      uLampDir: clayGlobals.uLampDir,
      uLampColor: clayGlobals.uLampColor,
      uLampCone: clayGlobals.uLampCone,
      uLampFall: clayGlobals.uLampFall,
      // Per material, not global: a hit flash has to reach the hero's clay and
      // nothing else. A shared uniform flashed the whole set.
      // The uniform object IS the caller's {value} object, so one write to
      // `flash.value` reaches every material that was given it. Copying the
      // number out (`{ value: o.flash?.value ?? 0 }`) snapshots it at creation
      // and later writes go nowhere.
      uFlash: o.flash ?? { value: 0 },
      uSeed: { value: o.seed ?? (++_seedCounter * 1.618) },
      uTexScale: { value: o.texScale ?? 1.0 },
      uLump: { value: o.lump ?? 0.04 },
      uBoilAmount: { value: o.boil ?? 0.5 },
      uRelief: { value: o.relief ?? 0.55 },
      uColorA: { value: cA },
      uColorB: { value: cB },
      uBlend: { value: o.blend ?? (o.colorB !== undefined ? 0.5 : 0.0) },
      uBlendScale: { value: o.blendScale ?? 1.6 },
      uWaxy: { value: o.waxy ?? 1.0 },
      uGlow: { value: o.glow ?? 1.0 },
      uEmissive: { value: o.emissive ?? 0.0 },
      uWet: { value: o.wet ?? 0.0 },
      uDust: { value: o.dust ?? 1.0 },
      uShadow: { value: o.shadow ?? 1.0 },
      uOpacity: { value: o.opacity ?? 1.0 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    lights: true,
    transparent: (o.opacity ?? 1.0) < 1.0,
  });
  mat.userData.clay = true;
  // Three.js caches compiled programs by material parameters. If you patch a
  // material with onBeforeCompile (a practical lamp, a custom light), set
  // customProgramCacheKey to something unique or your variant silently shares
  // the program of whichever material was compiled first. This default keeps
  // unpatched clay materials sharing one program; a patched material overrides
  // it.
  if (o.tint) mat.defines = { ...(mat.defines ?? {}), CC_TINT: 1 };
  mat.customProgramCacheKey = () => 'claycore-clay' + (o.tint ? '-tint' : '');
  return mat;
}

/** Update the global clay uniforms. Call once per rendered frame. */
export function updateClay(poseIndex, poseClockSeconds, renderTime) {
  clayGlobals.uBoil.value = poseIndex;
  clayGlobals.uBoilClock.value = poseClockSeconds;
  clayGlobals.uTime.value = renderTime;
  // The cellophane crinkle moves on the POSE clock, like everything else an
  // animator touches between frames. It used to ride the smooth render clock,
  // which contradicts "animated on twos" and made looping shots impossible to
  // close. materials.md has been corrected to match.
  clayGlobals.uCrinkle.value = poseIndex / 12;
}

// ---------------------------------------------------------------------------
// Non-clay craft materials: felt, cardboard, cotton wool, cellophane, wire,
// painted board. Each is a small shader of its own so the set reads as mixed
// materials rather than one uniform plastic.
// ---------------------------------------------------------------------------
const CRAFT_VERT = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
varying vec3 vObjPos;
varying vec3 vObjNrm;
varying vec3 vWorldNrm;
varying vec3 vViewDir;
varying vec3 vWorldPos;
void main(){
  vObjPos = position;
  vObjNrm = normalize(normal);
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPosition.xyz;
  vWorldNrm = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - worldPosition.xyz);
  vec3 transformedNormal = normalize(normalMatrix * normal);
  #include <shadowmap_vertex>
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

const CRAFT_COMMON = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform vec3 uKeyDir; uniform vec3 uKeyColor; uniform vec3 uRimDir; uniform vec3 uRimColor; uniform vec3 uFillDir; uniform vec3 uFillColor; uniform vec3 uAmbient;
uniform vec3 uGroundGlow; uniform vec3 uGroundColor; uniform float uFlash;
uniform vec3 uColor; uniform vec3 uColor2; uniform float uTexScale; uniform float uSeed; uniform float uShadow;
varying vec3 vObjPos; varying vec3 vObjNrm; varying vec3 vWorldNrm; varying vec3 vViewDir; varying vec3 vWorldPos;
${NOISE_GLSL}
${GROUND_GLOW_GLSL}
${LAMP_GLSL}
uniform float uSelfLit;   // 1 = a painted backdrop: show the paint, not the set's light
vec3 ccLit(vec3 albedo, vec3 wn, vec3 v, float spec, float shin, float wrap){
  float shadow = mix(1.0, getShadowMask(), uShadow);
  float key = smoothstep(-wrap, 0.9, dot(wn, uKeyDir)) * shadow;
  float fill = 0.5 + 0.5 * dot(wn, uFillDir);
  float rim = pow(clamp(1.0 - dot(wn, v), 0.0, 1.0), 2.4) * (0.3 + 0.7 * clamp(dot(wn, uRimDir), 0.0, 1.0));
  vec3 col = albedo * (uKeyColor * key * 1.22 + uFillColor * fill * 0.62 + uAmbient);
  col += albedo * uRimColor * rim * 0.5;
  // ground light: warm glow from the horizon up, strongest just above uGroundGlow.y
  col += albedo * uGroundColor * ccGroundGlow(vWorldPos.y) * (0.6 + 0.4 * clamp(-wn.z, 0.0, 1.0));
  // practical lamps: the warm local pools that give the set its contrast
  col += ccLamp(albedo, wn, vWorldPos);
  vec3 hv = normalize(uKeyDir + v);
  col += uKeyColor * pow(clamp(dot(wn, hv), 0.0, 1.0), shin) * spec * shadow;
  col = mix(col, col * 1.35 + vec3(0.30, 0.27, 0.22), uFlash * 0.55);
  // A painted backdrop is a flat board with paint on it: it shows its own
  // colour, not the set's key and ambient. Without this, a night mood's
  // near-black ambient also blacks out the backdrop, and the sky is a void
  // instead of a painted night.
  col = mix(col, albedo, uSelfLit);
  return col;
}
`;

function craftMaterial(kind, name, o) {
  const frag = /* glsl */ `
${CRAFT_COMMON}
uniform float uBoil; uniform float uBoilClock; uniform float uOpacity; uniform float uTime; uniform float uCrinkle;
void main(){
  vec3 n = normalize(vObjNrm);
  vec3 wn = normalize(vWorldNrm);
  vec3 v = normalize(vViewDir);
  vec3 p = vObjPos * uTexScale + uSeed * 5.3;
  vec3 col;
  ${kind}
  gl_FragColor = vec4(col, uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...LIGHT_UNIFORMS,
      uKeyDir: clayGlobals.uKeyDir, uKeyColor: clayGlobals.uKeyColor,
      uRimDir: clayGlobals.uRimDir, uRimColor: clayGlobals.uRimColor,
      uFillDir: clayGlobals.uFillDir, uFillColor: clayGlobals.uFillColor, uAmbient: clayGlobals.uAmbient,
      uGroundGlow: clayGlobals.uGroundGlow, uGroundColor: clayGlobals.uGroundColor,
      uLampPos: clayGlobals.uLampPos, uLampDir: clayGlobals.uLampDir,
      uLampColor: clayGlobals.uLampColor, uLampCone: clayGlobals.uLampCone,
      uLampFall: clayGlobals.uLampFall,
      uFlash: o.flash ?? { value: 0 },
      uBoil: clayGlobals.uBoil, uBoilClock: clayGlobals.uBoilClock,
      uTime: clayGlobals.uTime, uCrinkle: clayGlobals.uCrinkle,
      uColor: { value: new THREE.Color(o.color ?? 0xffffff) },
      uColor2: { value: new THREE.Color(o.color2 ?? o.color ?? 0xffffff) },
      uTexScale: { value: o.texScale ?? 1.0 },
      uSeed: { value: o.seed ?? (++_seedCounter * 0.731) },
      uShadow: { value: o.shadow ?? 1.0 },
      uOpacity: { value: o.opacity ?? 1.0 },
      uSelfLit: { value: o.selfLit ?? 0.0 },
    },
    vertexShader: CRAFT_VERT,
    fragmentShader: frag,
    lights: true,
    transparent: (o.opacity ?? 1.0) < 1.0,
    side: o.side ?? THREE.FrontSide,
  });
  // Each craft material has its own fragment body, so each needs its own cache
  // key: without it Three.js can hand two different craft shaders the program
  // compiled for the first one, and the second material renders as the first.
  // A material patched with onBeforeCompile must override this.
  m.customProgramCacheKey = () => 'claycore-craft-' + name;
  return m;
}

// Felt: matte, fibrous, fuzzy edge. No specular at all.
export const FELT_GLSL = /* glsl */ `
  float fib = ccNoise3(p * vec3(42.0, 42.0, 42.0));
  float fib2 = ccNoise3(p * vec3(95.0, 14.0, 95.0));
  vec3 albedo = mix(uColor, uColor2, smoothstep(0.35, 0.75, ccFbm3(p * 2.2)));
  albedo *= 0.90 + 0.16 * fib + 0.07 * fib2;
  float fuzz = pow(clamp(1.0 - abs(dot(wn, v)), 0.0, 1.0), 1.4);
  col = ccLit(albedo, wn, v, 0.0, 4.0, 0.55);
  col += albedo * 0.30 * fuzz;                    // fuzzy light-scattering rim
`;
// Corrugated cardboard: brown, with flute lines and a slightly lighter cut edge.
export const CARDBOARD_GLSL = /* glsl */ `
  // flutes run along the sheet: vertical lines on a wall, lines along x on a floor
  float flute = sin((p.x + p.y * 0.35) * 46.0);
  float fluteMask = 1.0;
  vec3 albedo = mix(uColor, uColor2, 0.5 + 0.5 * ccFbm3(p * 1.7));
  albedo *= 1.0 - 0.16 * flute * fluteMask;
  albedo *= 0.92 + 0.16 * ccNoise3(p * 30.0);
  float edge = pow(clamp(1.0 - abs(dot(wn, v)), 0.0, 1.0), 3.0);
  albedo = mix(albedo, albedo * 1.35 + 0.05, edge * 0.5);   // pale cut edge
  col = ccLit(albedo, wn, v, 0.03, 8.0, 0.3);
`;
// Cotton wool: soft, bright, clumpy, translucent at the edges.
export const COTTON_GLSL = /* glsl */ `
  float clump = ccFbm3(p * 2.6);
  float fine = ccNoise3(p * 18.0);
  vec3 albedo = uColor * (0.92 + 0.12 * clump + 0.03 * fine);
  float wrap = pow(clamp(1.0 - abs(dot(wn, v)), 0.0, 1.0), 1.2);
  col = ccLit(albedo, wn, v, 0.0, 4.0, 0.85);
  col += albedo * 0.45 * wrap;
  col *= 0.92 + 0.16 * clump;
`;
// Painted backdrop board: flat gouache with brush strokes and a little paper tooth.
export const PAINTED_GLSL = /* glsl */ `
  float stroke = ccFbm3(vec3(p.x * 1.2, p.y * 14.0, p.z * 1.2));
  float tooth = ccNoise3(p * 60.0);
  vec3 albedo = mix(uColor, uColor2, smoothstep(0.3, 0.8, ccFbm3(p * 0.8)));
  albedo *= 0.92 + 0.12 * stroke + 0.04 * tooth;
  col = ccLit(albedo, wn, v, 0.02, 12.0, 0.7);
`;
// Wire: thin, hard, strongly specular.
export const WIRE_GLSL = /* glsl */ `
  vec3 albedo = uColor * (0.7 + 0.3 * ccNoise3(p * 20.0));
  col = ccLit(albedo, wn, v, 0.9, 60.0, 0.2);
`;
// Cellophane: glossy, crinkled, translucent, with sharp moving highlights.
export const CELLOPHANE_GLSL = /* glsl */ `
  float crinkle = ccFbm3(p * 3.0 + vec3(0.0, uCrinkle * 0.25, 0.0));
  vec3 nn = normalize(wn + (vec3(ccNoise3(p * 7.0 + 1.0), ccNoise3(p * 7.0 + 5.0), ccNoise3(p * 7.0 + 9.0)) - 0.5) * 0.55);
  vec3 hv = normalize(uKeyDir + v);
  float spec = pow(clamp(dot(nn, hv), 0.0, 1.0), 140.0) * 1.6 + pow(clamp(dot(nn, hv), 0.0, 1.0), 24.0) * 0.25;
  vec3 albedo = mix(uColor, uColor2, crinkle);
  float fres = pow(clamp(1.0 - dot(nn, v), 0.0, 1.0), 2.0);
  col = albedo * (uKeyColor * (0.35 + 0.5 * smoothstep(-0.2, 0.9, dot(nn, uKeyDir))) + uFillColor * 0.35 + uAmbient);
  col += uKeyColor * spec + vec3(1.0) * fres * 0.35;
  // ground light reaches cellophane too, so a horizon glow shows through a sheet
  col += albedo * uGroundColor * ccGroundGlow(vWorldPos.y) * 1.6;
  // Practical lamps reach cellophane as well: a lantern shade with the lamp inside it
  // lights up, and a beam sweeps across a cellophane sea. (This line was missing, so a
  // shade around a practical stayed dark and had to be faked with over-range colours.)
  col += ccLamp(albedo, nn, vWorldPos);
`;

export function makeFelt(o) { return craftMaterial(FELT_GLSL, 'felt', o); }
export function makeCardboard(o) { return craftMaterial(CARDBOARD_GLSL, 'cardboard', o); }
export function makeCotton(o) { return craftMaterial(COTTON_GLSL, 'cotton', o); }
export function makePainted(o) { return craftMaterial(PAINTED_GLSL, 'painted', o); }
export function makeWire(o) { return craftMaterial(WIRE_GLSL, 'wire', o); }
export function makeCellophane(o) { return craftMaterial(CELLOPHANE_GLSL, 'cellophane', o); }
