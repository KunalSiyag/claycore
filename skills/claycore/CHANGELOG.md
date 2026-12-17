# Changelog

## 3.2.0

- **A board template.** `assets/templates/board/` is a ready clay-board project: the engine, the
  two worked pieces and capture tools. The pieces moved there from `clayboard-pieces/`.
- **Fix: the clay-board engine was missing `lens.js`**, which its renderer imports.
- **Fix: the 3D templates now carry `clayBody.js`**; `sync-lib.sh` had not been run since 3.0.
- Capture tools find Chrome or Chromium on Linux, macOS and Windows (`CHROME_PATH` to choose).
- Templates on Vite 6.
- Packaged as a Claude Code plugin (`/clay-new`) and a CLI run from GitHub
  (`npx github:KunalSiyag/claycore init`, `npx github:KunalSiyag/claycore skill`).

## 3.1.0

- **Clay board art.** `assets/lib/clayboard/` is a new engine for plasticine pictures made on
  a white board, sand-art style: thumb smears, pressed lumps, rolled ropes, balls, carving,
  pokes and thumb smoothing on a height field, rendered with raking light and heightfield
  shadows, played one pose at a time with a live layer after the finish.
  `references/clay-board.md` describes the craft and the engine; two pieces ("Sand fort",
  "Clay in a bottle") are in `assets/templates/clayboard-pieces/`.

## 3.0.0

Motion is resculpting. In 2.0 only the lighthouse waves read as clay, because they are clay
re-formed pose by pose, while every character read as a rigid toy with a clay texture. 3.0
fixes the root cause.

- **`assets/lib/clayBody.js` is new.** One deformation field over the whole puppet, applied
  once per pose after the limbs are posed: volume-keeping stretch along any axis about any
  anchor, banana bend, a bulge belt (negative pulls a waist), ground flatten-and-spread,
  smear of the trailing clay, hand asymmetry, and dents that persist and heal per pose.
  Non-clay parts are pinned and keep their shape.
- **`references/clay-motion.md` is new**, with the pose tables that worked on the island
  hero: two-pose crouch, stretched take-off, light and heavy landings, planted-foot walk, a
  soft-prop bump.
- **The puppet's root is held per pose with hand-placed error**; driving it from 60 fps
  physics made the body glide while the limbs stepped.
- **The camera is stepped at 24 fps** instead of running smooth (SKILL.md rule 3 changed).
- **Rule 6 added to SKILL.md**: clay that changes shape. The uniform `squash()` advice in
  `animation.md` is marked superseded for characters.
- Footprints persist and are not re-stamped when a foot treads on the spot.


## 2.0.0

The lighthouse proof's look becomes the default, and the skill gains a 3D world template.
Everything here came out of building a storm-dusk island world on the skill and of the
feedback from three mini-game builds.

### The default look

- **`moods.js` is new.** `applyMood(world, 'stormDusk')` writes the proof's rig, shader
  colours, ambient, background and lens in one call. `MOODS` also has `dawnAfterStorm` and
  `nightLantern`. `blendMood(world, name, t)` turns one into another. `practical(world, slot,
  opts)` aims a lamp.
- **`MOODS.*.backdrop` carries `selfLit: 1`.** The default backdrop recipe in
  `references/lighting.md` says a painted board is self-lit, so the presets say it too: a
  template that spreads `mood.backdrop` into `makePainted` now gets a sky that shows its
  paint under a night mood. The `tabletop` template uses the preset instead of its own
  hard-coded backdrop colours.
- **`lightingRig.setStormDusk()`** is the same recipe on the rig itself.
- **`references/lighting.md`** opens with the default rig's exact numbers and keeps "The look
  that works" as the reasoning behind them.
- **`references/camera-and-lens.md`** now defaults to the miniature-set angle (high, tilted,
  long lens, shallow focus, left/right nudge, never clipping into the set) with the proof's
  lens values.

### Library fixes

- **Cellophane is lit by the practical lamps.** `CELLOPHANE_GLSL` never called the shared lamp
  function, so a cellophane or paper shade round a lamp stayed dark (feedback item 3).
- **Four practical lamp slots** instead of two (a beam, a carried lantern, a window, a cave
  lamp).
- **`makeClay({ wet })`** adds a rain-wet sheen and darkening. The proof's two specular lobes
  are restored, with a tighter third one for wet surfaces.
- **`makeClay({ tint })`** takes a per-vertex colour attribute, for a heightfield whose
  material changes across the surface (path, wet shore, grass).
- **`makeClay({ emissive })`** for bulbs and lit panes; **`makePainted({ selfLit })`** so a
  painted backdrop keeps its value under a night mood.
- **`lumpify()`** no longer produces `NaN` when a normal has zero length (a degenerate vertex
  at a pole), which showed up as a missing triangle in a merged blob.
- **`world.sceneStats()`** returns the scene's draw calls and triangles. Reading
  `renderer.info` after `world.render()` returned the last lens pass (feedback item 5).
- **`input.js`** has 3D movement (`moveX`, `moveZ`, `run`) and a camera nudge (`camL`,
  `camR`) alongside the platformer fields.
- **`audio.js`** has neutral material and game-verb voices (`tap`, `knock`, `splash`, `click`,
  `creak`, `flutter`, `whoosh`, `lamp`, `gust`, `rain`), a looping weather bed
  (`ambience(level, storm)`), `dusk` and `dawn` music beds, and an offline render that
  replays the logged music and ambience calls (feedback items 2 and 7).

### Templates

- **`assets/templates/world/`** is new: a small storm-dusk island you walk around, with the
  miniature-set follow camera, a heightfield, a carried lantern and one goal.
- **`assets/templates/tabletop/`** is new: a small tabletop game that is not a platformer. No
  hero, no gravity, no side view.
- **`assets/templates/game/`** (the side-scroller) still ships, but is no longer the default.
- **All templates build to one self-contained `index.html`** with `vite-plugin-singlefile`,
  so the build opens from `file://` (feedback item 4).
- **Capture hooks** are the generic set (`__ready`, `__step`, `__input`, `__press`,
  `__start`, `__state`, `__audioWav`); each template fills in `__state()` for itself
  (feedback item 6).
- **The fps readout is shown only behind `?debug`**, in play and in capture.
- **`assets/lib/*.js` import their siblings as `./name.js`**, so a plain copy into a flat
  `src/lib/` builds. `assets/templates/sync-lib.sh` re-copies the library into every template
  (feedback item 1).

### Documentation

- **`SKILL.md`**: "Start here" section for the default look; a template table; "The traps"
  is seven items and says so; a new "What failed, and why" section covering the platformer
  and the three mini games (feedback item 8).
- **`references/performance.md`**: `sceneStats()`, the capture-hook table, the `file://`
  build note, and the `requestAnimationFrame` caveat is no longer numbered like a method
  (feedback items 5, 6, 8).
- **`references/sound.md`**: the neutral voice table, the weather bed, and the note on
  logging music for the offline render (feedback items 2, 7).
- **`references/review-loop.md`**: the capture section points at the hook table and the
  `file://` build.
- **`references/animation.md`**: "The pose clock at low frame rates" now lists the loop each
  template actually runs (the `world`, `tabletop` and `scene` templates use loose 0.1 s to
  0.25 s caps; the `game` side-scroller still has the old 0.05 s clamp and is called out by
  name) and gives the pass mark for a measured pose rate, 11.9 to 12.1 poses a second.
