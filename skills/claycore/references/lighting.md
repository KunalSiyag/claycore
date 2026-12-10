# Lighting

Practical tabletop lighting. One source, one shadow.

## The default rig: the lighthouse proof

This is the rig the skill starts from. It is not a daylight rig. `applyMood(world,
'stormDusk')` sets all of it in one call, including the lens and the background; the numbers
below are what it writes, for when you need to change one of them.

| Part | Value |
| --- | --- |
| Ambient (linear rgb) | `[0.050, 0.065, 0.095]` |
| Key / fill / rim scale | `1.5` / `0.5` / `1.5` |
| Ground glow | off (`ground: 0`) |
| Key colour (three.js) | `0xa9c3ea` |
| Fill colour (three.js) | `0x5f7ea8` |
| Rim colour (three.js) | `0xcfe0ff` |
| Shader key | `RGB(0.62, 0.76, 1.00) * 1.15` |
| Shader fill | `RGB(0.32, 0.41, 0.58)` |
| Shader rim | `RGB(0.62, 0.76, 1.00) * 0.85` |
| Background | `0x05080c` |
| Lens | aperture `1.15`, max radius `24`, exposure `1.25`, grain `0.05`, vignette `0.6` |
| Practical lamp | `RGB(1.0, 0.80, 0.46)`, cone smoothstep `(0.90, 0.985)`, falloff `(0.010, 0.30)` |
| Backdrop | `makePainted({ color: 0x24384c, color2: 0x1a2a3b, texScale: 0.11, selfLit: 1 })` |
| Shadow map | `PCFShadowMap`, key radius `5.5`, frustum fitted to the set |

`MOODS` in `assets/lib/moods.js` has the same rig after the storm passes
(`dawnAfterStorm`) and a darker variant for a set lit by a carried lantern
(`nightLantern`). `blendMood(world, name, t)` turns one into another; a mood change is a
dimmer being turned, never a cut.

The reason this works and a daylight rig does not: the ambient is dark and cool, so the
unlit side of everything falls toward a blue near-black, and the warm practical lamps become
the brightest things in the frame. The clay surface shows because the key is weak and
grazing, not because the albedo is dark.

## The rig

| Light | Direction | Colour | Shadow | Purpose |
| --- | --- | --- | --- | --- |
| Key | Upper left, in front, high | Per mood; cool blue-grey by default | Yes, the only caster | The light of the scene |
| Fill | Camera right, low | Cool (about 0.50, 0.60, 0.70) | No | Opens the shadows, sets the contrast ratio |
| Rim | Behind and above | Per mood | No | Separates the subject from the background |
| Ground light | Below the stage, pointing up at the backdrop | Warm | No | A bright line at the horizon that falls off upward |
| Spill | Hemisphere | Warm sky, dark table | No | A little bounce so nothing is black |
| Practical lamps | Up to four, placed in the scene | Warm | No | The visible sources: a lantern, a window, a beam |

`assets/lib/lightingRig.js` builds all five and keeps the shader's light directions in sync
through the shared uniforms in `clayMaterial.js`.

## Which lights actually reach a surface

This is the single most misunderstood thing in the library, so read it before tuning.

**The clay and craft shaders do not read three.js lights.** They shade from the shared
uniforms in `clayGlobals`: `uKeyDir`, `uKeyColor`, `uFillDir`, `uFillColor`, `uRimDir`,
`uRimColor`, `uAmbient`, `uGroundGlow`, `uGroundColor`. The three.js light objects exist for
two reasons only: the key's shadow map (sampled through `getShadowMask`), and any *standard*
three.js material you add to the scene yourself.

| To change this on clay or craft | Do this | Not this |
| --- | --- | --- |
| Key brightness or colour | `rig.setMood({ key, keyColor })` | `rig.key.intensity = ...` alone |
| Key direction | `rig.setMood({ keyDir })` or `rig.follow(target)` | moving `rig.key.position` without `syncShader()` |
| Fill brightness, colour or direction | `rig.setMood({ fill, fillColor, fillDir })` | `rig.fill.intensity`, which clay never reads |
| Rim brightness, colour or direction | `rig.setMood({ rim, rimColor, rimDir })` | `rig.rim.intensity` |
| Horizon glow | `rig.setMood({ ground, groundY, groundFalloff })` | `rig.ground.intensity` |

`setMood()` scales the shader colours as well as the three.js intensities, so one call does
both. The fill direction used to be hard-coded in the shader at `(0.3, 0.2, 0.9)`, which
meant the rig's fill light could not actually be moved; it is the `uFillDir` uniform now.

The `spill` hemisphere light is the one exception: no library shader reads it, so it only
affects standard three.js materials. On clay, the equivalent is `uAmbient`.

## Soft shadows need the right shadow-map type

`World` sets `renderer.shadowMap.type = THREE.PCFShadowMap`. This matters, and it is easy to
get wrong:

- **`PCFShadowMap`** scales its 17 taps by `light.shadow.radius`. This is the soft practical
  edge the style needs. `rig.key.shadow.radius = 5.5` is set for this.
- **`PCFSoftShadowMap`** never reads `shadow.radius` at all (three 0.170,
  `shadowmap_pars_fragment.glsl.js`, the `SHADOWMAP_TYPE_PCF_SOFT` branch). The radius and
  `blurSamples` become dead settings and **every shadow comes out hard**.
- **`VSMShadowMap`** uses `blurSamples` and `radius`, but leaks light at contact and needs
  both surfaces to cast and receive.

If your shadows look like hard cut-outs, check the renderer's shadow-map type before
touching the radius.

## The look that works: cool ambient, one warm practical

This is the most important section in this file. It is the difference between a frame that
reads as a real miniature set and a frame that reads as a flat game render.

**Even daylight looks like a video game.** A bright ambient with a bright key and nothing
else gives every surface the same value, so shapes flatten, the clay surface disappears, and
the image has no focal point. The reference frames that work are all built the same way:

1. **A dark, cool ambient.** The unlit side of everything falls toward a cool near-black.
2. **One warm practical inside the frame**: a lamp, a lantern, a window, a beam. It is a
   visible object, not just a light. The eye needs a bright warm thing to land on.
3. **A cool key at lower intensity**, so the set is legible away from the practical.
4. **Darker edges and shallow focus**, so the frame has a centre.

### Set the ambient colour, and pass LINEAR rgb

`rig.setAmbientColor([r, g, b])` sets the ambient colour; `rig.setMood({ ambient })` scales
it. Call the colour first: `setMood` multiplies the colour, so setting the colour afterwards
undoes the scale.

```js
rig.setAmbientColor([0.050, 0.065, 0.095]);   // a night set
rig.setMood({ key: 1.5, fill: 0.5, rim: 1.5, ground: 0, ambient: 1 });
```

**Pass a linear rgb triple, not a hex.** `Color.set(0x141a26)` converts from sRGB and lands
roughly ten times darker, which crushes every shadow to black. The values above are the
lighthouse proof's own.

| Mood | Ambient (linear rgb) |
| --- | --- |
| Night storm | `[0.050, 0.065, 0.095]` |
| Cardboard cave | `[0.075, 0.060, 0.050]` |
| Late-afternoon meadow | `[0.135, 0.128, 0.118]` |

### Practical lamps

`clayGlobals` carries four lamp slots (`uLampPos`, `uLampDir`, `uLampColor`, `uLampCone`,
`uLampFall`, each an array of four). `World` exposes them as `world.lampUniforms`. Every clay
and craft surface is lit by them, cellophane included, so a lamp needs no per-material work.
`practical(world, slot, opts)` from `moods.js` is the short way to aim one.

```js
const lamp = world.lampUniforms;
lamp.uLampPos.value[0].set(x, y, z);            // where the bulb is
lamp.uLampDir.value[0].set(0, -1, 0);           // the way it points
lamp.uLampColor.value[0].setRGB(1.0, 0.80, 0.46).multiplyScalar(0.75);
lamp.uLampCone.value[0].set(0.72, 0.96);        // smoothstep(cosOuter, cosInner, dot(-L, dir)); x < 0 = omni
lamp.uLampFall.value[0].set(0.003, 0.06);       // attenuation, and the soft glow's falloff
```

A lamp with a colour of black is off. A beam that sweeps turns its `uLampDir` every pose; a
carried lantern is omni (`cone` of `(-1, -1)`) and follows its holder's hand.

Always put a visible emissive object where the lamp is. A warm pool with no source in frame
reads as a rendering trick; the same pool with a clay lantern hanging in it reads as a set.
Use `makeClay({ emissive: 1 })` for the bulb or globe.

### Painted backdrops must be self-lit at night

A backdrop is a painted board: it shows its paint, not the set's key and ambient. Under a
night mood the near-black ambient also blacks out the backdrop and the sky becomes a void.
Pass `selfLit` so the board keeps its own value:

```js
makePainted({ color: 0x1c3350, color2: 0x0d1b2e, texScale: 0.14, selfLit: 1.0 });
```

Without it, a night set loses its sky, its horizon and its depth all at once.

### A worked example: the lighthouse coast

The numbers that make the opening zone read as a miniature set. This is exactly what
`applyMood(world, 'stormDusk')` writes, so the only reason to type it out is to change one
number:

```js
rig.setMood({ key: 1.5, fill: 0.5, rim: 1.5, ground: 0,
  keyColor: 0xa9c3ea, fillColor: 0x5f7ea8, rimColor: 0xcfe0ff });
rig.setAmbientColor([0.050, 0.065, 0.095]);
world.scene.background = new THREE.Color(0x05080c);
world.lens.aperture = 1.15;
// warm lamp: (1.0, 0.80, 0.46), cone smoothstep(0.90, 0.985), falloff (0.010, 0.30)
// beam: CylinderGeometry(0.10, 2.3, 17, 40, 1, true), additive, turned on twos
// beam tilt -0.17 rad: it drops the far end of a 17-unit beam about 2.9 units, so the far
// end clears the sea when the lamp is under about 6 units above it
```

Keep albedos mid-value at night. A dark material under a dark ambient has nothing left to
show: the clay surface disappears. The rock in the coast zone is `0x8f9aa8`, not near-black,
and it still reads as night because the light is dark, not the material.

### Check that a mood actually reached the shader

The failure that produced a flat game is worth naming, because it is silent. A level was
lerping the three.js light colours and never calling `setMood()`. No library shader reads a
three.js light, so every zone rendered with the same default daylight and the per-zone moods
were dead data.

Print the uniforms the clay actually shades from, and compare them with the mood you asked
for:

```js
let u = null;
scene.traverse((o) => { if (!u && o.material?.uniforms?.uKeyColor) u = o.material.uniforms; });
console.log(u.uKeyColor.value.toArray(), u.uAmbient.value.toArray());
```

If the shader values do not change between zones, the mood is not reaching the surface.

## Rules

- **One light, one shadow.** Several sources that each cast a shadow read as fake. Keep the
  set small enough that one key covers it.
- **Keep the key high.** A key straight above gives shadows going down and can look flat on
  faces. Bring it slightly forward for more shape. Slightly behind gives a rim silhouette
  and leaves the front in shadow, which is the moody option.
- **Soft shadow edges.** Miniature sets are lit by small soft sources. Use a wide shadow
  radius with `PCFShadowMap` (see above), not a hard edge.
- **The ground light stops the sky looking flat.** A glow at the horizon falling off upward
  is what a lit backdrop looks like. It is a real shader term (`uGroundGlow` /
  `uGroundColor`) on clay, craft and cellophane: a warm band strongest at `groundY` that
  decays over `1 / groundFalloff` world units above it. Defaults: `groundY = -1.5`,
  `groundFalloff = 0.22`. Pass `ground: 0` to switch it off.
- **Rim light hides flaws.** A backlight that rims the subject is also what hides an
  imperfect finish. Use it.
- **Lights move smoothly.** The rig is on a motion-control stand: it never steps with the
  animation. Zone mood changes blend over a second or more.

## Shadow frustum

Fit the shadow camera to the visible play area, not the whole world. A 2048 map over a 32 x
24 unit area gives soft, clean shadows; the same map over a 300 unit level gives blocky
ones. `LightingRig.fitShadow(cx, cy, halfW, halfH)` does this, and `follow(target)` moves the
rig with the action.

Set `castShadow` only on things near the play plane. Distant backdrop pieces can receive
without casting.

## Mood per zone

Change the intensities and colours, not the directions. The key direction is a property of
the physical set: it does not move because the story does. (`fillDir` and `rimDir` are
available if a set genuinely needs them, for example a second camera angle on the same set.)

```js
rig.setMood({
  key: 2.4, fill: 0.5, rim: 1.1, ground: 60,
  keyColor: 0xffdcab, fillColor: 0x8fb2d6, rimColor: 0xffb877,
});
```

The numbers are relative to the rig's defaults, not absolute: `key: 0.5` halves the key
everywhere, including on the clay. `ground` is relative to the default 60; `ground: 0`
removes the horizon glow. Optional: `keyDir`, `fillDir`, `rimDir` (vectors), `groundY`
(world height of the horizon), `groundFalloff` (how fast the glow dies above it).

`groundY` belongs to the mood, so it survives `follow()` and `fitShadow()`: call
`setMood({ groundY })` once and the horizon stays where you put it while the rig tracks the
action. (It used to be overwritten by the ground light's own height on every `follow()`,
which silently discarded the mood.)

Typical moods:

| Mood | Key | Fill | Rim | Key colour |
| --- | --- | --- | --- | --- |
| Daylight meadow | 2.4 | 0.55 | 1.1 | warm |
| Cardboard cave | 1.3 | 0.35 | 1.4 | warm, dimmer |
| Cotton-wool storm | 1.5 | 0.7 | 1.6 | cool grey-blue |
| Night | 0.7 | 0.3 | 1.2 | blue |

## Checking the light

- Does every shadow fall the same direction?
- Is there exactly one shadow per object?
- Is the shadow side readable (fill is doing its job)?
- Is the subject separated from the background (rim)?
- Does the backdrop have a horizon glow rather than flat colour?
