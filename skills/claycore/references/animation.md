# Animation: on twos, and boil

## The two clocks

| Clock | Rate | Drives |
| --- | --- | --- |
| Pose clock | 12 poses a second | Everything an animator poses by hand: characters, creatures, props, effects, shake |
| Render clock | 60 fps, smooth | Camera, lights, root position of a moving object, water |

The contrast between the two is the strongest cue that a shot is stop-motion. If the camera
steps with the characters it looks like a low frame rate. If the characters glide at 60 fps it
looks like CG.

```js
import { PoseClock } from './lib/poseClock.js';
const clock = new PoseClock();
clock.tick(dt);            // every frame
clock.pose                 // integer, 12 per second
clock.t                    // smooth seconds
```

Anything that reads `clock.pose` and holds its value between poses is on twos.

## Timing rules

These are the timings to start from. They come from real stop-motion practice and from the
motion references in `references/reference-models.md`.

| Motion | Poses | Notes |
| --- | --- | --- |
| Walk cycle | 8 poses per cycle (0.67 s) | contact, down, passing, up, then mirrored |
| Run cycle | 6 poses per cycle (0.5 s) | longer stride, 12 degree forward lean, 10% bob |
| Jump anticipation | 2 poses | only when starting from standing still |
| Jump launch | 1 pose | stretch to about 1.2 tall, 0.85 wide |
| Landing squash | 3 poses | flat (0.55 tall, 1.35 wide), over-rebound (1.12 tall, 0.92 wide), settle |
| Idle breathing | 4 poses per breath | 6% height change |
| Blink | 1 pose closed, 1 pose half | every 3 to 6 seconds, irregular |
| Mouth swap | 1 pose | a swap, never a morph |
| Hold on an extreme | 1 to 2 poses | holds are what make motion read as hand-placed |

## Spacing, not easing

A tween eases in and out. An animator spaces poses. Use linear steps between key poses and
put the character of the motion in *where* the keys are: a long hold, a one-pose snap, an
overshoot, a settle.

```js
import { poseTrack } from './lib/poseClock.js';
// t: 0..1 within the move. hold: true means "hold the previous value until here".
const keys = [
  { t: 0.00, v: 0.0 },
  { t: 0.17, v: 1.0 },            // anticipation: 2 poses
  { t: 0.25, v: 1.0, hold: true },// hold the crouch
  { t: 0.33, v: -0.6 },           // launch: 1 pose, overshoot
  { t: 0.50, v: 0.0 },
];
const v = poseTrack(keys, t);
```

## Stepped springs for reactions

For anything reactive (a landing, a recoil, eyes darting), use a spring that only integrates
when the pose changes. It gives overshoot and settle with the stepped feel.

```js
import { StepSpring } from './lib/poseClock.js';
const squash = new StepSpring(3.2, 0.42, 1);   // freq, damping, start value
squash.kick(-6);                              // land: push it down
const s = squash.update(clock);               // stepped: integrates once per pose
```

## Squash and stretch

> Superseded for characters and soft props by `clay-motion.md`: a uniform scale of a rigid
> model is not clay squash. Use `clayBody.js`, which bends, bulges, flattens and dents the
> whole puppet. The volume rule below still holds inside it.

Always preserve volume: if the height scales by `sy`, scale both other axes by
`1 / sqrt(sy)`. The `squash` helper does this.

## Boil

Boil is the surface re-seeding on each pose, as if the animator re-touched the clay. It is a
material property driven by the pose index, not a noise animation:

- handled every pose: `boil: 1.0`
- nudged now and then: `boil: 0.1` to `0.3`
- never touched: `boil: 0.0`

A subtle drift inside a pose (a few thousandths of a unit) reads as clay settling. Do not
exceed that; a surface that crawls at 60 fps reads as noise.

## Replacement mouths

Build a small library of mouth meshes (smile, open, frown, big open, "o") and swap which one
is visible on a pose. Never morph or scale between them. The pop between shapes is the look.

## Stepped randomness

For jitter, eye darts and irregular blinks, use `poseNoise(clock, channel)` which re-rolls
per pose, or `poseNoiseHold(clock, channel, n)` which holds for n poses. A different channel
gives an independent stream.

**These are keyed to the absolute pose index, so they do not loop.** Any jitter built on them
is not periodic, and a looping shot will show a jump at the seam. For a loop, hash the loop
pose instead:

```js
// loopPose runs 0..LOOP_POSES-1. hash to 0..1, deterministic, and periodic.
const loopRand = (loopPose, channel) => {
  const s = Math.sin(loopPose * 127.1 + channel * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
```

## Making a shot loop

A looping shot (a turntable, a held scene, an idle vignette) has to close exactly, and there
are two rules that make it close.

**1. Pick a loop length that is a whole number of seconds.** At 12 poses a second, a loop of
`L` seconds is `12 * L` poses. 8 seconds is 96 poses. A loop that is not a whole number of
seconds lands mid-pose at the seam and the last frame is short.

**2. Derive every animated value as a pure function of the loop pose.** Do not integrate
state across poses. Anything that accumulates (a particle that advances each pose, a spring
that keeps ringing) will not return to where it started, however carefully you choose the
length.

The technique for a repeating effect such as steam or a drip is an **age wheel**: give each
puff a fixed phase offset, and compute its whole life from where it is in the loop.

```js
const LOOP = 96;                              // poses in the loop
const puffs = [...Array(7)].map((_, i) => ({ phase: i * LOOP / 7, drift: loopRand(i, 3) }));
for (const p of puffs) {
  const age = ((loopPose - p.phase) % LOOP + LOOP) % LOOP / LOOP;   // 0..1, wraps cleanly
  p.mesh.position.y = base + age * rise;
  p.mesh.scale.setScalar(Math.sin(age * Math.PI) * 0.5);           // born and dies inside the loop
}
```

Because `age` is a pure function of the loop pose, pose `n` and pose `n + LOOP` give
identical values. Verify it rather than trusting it: step the shot two full loops, record
every animated value at each pose, and assert that loop 1 and loop 2 match to within
floating-point noise. A seam difference of more than the largest single-pose step elsewhere
in the loop is a visible jump.

**Surface boil is deliberately exempt.** It is keyed to the absolute pose and never repeats,
which is correct: a real shot's boil would not repeat either. Exclude it from the loop check.

## The pose clock at low frame rates

`clock.tick(dt)` advances by wall-clock `dt`, so 12 poses a second holds whatever the render
rate, as long as the loop hands the clock the real `dt`. A loop that clamps `dt` too tightly
breaks that silently. The shipped templates use loose caps for this reason:

| Template | Loop | Cap |
| --- | --- | --- |
| `world`, `tabletop` | wall-clock `dt` into an accumulator, up to 6 fixed steps a frame | `dt` 0.1 s |
| `scene` | wall-clock `dt`, one step a frame | `dt` 0.25 s |
| `game` (side-scroller, daylight) | accumulator, at most 3 fixed steps a frame | `dt` 0.05 s |

The `game` template still carries the old tight clamp: below about 20 fps its animation slows
to 6 poses a second and nothing on screen says so. The three newer templates use loose caps.
If you write your own loop, keep the cap loose (0.1 s to 0.25 s) and measure the pose rate over
a few seconds of wall-clock time rather than assuming it: `poses / elapsed seconds` should be
12, and 11.9 to 12.1 is a pass.
