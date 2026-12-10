# Sets and props

A set is a small physical thing on a table. Build it like one.

## Layering in depth

A tabletop set has no play plane: the camera looks down at a table, so depth is the
distance from the lens. Everything exists to give the macro lens something to blur.

| Layer | Where | Contents | Boil |
| --- | --- | --- | --- |
| Foreground | Nearest the camera, low and sparse | A grass tuft, a pebble, a cotton ball, a wire, a wave crest | 0 |
| Play area | The table the camera looks at | Ground, path, buildings, props, characters | 0 to 1 |
| Mid set | Several units behind the play area | Hills, headlands, fences, big props | 0 to 0.15 |
| Backdrop | Far behind everything | Painted board, fabric sky, cotton-wool banks | 0 |

Keep the foreground sparse and low so it never hides the action. It should be out of focus
and read as a dark soft shape at the frame edge.

## A world you can walk on

For a 3D world, build the ground as one heightfield mesh from a function `heightAt(x, z)`,
and use that same function for the character's feet. The character then walks on exactly
the surface that is drawn, and there is no collision mesh to keep in step.

- **The mesh and the walk share one function.** A character controller that samples the
  mesh's vertices instead is fine, but never a second, "approximately right" copy of the
  height.
- **Walkability is a predicate, not a wall.** `walkable(x, z)` is false below the waterline
  and inside buildings. Slide along the boundary rather than stopping dead: try the full
  move, then each axis on its own.
- **Carve the path into the height function.** A cliff path is a shelf: within a half-width
  of the path polyline the ground takes the path's height, and blends back to the cliff
  outside it. The ramp and the cliff face come from the same function, so the ramp never
  floats or cuts through.
- **Tint the ground per vertex.** One clay material with `tint: true` and an `aTint`
  attribute gives rock on steep ground, grass on the flats, a paler path and a wet band at
  the waterline, without a second mesh or a texture.
- **Things that are not ground** (a jetty deck, a bridge, a pier) are flat rectangles the
  controller tests for, on top of the heightfield. The character stands at the deck's height
  there, and the walk is a different sound.
- **Solid props are circles, and the list that blocks is not the list that draws.** A boulder
  is `{ x, z, r }` in `walkable()`. When a prop is built by one builder and blocked by
  another (a cave's rocks, drawn with the cave, blocked with the shore boulders), keep the two
  lists apart. A shared list makes the shore builder draw the cave's rocks a second time,
  larger and in the wrong material, and the mistake is invisible until someone looks at the
  cave: the character still walks round exactly the right circles.

## Mixed materials

A set made only of clay reads as one plastic. Mix at least three of these:

| Material | Use it for | Builder |
| --- | --- | --- |
| Plasticine | Ground, characters, props, rocks | `makeClay` |
| Felt | Hills, leaves, moss, grass mats | `makeFelt` |
| Corrugated cardboard | Cave walls, boxes, platforms, cut-out shapes | `makeCardboard` |
| Cotton wool | Clouds, smoke, storm banks, snow | `makeCotton` |
| Cellophane | Water, rain, windows, ice | `makeCellophane` |
| Wire | Fences, legs, antennae, hanging things, stems | `makeWire` |
| Painted board | Sky backdrop, distant hills, sun | `makePainted` |

Name materials by what they are, not what they imitate: "cotton wool", not "cloud";
"corrugated cardboard", not "cave wall". The audience sees the material.

## Ground

A long slab of clay with visible thumbprints, slightly uneven on top, with a second colour
marbled in. Add a path of flattened pebbles or a pressed-in seam to break the length. The
ground is the largest clay surface in frame, so its relief scale sets the scale of everything
else: prints should be about the size of the hero's thumb relative to the hero.

## Platforms

Make platforms out of objects that could be on a table: a cardboard box lid, a stack of
books, a wooden clothes-peg, a spool, a matchbox, a biscuit. A floating slab of clay is the
CG giveaway.

## Props

- Mushrooms: red clay cap, white clay stalk, white clay spots pressed on.
- Coins: small brown clay discs stacked, or brass buttons.
- Springs: a mushroom with a coil of wire, or a clothes-peg with a rubber band.
- Breakables: a cardboard wall with a visible cut line, or a stack of boxes.
- Checkpoints: a little flag on a wire, or a thimble on a stick.

## Floating props need an armature

A prop that lifts off the set and moves on its own (a teapot pouring, a lid rising, a hat
taking off, a creature flying) is the hardest thing in a miniature shot to make believable,
because on a real set it *cannot* float. Stop-motion solves it with a rig, and the rig is
usually visible. Do the same.

- **Bent wire from the table.** Run a wire from a small clay foot on the set, up and over, to
  the prop. Pose the wire on twos along with the prop. Thin wire reads as a real rig and
  disappears against a busy background; a thick one becomes a part of the set.
- **A ball joint** where the wire meets the prop, so the prop can rotate without the wire
  looking bent out of shape. A brass bead or a blob of clay works.
- **Keep the wire behind the prop** from the camera's point of view, or at least to the side,
  so it does not cross the prop's face.
- **One rig per moving prop.** Two props on one wire read as a mobile.

The same rule applies to effects that would be "held" on a real shoot: steam is cotton on a
wire, rain is cellophane on threads, a flying creature has a wire in its back. Showing the
support is not a failure of the illusion; it is the evidence that the thing was really there.

## Backdrop

A painted board with visible brush strokes, or a fabric sky with a seam. At night the board
is self-lit (`makePainted({ selfLit: 1 })`), because it shows its paint, not the set's key
and ambient; without it the sky goes black under a dark mood. A brighter band low on the
board, falling off upward, is what a lit backdrop looks like. Clouds are cotton wool balls
clustered, not spheres.

## Weather

- **Rain** is cellophane strands: thin boxes in one merged mesh, re-posed every pose. Each
  strand falls a whole number of times per loop so the loop closes. Stopping the rain is a
  draw-range cut in steps (take strands off the set a few at a time), not a fade.
- **Sea** is a crinkled cellophane sheet with the vertices re-posed on twos, plus swept clay
  wave strips that pinch to nothing between crests, with cotton wool on the crests. The
  whitecaps are re-touched every pose.
- **Wind** is what moves the clouds, the vane and the boat. It does not need its own object.

## Zone changes

Change the mood by changing materials and light, not by changing the renderer:

| Zone | Materials | Light |
| --- | --- | --- |
| Meadow | Clay ground, felt hills, cotton clouds, painted sky | Warm key, bright |
| Cave | Cardboard walls, wire, cellophane water | Dimmer key, stronger rim |
| Storm | Cotton wool banks, cellophane rain, dark painted sky | Cool key, strong rim, flashes |

Blend the light over a second or more as the camera crosses the boundary. The transition
should feel like a dimmer being turned, not a cut.

## Scale cues

- Lint and dust are small. A giant fleck reads as a bug.
- Thumbprints are the size of a thumb relative to the hero. On a wide shot they should still
  be visible, which means the hero is small relative to a real thumb: the set is miniature.
- Add one or two recognisable real objects (a clothes-peg, a thimble, a button, a matchstick)
  to anchor the scale.
