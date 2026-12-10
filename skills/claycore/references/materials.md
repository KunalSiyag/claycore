# Materials

The clay shader in `assets/lib/clayMaterial.js` is the reference implementation. This page
explains what each part is for so you can port or tune it.

## Clay

### Relief field

Build a height function `h(p)` in object space and perturb the normal with its gradient.
Keep amplitudes small: plasticine is smooth with dents, not rough rock.

| Term | Amplitude | What it is |
| --- | --- | --- |
| Low-frequency lumps | 0.10 | The clay was never smooth |
| Thumbprints | -0.16 | Oval dents with a fine ridge pattern inside |
| Tool marks | -0.10 | Short straight grooves |
| Grain | 0.0012 | Micro surface, barely visible |

**Starting values that work.** The shader's own default is `relief: 0.55`, which is right for
a big set piece seen from a distance and **too strong for a small character**: at the
template's default `texScale` it reads as rock, which is exactly the failure this page warns
about. Measured working values:

| Subject | `texScale` | `relief` |
| --- | --- | --- |
| Character or creature under 2 units tall | 0.9 | 0.30 |
| Hand-sized prop (cup, button, egg) | 0.9 | 0.28 |
| Medium set piece (box, mushroom, rock) | 1.0 | 0.40 |
| Large ground slab or backdrop hill | 1.0 | 0.55 |

Expect to spend a round or two on this. The reliable check is a close-up frame of the
smallest object in the scene: if you can see individual facets or it looks like pumice, cut
`relief` by a third before touching anything else.

The gradient is taken with a finite difference of `eps = 0.03` object units, and each slope
is clamped to `±1.5`. Both matter: a narrower step than the noise's own features turns the
normal into flat facets, and an unclamped slope lets one sample pin the whole normal. Do not
narrow `eps` to sharpen the look. It will facet.

Thumbprints are a jittered grid of oval dents, about half the cells occupied, each with a
random rotation. Each dent also darkens the albedo slightly and collects dust, which is what
makes it read as a print rather than a bump.

Tool marks are short straight grooves at random angles, sparser than the prints. They are
broad with soft shoulders, not hairlines: a hairline scratch reads as a rendering artefact
at game distance.

Project the 3D position to 2D with a triplanar choice by dominant normal axis, so the relief
has the same physical size on every face of every object.

### Boil

`boil` is the integer pose index from the clock, scaled per material by `uBoilAmount`:

- `1.0` for anything an animator handles every pose: characters, creatures, held props.
- `0.1` to `0.3` for set pieces that get nudged: grass near the action, a platform that gets
  landed on.
- `0.0` for background the animator never touches.

The relief re-seeds from the pose index, so prints shift on each pose and hold within a pose.
Never drive boil from the render clock: a surface that changes at 60 fps looks like noise.

### Lighting terms

The clay shader does its own shading so it can be waxy:

- **Key**: wrapped diffuse, `smoothstep(-0.22, 0.85, N.L)`, multiplied by the shadow map.
- **Fill**: half-lambert from the camera side, cool, no shadow.
- **Rim**: fresnel times a directional mask, warm.
- **Specular**: two lobes, a broad one (power 16) and a tight one (power 80) that is
  suppressed inside dents. Waxy, not glossy plastic. With `wet` above zero a third, tighter
  lobe is added: a rain-wet set has small bright highlights the dry set does not.
- **Thin-edge glow**: fresnel tinted warm, plus a small warm term in the shadow side. This
  stands in for subsurface scattering.
- **Ambient**: a small constant so the shadow side is never black.
- **Practical lamps**: up to four warm point lamps (`ccLamp`), each with a cone and a
  falloff. Every clay and craft surface, cellophane included, is lit by them.

Shadows come from the renderer's shadow map. Multiply the key and specular terms by the
shadow mask, and leave fill and ambient alone, or shadowed clay goes flat.

### Options

| Option | Effect |
| --- | --- |
| `wet` (0 to 1) | Rain-wet: darkens the albedo a little and adds the tighter specular lobe. `0.5` for a set in a storm, `0.8` to `1.0` for rock at the waterline. |
| `emissive` | Adds the albedo to the output, ignoring the lighting: a bulb, a flame, a lit window pane. Values above 1 become bokeh in the lens. |
| `tint` | Uses a per-vertex colour attribute `aTint` as the albedo, multiplied by `color`/`colorB`. For a heightfield whose material changes across the surface: rock on steep ground, grass on the flats, a paler path, a wet band at the waterline. |
| `flash` | A shared `{ value }` uniform for a hit flash. See below. |
| `selfLit` (painted board) | The board shows its paint instead of the set's ambient. Use it on every backdrop at night. |

### Two-tone blends

`uColorA` and `uColorB` are mixed by a low-frequency noise thresholded with a smoothstep, so
the boundary is a soft marbled transition rather than a hard line. Set `blend` to how much of
the second colour was pressed in.

### Dust and lint

Two sparse terms: tiny bright flecks on a fine 3D grid, and a few larger soft lint patches.
Keep them rare. Real sets have lint; a surface covered in flecks reads as noise.

### Hit flash

To flash a character without hiding it, pass one shared `{ value }` object to every material
the character is made of:

```js
const flash = { value: 0 };
const mBody = makeClay({ color: 0x3f918f, flash });
const mScarf = makeClay({ color: 0xb23028, flash });
// later, on alternate poses:
flash.value = 1;   // pale tint on the whole character
flash.value = 0;
```

Two things this gets wrong if you are not careful:

- **The uniform object must be shared, not copied.** `uFlash: o.flash` keeps the caller's
  object, so one write reaches every material. Writing `{ value: o.flash?.value ?? 0 }`
  snapshots the number at creation and later writes go nowhere: the flash silently does
  nothing.
- **Do not flash by hiding the character.** Toggling `visible` on the node that parents the
  body, head and limbs leaves only the feet on screen for a pose. That reads as "the
  character vanished", not "the character was hit".

The flash is per material precisely so it cannot reach the set. A global uniform version
flashed the whole scene, ground and backdrop included.

## Other craft materials

Each is a small shader so the set reads as mixed materials. The point is the contrast: matte
felt next to waxy clay next to glossy cellophane.

| Material | Signature | Shader notes |
| --- | --- | --- |
| Felt | Matte, fibrous, fuzzy rim | No specular. Two noise scales of fibres. Add a bright fresnel rim for fuzz. |
| Corrugated cardboard | Brown, flute lines, pale cut edge | Sine stripes along one axis masked to the flat faces. Brighten at grazing angles for the cut edge. |
| Cotton wool | Soft, bright, clumpy, translucent | High wrap on the key. Clump noise at two scales. Bright fresnel. |
| Painted backdrop board | Flat gouache, brush strokes | Very low specular. Stretched noise for strokes, fine noise for paper tooth. |
| Wire | Thin, hard, strong specular | Narrow highlight, low wrap. |
| Cellophane | Glossy, crinkled, translucent | Normal perturbed by noise. Tight bright specular plus fresnel. The crinkle is on the pose clock (`uCrinkle`), so it steps with the animation like everything else. Lit by the practical lamps, so a cellophane or paper shade round a lamp glows. |

### Bokeh needs over-range emitters

The lens boosts highlights into bokeh discs only above about 0.75 luminance, and no stock
library material gets that bright under the normal key. So **out-of-focus highlights do not
appear by themselves**: you have to make an emitter.

Pass an over-range colour into any material, for example
`makeCellophane({ color: new THREE.Color(3.4, 2.7, 1.6) })` for a fairy light. Values above
1.0 are fine: the scene target is half-float. Put those emitters *behind* the focus plane and
at a distance, or they will read as plain bright dots rather than discs. A warm tungsten
colour above 1.0 with the lens aperture at its default gives clean discs at 8 to 14 units
behind the subject.

## Tuning recipe

If the clay looks like rock: cut `relief` to a third, or raise `texScale` so the prints are
smaller, and check the table of starting values above. If it looks like plastic: add the dent
darkening and the two-tone blend, and lower the tight specular. If it looks like noise: the
boil amount is too high or the pose clock is not quantised.
