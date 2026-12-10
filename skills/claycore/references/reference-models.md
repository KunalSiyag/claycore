# Using image and video models for reference

Image and video models are useful for *deciding what the look is*. They are not the product.

## The rule

Reference art is reference only. It never appears in the game, the scene, the trailer, the
clips or the gallery. If you show it anywhere, label it as reference. The product is built
in code from your own geometry, materials and sound.

## Images

1. Write the style paragraph from `look.md`.
2. Prepend it to a subject line and generate several candidates (16:9). Four to six is enough
   to choose from; more is not better.
3. **Pick one image as the reference** and write down why: which subject, light, lens and
   materials it shows, and what it does not show.
4. Build the reference pack: a character sheet, a mouth sheet, a creature and prop sheet.
   Each sheet is one image with several views on a plain backdrop.
5. Sample the palette from the reference (see `palettes.md`).

Prompt shape:

```
<style paragraph> <subject, materials named explicitly, camera position, no text>
```

Keep the whole prompt under 1500 characters. Name materials, not effects: "cotton wool",
not "fluffy cloud".

Where the reference and a sheet disagree, decide which wins for which purpose and write it
down. For example: the key art wins for light, lens, palette and set; the character sheet
wins for the model.

## Video

Use a video model for motion reference: a walk, a jump and squash landing, a creature idle.
Give it the hero image as the first frame so the character stays the same.

- Extract frames at 12 fps into a contact sheet and read poses and spacing from it.
- Write the timing down as a table (see `animation.md`).
- Video models do not hold a strict 12 poses a second and do not boil. That is a limit of
  the reference. Take poses and timing from it; take the surface and the stepping from the
  method.

## Do not

- Do not read other people's style skills, prompt collections or code. Study the craft
  (how plasticine is handled, how sets are lit) and write your own.
- Do not trace or project a generated image into the scene.
- Do not present a generated image as a screenshot of your build.
