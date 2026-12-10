# Characters and mouths

## Shape language

- **Chunky and readable.** A silhouette that reads at thumbnail size. Big masses, few
  details, no thin fiddly parts except wire.
- **Big eyes, set close together.** White spheres with black pupils, both facing the camera
  side of the head. They carry the personality.
- **A wide mouth low on the face.** Replacement style: a swap, not a morph.
- **Short limbs.** Stubby arms and legs read better and are easier to pose.
- **One identifying prop.** A scarf, a hat, a button. It also gives the animator something to
  animate with lag (a scarf tail trailing one pose behind).

## Building the body

Use `blob`, `sausage`, `slab`, `coil` from `assets/lib/shapes.js` and `makeClay`. Give each
part its own seed so two identical blobs do not share fingerprints. Set `boil: 1.0` on
everything that moves.

A hero is a group: body, belly, eyes, pupils, eyelids, mouth library, arms, legs, prop.
Animate the group's parts, not the group as a whole, so the squash applies to the body while
the feet stay planted.

## Eyes

- White sphere, slightly lumpy, with a black pupil sphere pushed into the front surface.
- Pupils dart in discrete steps with `poseNoiseHold`.
- Blink by scaling an eyelid clay cap over the eye for one pose, half for the next.
- Eyes should be in front of the head surface enough to catch the key light. An eye sunk into
  the head reads as a hole.

## Replacement mouths

Build five or six mouth meshes and toggle visibility on a pose:

| Mouth | Shape |
| --- | --- |
| Smile | Wide curved slot, upturned |
| Open | Rounded dark hole with a tongue |
| Frown | Curved slot, downturned |
| Big open | Large dark hole with teeth, for cheering and shouting |
| O | Small round, for surprise |
| Gritted | A flat line with teeth, for effort |

Dark mouths are a dark clay (near black-brown) with a slightly lighter tongue. The pop between
shapes on a pose is the look. Never interpolate between two mouths.

## Rigging without a skeleton

Small clay characters do not need bones. Use nested groups:

```
root (x, y position; facing flip)
  body pivot (squash and stretch scale; lean rotation)
    body, belly, scarf, hat
    head features (eyes, mouth)
    armL, armR (rotate at the shoulder)
  legL, legR (rotate at the hip; planted when the foot is down)
  shadow blob (optional, if the shadow map is not used)
```

Squash the body pivot, keep the legs planted. That is what sells the weight.

## Poses

Give each pose a table of part transforms, and interpolate between adjacent poses linearly
within a pose step (no easing). Poses to design for any character:

- idle (breathing, blink, eye darts)
- walk and run cycles
- jump anticipation, launch, apex, fall
- landing squash (three poses)
- hurt, dead, cheer
- the character's one special move

## Weight

- Anticipation before every launch, held for two poses.
- Overshoot after every stop, one pose past the target, then settle.
- Secondary motion lags one pose behind: scarf, hat, hair, antennae.
- The planted foot does not slide. If the body moves, the feet move in steps.
- The character is heavier at the bottom: the squash happens at the base, not the top.

## A character that walks around a world

The rules above are about pose design. These are about moving through a 3D set.

- **The root glides; the limbs step.** A character's position in the world is the camera's
  smooth clock, or the eye reads it as a sliding toy. The pose is read once per pose from the
  distance walked, so the legs change on twos while the body travels at 60 fps. That
  contrast is the same one as the camera: the rig is smooth, the puppet is stepped.
- **The stride is the unit of footfall.** Count strides from distance travelled, and stamp a
  footprint, play the step sound and swap the leg pose when the count crosses a whole number.
- **Footprints are pressed, not painted.** A small dark dent mesh under each footfall, from
  a fixed pool, which fades after a few seconds. Only on ground that would take a print:
  clay and sand, not a plank deck.
- **Facing turns smoothly, but the pose holds.** Turn the root toward the direction of travel
  with a short exponential ease; never snap it to the input.
- **A carried lantern is a practical lamp.** Put the lamp at the lantern's world position
  every frame and it lights the ground, the walls and the character's own coat. It also
  swings one pose behind the walk, because it hangs.
- **Different ground, different sound.** The footstep voice comes from what is underfoot:
  `step` on clay, `knock` on a cardboard plank.

## Originality

Design your own. Do not reproduce the proportions, costume, name or silhouette of any
existing film, show or game character. A generic "round blob with a scarf" is fine; a
specific existing character is not.
