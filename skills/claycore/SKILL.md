---
name: claycore
description: Use when building or restyling a 3D scene, game, animation or still so that it reads as real stop-motion claymation shot on a tabletop with a macro lens - plasticine with thumbprints and boil, mixed craft materials, animation on twos, practical lighting and a photographic lens. Use for Three.js, WebGL or Blender work where the brief asks for claymation, stop-motion, plasticine, "handmade", "tabletop set" or "shot on twos", and for reviewing such work against the look.
---

# claycore

A method for making real-looking stop-motion claymation in code. The bar is that a frame
could be a photograph of a plasticine set built on a table and shot frame by frame with a
macro lens. Smooth CG with a clay label fails the bar.

Six things must all be present at once. Drop one and it reads as CG:

1. **Surface**: lumpy silhouettes, thumbprints, tool marks, smears, dust, waxy specular, a
   faint glow at thin edges, two-tone blends where colours were pressed together.
2. **Boil**: the surface relief re-seeds on every pose, as if re-touched by hand.
3. **Stepped motion**: characters, props and effects on twos at 12 poses a second, and the
   puppet's place on the set held with them. The camera is stepped at 24 fps, like a
   motion-control rig shooting frame by frame.
4. **Practical light**: a dark cool ambient, a cool key that casts the only shadow, a soft
   fill, a rim, and warm practical lamps in frame that every surface responds to.
5. **Macro lens**: shallow depth of field, bokeh, vignette, grain.
6. **Clay that changes shape**: the whole puppet is resculpted every pose: it crouches and
   spreads, stretches into a tapered rope on take-off, flattens into a puddle on landing and
   is worked back up, and keeps dents and prints where it touched things. A rigid model with
   a uniform squash scale fails the bar however good its surface is. Read
   `references/clay-motion.md` and use `assets/lib/clayBody.js` for every character.

## Clay pictures on a board

For sand-art-style work (a plasticine picture smeared, pressed, rolled and carved onto a
white board and filmed from above as it is made), read `references/clay-board.md` and use
`assets/lib/clayboard/`, or start from `assets/templates/board/`. The five rules above still
hold for the filming; the surface rules come from that reference.

## Start here: the default look

The look that ships as the default is the **lighthouse proof**: a storm-dusk miniature set,
photographed with a long lens from above the table, lit by a dark cool ambient against warm
practical lamps. It is the look that was judged to read as a real stop-motion set, and it is
what you get by calling one function:

```js
import { World } from './lib/world.js';
import { applyMood, practical } from './lib/moods.js';

const world = new World(document.getElementById('stage'));
applyMood(world, 'stormDusk');                    // the proof's rig, lens and background
practical(world, 0, { pos: lampPos, power: 0.8 }); // a warm lamp in frame; up to four
```

The numbers are in `references/lighting.md` under "The default rig". Do not start from a
daylight look and tune: a bright ambient with a bright key gives every surface the same
value, the clay surface disappears, and the frame reads as a flat game render. Daylight is a
deliberate choice you make afterwards, not the default.

## Method

1. **Read the references.** Start with `references/look.md` (the whole look in one page),
   then the ones your task touches. Do not inline their content into your own notes; point
   at them.
2. **Write the style paragraph.** `references/look.md` has the paragraph to prepend to every
   image prompt.
3. **Decide whether you have reference tooling.** Steps 4 and 5 need an image model. If you
   have one, do them; if you do not, skip them and take the palette from
   `references/palettes.md`. The rest of the method does not depend on them, and a build
   without reference art is still a complete build. Do not stall waiting for a tool you do
   not have.
4. **Generate and choose a reference** (needs an image model). Generate a few candidate key
   art images, pick one, and write down why. Every later decision is judged against that
   image.
5. **Build the reference pack** (needs an image model). A character sheet, a mouth sheet, a
   creature and prop sheet, a palette card sampled from the reference. See
   `references/reference-models.md`. Reference images are never shipped in the product.
6. **Pick the template that matches the shape of the work.**

   | Template | Use it for |
   | --- | --- |
   | `assets/templates/world/` | A 3D world you walk around: third-person follow camera at the miniature-set angle, a heightfield you can walk on, a lantern that lights what is near it, a goal |
   | `assets/templates/tabletop/` | A small tabletop game that is not a platformer: a board, a marker, a practical, no hero, no gravity, no side view |
   | `assets/templates/scene/` | A single still or looping shot |
   | `assets/templates/game/` | A side-scroller, if that is really what you need |
   | `assets/templates/board/` | A clay picture smeared, pressed and carved onto a white board, filmed from above as it is made |

   Copy the template, run `npm install && npm run dev`. Each template's `src/lib/` is a
   complete, working copy of the library. To copy the library somewhere else, copy
   `assets/lib/*.js` as they are: the files import their siblings as `./name.js`, so a plain
   copy into a flat `src/lib/` builds. `assets/templates/sync-lib.sh` re-copies the library
   into every template after you change it.

7. **Build the engine first, in this order:** material and boil, then lighting, then lens and
   post, then the stepped animation clock. The templates already have this in the right
   order; if you are building from nothing, follow it. Get one frame right before building
   anything else. With a template, the first thing to do is render one frame from the
   template's own camera and put it next to `assets/gallery/lighthouse.jpg`.
8. **Build the scene** using the set-dressing and character rules in
   `references/sets-and-props.md` and `references/characters.md`. Mix clay with other craft
   materials: felt, cardboard, cotton wool, cellophane, wire, painted board, fabric.
9. **Check frames against the reference** (or against `look.md` if you have no reference),
   largest difference first. `references/review-loop.md` says how to grab frames and what to
   compare.
10. **Check motion**, not just stills: 12 poses a second, anticipation, holds, overshoot,
   mouth swaps, boil visible on handled clay and absent on untouched set pieces.
11. **Measure performance** at the target resolution. See `references/performance.md`.

## Before you finish

- One frame at the real resolution, read with your own eyes, not assumed.
- The pose rate measured in wall-clock time (12 per second), not inferred.
- A looping shot checked numerically at the seam (see `animation.md`).
- Frame time measured with the app's own loop paused (see `performance.md`).
- No fps counter, debug text or HUD in any recorded frame. The counter exists only behind
  `?debug`.
- No server or browser left running.

## Non-negotiables

- Original characters and world only. No characters, names, sets or designs from any
  existing film, show or game.
- Everything is generated in code: geometry, materials, textures, sound. No downloaded
  models, textures, HDRIs, sprites, fonts or audio.
- Any image or video model output is reference only. It never appears in the product, and
  it is labelled as reference wherever it is shown.
- Never claim a check you did not run. If you could not run the UI, say so.

## The traps

These cost the most time in practice. Each has a page.

1. **Clay that reads as rock.** The default `relief` is tuned for large set pieces and is too
   strong for a small character. See the starting-value table in `references/materials.md`.
2. **Hard shadows.** `PCFSoftShadowMap` ignores `shadow.radius`, so the soft-shadow settings
   do nothing. `World` uses `PCFShadowMap`; if you changed it, change it back. See
   `references/lighting.md`.
3. **Lights that appear to do nothing.** The clay and craft shaders do not read three.js
   lights; they read the shared `clayGlobals` uniforms. Setting `rig.fill.intensity` changes
   nothing on clay. Use `rig.setMood()` or a preset from `moods.js`. See
   `references/lighting.md`.
4. **A frame that reads as a flat game render.** Even daylight, a bright ambient and no warm
   practical flatten every surface and leave no focal point. This is what went wrong in the
   platformer and the three mini games; see "What failed" below. Use the default rig.
5. **A mood that never arrives.** If every zone looks the same, the mood is being written
   somewhere the shaders do not read. Print `uKeyColor` and `uAmbient` and compare them with
   the mood you asked for. See `references/lighting.md`.
6. **A tablet that is really a side-scroller.** A 2D game with clay textures on it reads as
   2D with clay textures on it. If the brief wants a world, build a world with a camera that
   looks down at a table.
7. **A build that will not open.** Chrome refuses module scripts on `file://` origins, so a
   multi-file production build cannot be opened by double-clicking `index.html`. The
   templates build to one self-contained file with `vite-plugin-singlefile`; keep that.

## What failed, and why

Two earlier builds used this method and did not land. Both were made before the default look
existed; the fixes are in the library now.

**The side-scrolling platformer** (`assets/gallery/game-coast.jpg`, `game-cave.jpg`,
`game-meadow.jpg`). It read as a 2D game with clay textures on it.

- **The camera was side-on and level.** A side view of a flat play plane has no depth for a
  macro lens to work on, and nothing for the eye to travel into. The miniature-set angle is
  high and tilted, with the horizon in the lower third.
- **The key was a warm daylight key over a bright ambient.** Every surface had the same
  value, so the clay relief disappeared and the frame had no focal point. The default rig is
  a dark cool ambient against warm practicals.
- **The specular was cut to almost nothing** to keep a close-up hero matte, and the whole set
  lost its wet highlights. The proof's lobes are back in the shader, with an extra tighter one
  for rain-wet surfaces (`makeClay({ wet: 0.5 })`).
- **The backdrop was not self-lit**, so at night the sky was a void. `selfLit` is in
  `makePainted`, and the default backdrop recipe is in `references/lighting.md`.

**The three tabletop mini games** (table golf, pond fishing, lantern swing). The games were
good and the frames were not: flat-lit, toy-like daylight tabletops with no mood, and an fps
counter in every video.

- **They were daylight sets.** Bright ambient, warm key, no practical: the look of a rendered
  toy. The default is the storm-dusk recipe, which is why `tabletop/` starts there.
- **The camera was close and wide**, so the set filled the frame edge to edge with no
  foreground or background to blur. The long lens and shallow focus are part of the default.
- **The practical lamps did not reach cellophane.** A paper or cellophane shade round a lamp
  stayed dark, because `CELLOPHANE_GLSL` never called the shared lamp function. That was a
  library bug; cellophane is lit by the practicals now.
- **The fps counter was shown in capture mode.** The templates show it only behind `?debug`.
- **Sound was the platformer's vocabulary** (a putt was a `stomp`, a splash was a `puff`). The
  library has material and game-verb voices now: `tap`, `knock`, `splash`, `click`, `creak`,
  `flutter`, `whoosh`, `lamp`, `gust`, `rain`, and a looping weather bed
  (`audio.ambience(level, storm)`).
- **Recording was hard.** Offline audio dropped the music, the capture hooks assumed a hero,
  the build would not open from `file://`, and `renderer.info` after `world.render()` counted
  the lens pass. All fixed; see `references/performance.md` and the capture section of
  `references/review-loop.md`.

## References

| File | Read it when |
| --- | --- |
| `references/look.md` | Always first. The look in one page, and the style paragraph. |
| `references/materials.md` | Writing or tuning the clay shader, or the other craft materials. |
| `references/lighting.md` | Setting up or fixing the light rig and shadows. |
| `references/animation.md` | Timing, twos, boil, anticipation, holds, overshoot, stepped springs. |
| `references/characters.md` | Designing a character, eyes, replacement mouths, rigs. |
| `references/sets-and-props.md` | Building the set, mixing materials, depth layering. |
| `references/palettes.md` | Choosing colours, sampling a palette from a reference. |
| `references/camera-and-lens.md` | Camera placement, depth of field, bokeh, grain, vignette. |
| `references/sound.md` | Procedural sound and music that suit a handmade world. |
| `references/performance.md` | Holding frame rate, draw calls, shadow cost, capture. |
| `references/reference-models.md` | Using image and video models for reference art. |
| `references/blender.md` | Porting the look to Blender (Cycles or EEVEE). |
| `references/review-loop.md` | Reviewing a build against the reference and fixing the biggest gap. |

## Library

`assets/lib/` is a dependency-free Three.js implementation of the method. Copy it into a
project and import from it.

| File | What it gives you |
| --- | --- |
| `moods.js` | `applyMood`, `blendMood`, `practical`, `MOODS`: the default look by name |
| `clayMaterial.js` | `makeClay` (with `wet`, `emissive`, `tint`), `makeFelt`, `makeCardboard`, `makeCotton`, `makePainted` (with `selfLit`), `makeWire`, `makeCellophane`, `updateClay`, `clayGlobals` |
| `shapes.js` | `blob`, `sausage`, `slab`, `coil`, `lumpify`, `merge`, `squash`, `rng` |
| `lightingRig.js` | `LightingRig`: key, fill, rim, ground light, spill, soft shadow fit, `setStormDusk()` |
| `lens.js` | `Lens`: depth of field, bokeh, vignette, grain, grade |
| `poseClock.js` | `PoseClock`, `poseTrack`, `StepSpring`, `poseNoise`, `poseNoiseHold`, `seek` |
| `fx.js` | `Fx`: stepped puffs of cotton, dust, crumbs, sparks |
| `audio.js` | `Audio`: synthesised sfx, weather ambience, per-zone music beds, offline render |
| `world.js` | `World`: renderer, scene, camera, lens, rig, clock, lamp uniforms, `sceneStats()` |
| `input.js` | `Input`: keyboard and gamepad, edge-triggered actions, 3D movement and camera nudge |

## Quick start

```js
import { World } from './lib/world.js';
import { applyMood, practical } from './lib/moods.js';
import { makeClay } from './lib/clayMaterial.js';
import { blob } from './lib/shapes.js';

const world = new World(document.getElementById('stage'));
applyMood(world, 'stormDusk');
const body = new THREE.Mesh(blob([1, 1.1, 0.9]), makeClay({ color: 0x3f9c96, colorB: 0x2f7f7c, boil: 1 }));
body.castShadow = true;
world.scene.add(body);
practical(world, 0, { pos: new THREE.Vector3(2, 2, 1), power: 0.8 });

function frame(dt) {
  world.tick(dt);          // advances the smooth clock and the 12/s pose clock
  world.lens.focusOn(world.camera, body.position);
  world.render();          // pushes the pose index into the clay (boil) and renders through the lens
}
```
