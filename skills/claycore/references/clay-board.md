# Clay board art: plasticine pictures made on a white board

Read this when the brief is a clay picture rather than a clay set: sand-art style, built on a
flat white board and filmed from above while it is made. The engine is in
`assets/lib/clayboard/`. `assets/templates/board/` is a ready project with the engine in
`src/board/`, two worked pieces in `src/pieces/` ("Sand fort", "Clay in a bottle") and capture
tools (`tools/shot.mjs` for a still, `tools/film.mjs` for the making and a live ending).

## What the craft is
Plasticine painting: clay pushed onto a board with the thumb, coloured area by area, then
detailed with rolled noodles, pressed lumps, little balls and a modelling tool. The look
comes from the hand marks, not from the drawing:
- **Smears** are the base. A lump is pressed down and dragged, so it is thick where it starts
  and thins out into streaks and dry breaks where the clay runs out. Rows of short smears
  cover an area. Colours mix where one is smeared over another, so gradients (sky, sea, wet
  sand) are made by changing colour row by row.
- **Thumb smoothing.** Big solid shapes (walls, bodies) are smeared and then worked smooth,
  keeping only a hint of the streaks. Skipping this makes them read as noise.
- **Pressed lumps (slabs)** are small solid shapes: a ball set down, then thumbed flat into
  shape with a fingerprint on top. Clouds, the sun, flags, crenellations, a cork.
- **Ropes** are rolled noodles laid along a line: waves, outlines, poles, handles, spirals for
  shells. They stand proud and cast a thin shadow.
- **Balls** are dots: foam, grains, flower centres.
- **Tool work** is carving grooves (bricks, planks) that push up lips, and pokes (sand
  texture, cork holes).
- **Order**: background first (sky, sea, ground), then the big subject, smoothing, then
  details on top, then texture. In a container piece (sand bottle) the container outline
  goes down first and the layers fill it.
- Leave the board showing round the picture and let edges stay ragged. Leftover balls of
  colour and test smears beside the picture make it read as a real worktable.

## The engine
- `Field`: a height map (cm of clay) and colour map over the whole board, about 0.23 mm a
  texel. Every op writes into it on the CPU.
- `ops.js`: `smear`, `slab`, `rope`, `balls`, `carve`, `pokes`, `smoothArea`, and shapes as
  signed distances (`circle`, `ellipse`, `rrect`, `poly`, `union`, `inter`, `minus`).
- `kit.js`: `fill` turns an area plus a colour function into rows of smears; `bricks`,
  `stipple`, `sprinkle`, path helpers.
- `board.js`: renders the field: displaced geometry, normals from the height map, a raking
  key light at about 36 degrees with heightfield self-shadow, contact occlusion, a waxy clay
  sheen with light bleeding past the terminator, thin smears showing the white board through,
  and a glossy melamine board in an aluminium frame on a wooden table.
- `player.js`: plays a piece one pose at a time (12 a second). A multi-pose op is redrawn
  from a snapshot each pose, so a rope can be seen being laid. Ops between
  `{ mark: 'liveStart' }` and `{ mark: 'liveEnd' }` are re-made every pose after the piece is
  finished (waves re-laid, foam sliding), without disturbing what was made on top of them.

## Filming
Overhead rig, locked off while the piece is made: one frame per pose, played at 15 to 20
poses a second for a time-lapse feel. Then the finished piece is kept alive while a
motion-control move takes the camera down to a raking close-up, where the relief reads.

## Mistakes to avoid
- Round stroke caps with a raised rim on every smear: hundreds of identical "C" marks. Let
  both ends feather, with a ragged edge.
- Strokes that overlap too little: white rectangles of board between them.
- A new shape smeared thinly over existing clay mixes with it and looks transparent: things
  that sit on top (a castle over the sea) need opaque clay (`mix` near 0).
- Tool texture on everything: keep pokes and grains off the subject.
