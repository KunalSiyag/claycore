# Camera and lens

The camera is a macro lens on a motion-control rig pointed at a table.

## Camera

The default is the **miniature-set angle**: a long lens, high above the table, tilted down
at the set. It is what the `world/` and `tabletop/` templates use.

- **High, slightly tilted.** The camera looks down at roughly 20 to 25 degrees. A tabletop
  set is seen from above; a camera at table height sees only the front row of the set and
  the backdrop behind it.
- **Long lens.** A field of view around 24 to 30 degrees from 16 to 24 units back gives the
  flat, compressed perspective of a product shot. A wide lens close up looks like a video
  game.
- **Horizon in the lower third** (worlds) or out of frame (tabletops). Look slightly down.
- **Shallow focus on the subject.** Focus on the hero every frame. The far backdrop and the
  near table edge are soft; that is what makes the set read as small.
- **Smooth at 60 fps.** Follow, look-ahead and vertical dead zone are all smooth. The rig
  does not step.
- **Nudge, do not orbit.** In a world, the player gets a left/right nudge (Q/E or comma and
  period) that eases the rig around the subject by a few degrees. A free orbit camera invites
  the player to look under the table.
- **Never clip into geometry.** Keep the camera outside the set's bounding volume: put it
  above the highest prop height and outside the island's footprint. A follow camera that
  chases the hero into a corner will back into the backdrop; clamp its distance and height
  instead.
- **Stepped shake on impacts.** A shake is an animator bumping the table, so quantise it to
  the pose clock.
- **Locked off for character shots.** If a shot is about a character's motion, do not move
  the camera. A tracking move is a deliberate choice.

## Lens

`assets/lib/lens.js` renders the scene to a float target with depth, then:

1. **Circle of confusion** from depth: `coc = (z - focus) / z * aperture`, signed, clamped.
2. **Bokeh gather**: a golden-angle spiral of about 32 taps whose radius scales with the
   local blur. Each tap is weighted by whether its own blur reaches the centre, which stops
   a sharp foreground bleeding into a blurred background. Highlights are boosted so
   out-of-focus speculars become discs.
3. **Grade**: exposure, ACES tone curve, lift/gamma/gain, a warm highlights and cool shadows
   split, vignette, lateral chromatic aberration growing toward the frame edge, and film
   grain that re-seeds every frame (a sensor, not the animation).

## Settings that look right

The proof's own lens settings, which `applyMood(world, 'stormDusk')` writes:

| Setting | Value | Note |
| --- | --- | --- |
| Focus | On the hero, every frame | `lens.focusOn(camera, heroPos)` |
| Aperture | 1.15 | Larger is shallower |
| Max blur radius | 24 px at 1080p | Scale with resolution |
| Exposure | 1.25 | Night set; the ending lifts it to 1.47 |
| Vignette | 0.6 | |
| Grain | 0.05 | Luminance weighted, stronger in shadows |
| Chromatic aberration | 0.012 | Subtle |

## Focus pulling

Focus is set where the animator wants it and does not drift. A focus pull is a deliberate
move over a second or two, for example from the hero to a far object when a zone changes.
Never let focus follow a noise function.

## Things that break the illusion

- Everything in focus edge to edge.
- A lens flare or bloom that looks like a game engine.
- Motion blur. Stop-motion has no motion blur: each frame is a still.
- A camera that eases with the character's stepped motion.
