# Palettes

## Sampling from a reference

When you have a reference image, sample it rather than guessing. K-means over a downscaled
copy gives the dominant colours with their share of the frame, which tells you what the
image is mostly made of.

```python
from PIL import Image
import numpy as np
src = Image.open('reference.png').convert('RGB')
a = np.asarray(src.resize((160, 90), Image.LANCZOS)).reshape(-1, 3).astype(np.float64)
k = 14
rng = np.random.default_rng(7)
cent = a[rng.choice(len(a), k, replace=False)]
for _ in range(40):
    lab = ((a[:, None, :] - cent[None]) ** 2).sum(-1).argmin(1)
    for i in range(k):
        m = lab == i
        if m.any(): cent[i] = a[m].mean(0)
```

Do not hand-pick pixel coordinates for swatches: it is easy to miss the feature you meant.
Cluster the whole frame and label the clusters by looking at them.

## What a clay palette looks like

Plasticine colours are saturated but slightly dirty. Pure primaries read as CG. Rules:

- **No pure black or pure white.** Use a warm off-white (about #f4f0e6) for eyes and a
  near-black brown (about #15120f) for pupils and mouths.
- **Two tones per material.** Every clay colour gets a second colour marbled in, a little
  darker and a little warmer or cooler. That is what pressed-together clay looks like.
- **The ground is the largest area.** Pick a mid-value green or brown, not a saturated one,
  or the characters will not separate from it.
- **Characters are lighter and more saturated than their surroundings.** The hero sits in
  the lightest, most saturated clay in the frame.
- **Shadows are warm-dark, not grey.** Fill is cool, so shadows go slightly blue-green.

## A starting palette (kitchen-table world)

| Role | Colour | Second tone |
| --- | --- | --- |
| Hero body | #3f9c96 | #2f7f7c |
| Hero belly | #d9cf9c | #c4bd9d |
| Scarf | #8a2f1a | #5c1f12 |
| Brass thimble | #b99a45 | #8c734a |
| Grass | #73994f | #557b38 |
| Felt hill | #557b38 | #46522b |
| Pebble path | #8c734a | #a49e6a |
| Cardboard | #8c734a | #635e42 |
| Cotton wool | #f2ede0 | - |
| Backdrop sky | #86a6a2 | #6d8f8c |
| Creature purple | #6b4a86 | #4b2f63 |
| Creature orange | #c86a2a | #8a3f16 |
| Eye white | #f4f0e6 | - |
| Pupil, mouth | #15120f | - |

## The storm-dusk palette (the default look)

The default rig is dark and cool, so the palette is chosen against it. These are the values
the lighthouse island uses, and they are mid-value on purpose: under a near-black ambient a
dark material has nothing left to show.

| Role | Colour | Second tone |
| --- | --- | --- |
| Painted backdrop | #24384c | #1a2a3b |
| Cotton-wool storm bank, low | #74838f | - |
| Cotton-wool storm bank, high | #55636f | - |
| Cellophane sea | #1f4c60 | #143544 |
| Wave crest, near | #407486 | #2a5262 |
| Wave crest, far | #2e5262 | #1c3a48 |
| Cotton foam | #a9b9c4 | - |
| Felt headland | #2c4a3e | #223a32 |
| Island rock | #7a6a5c | #4d4037 |
| Island grass | #46603c | #384f32 |
| Island sand | #6f6252 | #584e42 |
| Cliff path | #8a7a5e | - |
| Lighthouse tower | #e8e0cc | #cfc5ab |
| Lighthouse band | #a9351f | #7c2415 |
| Hut wall | #b9a98a | #9a8a6e |
| Hut roof (felt) | #8a3b2c | #6a2c22 |
| Cardboard (deck, door, jetty) | #a88a5c | #7d6a48 |
| Hero coat | #d9a530 | #b88420 |
| Hero hat | #c94a2c | #a23820 |
| Hero skin | #e9c9a4 | #d4ad86 |
| Lantern flame (emissive) | #ffd27a | - |

The warm things are the practicals and the hero: the coat is the most saturated clay in the
frame, and it sits next to the warm lamp. Everything else is cool or neutral, so the eye
lands on the lamp and the character first.

The ending shifts the light, not the materials: the key warms, the ambient opens, and the sea
goes from the storm slate to a teal (`#3a7a86` / `#24545f`).

## Zone shifts

Keep the hero's colours constant and shift the world around them:

| Zone | Ground | Backdrop | Light |
| --- | --- | --- | --- |
| Meadow | mid green | pale teal | warm, bright |
| Cave | cardboard brown | dark brown with small night windows | dim, rim heavy |
| Storm | blue-grey cotton | dark slate | cool, low key |

## Checking a palette

- Does the hero separate from the ground at thumbnail size?
- Are the eyes the brightest thing in the frame?
- Does every clay colour have a second tone?
- Is anything a pure primary?
