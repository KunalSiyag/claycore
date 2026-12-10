# Clay motion: the puppet is resculpted every pose

Read this before animating any clay character or soft prop. It replaces the "Squash and
stretch" and "Stepped springs for reactions" advice in `animation.md` for characters.

## The rule
In real claymation, motion is resculpting. Between two exposures an animator pushes the whole
mass into its next shape, so every pose is a new sculpture. What a viewer reads as "clay" is
the shape changing: a crouch that spreads, a take-off pulled into a tapered rope, a landing
that flattens into a puddle and is worked back up, a dent that stays where something hit.
A rigid model with a clay texture, moving along a smooth curve and scaled uniformly for
"squash", reads as a 3D toy no matter how good the texture is. (This is exactly what the
user rejected in the platformer and the minis.)

## What must be true, every frame
1. **Nothing moves between poses.** Not the limbs, and not the puppet's place on the set
   either: hold `root.position` and `root.rotation` for the whole pose, then place it again.
   Driving the root from 60 fps physics while only the limbs step makes the body glide.
2. **Hand placement.** Each pose sits a few millimetres off the ideal spot and turn
   (`0.006` units and `0.025` rad at a 1.15-unit puppet), and the shape is never symmetric
   (`lopside`). Perfect spacing and perfect arcs read as CG.
3. **One lump.** Deform the whole puppet as one field in puppet space after the limbs are
   posed (`assets/lib/clayBody.js`), so coat, head, hat and limbs squash, bend and flatten
   together. Pin the things that are not clay (resin eye beads, wire, cellophane): they ride
   the field at their centre and keep their shape.
4. **Contacts shape the clay.** Feet press prints that stay (no fading pool). A hit leaves a
   dent in the body and in what it hit, healed a little each pose (`heal` 0.05 for a prop
   nobody fixes, 0.16 to 0.25 for a character the animator keeps reworking). The base
   flattens where it meets the ground.
5. **Smears, not blur.** No motion blur. For the fastest single pose, drag the trailing clay
   back along the direction of travel (`smear`) and pull the waist thin.
6. **The camera is stepped too.** A motion-control move is shot frame by frame: update the
   camera at 24 fps, not on every render frame.
7. **Effects are objects.** Dust and crumbs are clay pellets swapped per pose.

## Numbers that worked (the island hero, 1.15 units tall, 12 poses a second)
| Moment | Poses | Shape (`restShape()` fields) |
| --- | --- | --- |
| Crouch before a jump | 2 (input waits for it) | s 0.85 then 0.74 anchored at the feet; flatten 0.25 -> 0.42; bulge 0.11 -> 0.20 at y 0.36; arms back |
| Take-off | 1 | s 1.32 along the velocity, anchored at the feet; smear 0.22; bulge -0.14 (thin waist); arms up |
| Rising | 1 | s 1.18 about the centre; smear 0.1 |
| Apex | while vy in +-1.6 | s 0.97, bulge 0.05, limbs out |
| Falling | until contact | s 1.06 -> 1.30 with fall speed; smear 0.22 above 6.5 units/s; legs reaching, arms up |
| Light landing | 4 | s 0.70, 0.88, 1.06, 0.98; flatten ~0.6 on contact; bulge ~0.2 at y 0.3 |
| Heavy landing (sev > 0.45) | 5, input locked | s 0.58, 0.60, 0.80, 1.07, 0.98; flatten up to 0.9; dents in the hem; leftover flatten 0.35*sev decaying x0.72 per pose |
| Walk | step every 2 poses | contact pose s 0.94 + bulge 0.04 + flatten 0.12; passing s 1.03; weight shift lopside 0.024 toward the standing foot |
| Run | step every pose | contact s 0.90; passing s 1.06; forward bend 0.12 |
| Bump into a soft prop | 4 | front dent 0.03-0.07 deep, s 0.88 toward the contact, top rocks back -0.1, 0.06, -0.02 |
| Idle | - | breathing s 1 +- 0.022 over 12 poses; a small held side-bend re-chosen every 8 poses |

Severity of a landing: `sev = clamp((impactSpeed - 5.2) / 3.6, 0, 1)` with gravity 16 and a
5.6 jump: a normal jump lands light, a jump off a 1-unit ledge lands heavy.

## Walking with planted feet
Keep each foot's world position while it is planted. Each pose, pick the foot furthest behind
and swing it over 2 poses (1 when running) to a point ahead of its hip by
`0.5 * stepLen + speed * swingTime`; lift it with `sin(pi * u)`. Set each leg's angle from the
foot's position relative to the hip (`-asin(dz / legLength)`), so the planted foot cannot
slide. Stamp a print where a foot lands, but only if it went somewhere new (treading on the
spot against a wall must not pile up prints).

## Checking
Capture at one frame per pose and lay the poses out in a strip. For each pose ask: could an
animator have sculpted this on a tabletop? Is the silhouette different from the last pose?
Does anything move between held frames? Does each contact flatten something? Do prints and
dents persist? Compare the same moment before and after side by side.
