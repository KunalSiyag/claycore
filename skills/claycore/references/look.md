# The look

One page. If a frame fails any line here, it is not claymation yet.

## The five pillars

| Pillar | What it means | How it fails |
| --- | --- | --- |
| Surface | Plasticine with thumbprints, tool marks, smears, lumpy silhouettes, dust and lint, soft waxy specular, faint glow at thin edges, two-tone blends | Looks like smooth plastic, or like rock (relief too strong) |
| Boil | Relief re-seeds on each pose for anything an animator touched | Surface is frozen, or boils on the set pieces nobody touched |
| Stepped motion | 12 poses a second for characters, props, effects; camera and lights smooth | Everything glides at 60 fps, or the camera stutters |
| Practical light | A dark cool ambient, a cool key with one soft shadow, soft fill, rim, and warm practical lamps in frame that every surface answers to | Flat ambient, or several shadows from several sources, or a warm lamp with nothing lit by it |
| Macro lens | Shallow depth of field, bokeh, vignette, grain | Everything is sharp edge to edge |

The default is the storm-dusk recipe in `references/lighting.md` ("The default rig"), set by
`applyMood(world, 'stormDusk')`. A daylight set is a deliberate choice made afterwards.

## The style paragraph

Prepend this verbatim to every image prompt. It describes how the frame was made; the rest
of the prompt describes what is in it. It is under 1200 characters so it fits the 1500
character limit of common image models with room for the subject.

> A real stop-motion claymation photo of a handmade tabletop set: everything sculpted from
> plasticine with visible thumbprints, tool marks, smears and slightly lumpy silhouettes,
> tiny dust and lint, soft waxy specular highlights, a faint glow where the clay is thin,
> marbled two-tone blends where two colours were pressed together. The set mixes clay with
> felt, corrugated cardboard, cotton wool, cellophane, wire, painted backdrop board and a
> fabric sky. Practical tabletop lighting: one warm key, soft fill, rim light from behind,
> real soft shadows, light spill. Macro lens at miniature scale: shallow depth of field,
> soft bokeh, gentle vignette, fine film grain. Chunky readable shapes, big expressive
> eyes, replacement-style mouth. Photographed, not rendered.

Short form for video prompts:

> Real stop-motion claymation on a plasticine tabletop set, macro lens, shallow depth of
> field, warm key light with soft fill and rim, thumbprints and tool marks in the clay,
> handmade imperfections, photographed frame by frame on twos.

## Why the look works: the craft it comes from

- Plasticine does not dry, so it can be re-posed. Every touch leaves a print. Boil is the
  residue of handling, not an effect.
- Animators shoot on twos: each pose is held for two frames at 24 fps, so 12 poses a second.
  The camera is on a rig and does not step. That contrast is the strongest cue that
  something is stop-motion.
- Mouths are swapped from a library of pre-made shapes, never morphed.
- Sets are small, on a tabletop, and mix clay with felt, cardboard, cotton wool, cellophane,
  wire and painted board. One light source makes one shadow; more than one looks fake.
- At miniature scale a macro lens has a very shallow depth of field.

## Checklist for one frame

- [ ] Silhouettes are slightly lumpy, not perfect spheres and boxes.
- [ ] Thumbprints and tool marks are visible but shallow. Clay is smooth with dents.
- [ ] Two-tone blends appear where two colours meet.
- [ ] At least two non-clay craft materials are in the set.
- [ ] One key casts one soft shadow per object; shadows fall the same way everywhere.
- [ ] The unlit side falls toward a cool near-black, not toward grey.
- [ ] A warm practical is in frame and the surfaces near it are visibly warmer.
- [ ] Rim light separates the subject from the background.
- [ ] Foreground and background are out of focus; the subject is sharp.
- [ ] Bokeh discs on out-of-focus highlights; vignette; grain.
- [ ] Eyes and mouth read at a glance at the size they appear.
