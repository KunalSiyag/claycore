# claycore

**Stop-motion claymation in code that reads as real.** An agent skill, a Claude Code plugin and a
project starter. The bar is that a frame could be a photograph of a plasticine set built on a
table and shot frame by frame with a macro lens. Everything is made in code: geometry,
materials, textures and sound. There are no downloaded models, textures or fonts.

![A storm-dusk clay lighthouse, animated on twos](skills/claycore/assets/gallery/lighthouse.gif)

| | |
|---|---|
| ![A clay sand fort smeared onto a white board](media/board-fort.jpg) | ![Clay in a bottle: plasticine layers, ropes and balls](media/board-bottle.jpg) |

![Close-up of the board: thumb smears, pressed bricks, a carved door](media/board-fort-close.jpg)

The films are on the [releases page](https://github.com/KunalSiyag/claycore/releases).

## What it does

Six things must all be present at once, or the frame reads as CG:

1. **Surface**: lumpy silhouettes, thumbprints, tool marks, smears, waxy specular, two-tone blends.
2. **Boil**: the surface re-seeds every pose, as if re-touched by hand.
3. **Stepped motion**: characters on twos at 12 poses a second, the camera stepped at 24 fps.
4. **Practical light**: a dark cool ambient, one cool key, warm lamps in frame.
5. **Macro lens**: shallow depth of field, bokeh, vignette, grain.
6. **Clay that changes shape**: the puppet is resculpted every pose. It crouches and spreads,
   stretches on take-off, flattens on landing, and keeps dents where it touched things.

The skill teaches the method, and its library does the work: a clay shader with boil, other
craft materials (felt, cardboard, cotton wool, cellophane, wire, painted board), a light rig with
mood presets, a lens pass, a pose clock, a whole-body clay deformer and sound.

**Clay pictures on a board** are a second form: plasticine smeared, pressed, rolled and carved
onto a white board, filmed from above while it is made, like sand art.

## Install

**Claude Code plugin** (the skill and `/clay-new`):

```
/plugin marketplace add KunalSiyag/claycore
/plugin install claycore@claycore
```

**The skill alone, for any agent that reads skills**:

```
npx github:KunalSiyag/claycore skill                     # into ~/.claude/skills/claycore
npx github:KunalSiyag/claycore skill --project           # into ./.claude/skills/claycore
npx github:KunalSiyag/claycore skill --dir <skills dir>  # anywhere else
```

**A project to work in by hand**:

```
npx github:KunalSiyag/claycore init my-film                    # a 3D clay world (the default)
npx github:KunalSiyag/claycore init my-board --template board  # a clay picture on a board
cd my-film && npm install && npm run dev
```

Templates: `world` (a 3D world you walk around), `tabletop` (a small tabletop game), `scene` (a
single shot), `game` (a side-scroller) and `board` (a clay picture made on a board).

## Use

Ask your agent for claymation ("a stop-motion clay fishing village at dawn", "a clay picture of a
rocket made on a board") and the skill loads. In Claude Code, `/clay-new <folder> [template]`
starts a project. The method, the traps and what failed before are in
`skills/claycore/SKILL.md`; the details are in `skills/claycore/references/`.

## Needs

Node 18 or later and a browser with WebGL 2. To capture frames from the board template: Chrome or
Chromium with a GPU (set `CHROME_PATH` if it is not found). For films: ffmpeg.

## Credits

Versions 1 and 2 were built by MiniMax M4; version 3 (clay that changes shape, clay board art)
and this packaging were built by Claude. MIT licence.
