# Performance

The look is expensive: a procedural relief shader evaluated three times per fragment (for
the gradient), a shadow map, a depth of field gather and a grade pass. Plan for it.

## Budget

Target 60 fps at 1920x1080 on a mid-range GPU. Measure with the real scene, not an empty one.

The lens stack is a fixed cost of roughly 4 to 6 ms at 1920x1080 on a laptop GPU, on top of
the scene. If you are near the limit, the cheapest saving that does not change the look is
the grade pass; the most expensive single item is usually the clay fragment shader over the
ground, because it covers the most pixels.

## What costs the most

| Cost | Fix |
| --- | --- |
| Clay fragment shader | The relief is sampled three times. Keep the field cheap: two noise octaves, one 3x3 thumbprint neighbourhood. Do not add octaves to fix the look; tune amplitude. |
| Overdraw | Depth of field does not need transparency. Avoid stacked transparent clay. Use cellophane sparingly. |
| Shadow map | 2048 is enough when the frustum is fitted to the visible area. Only the key casts. |
| Draw calls | Merge static geometry that shares a material. A level with 300 separate pebble meshes is 300 draw calls; merged it is one. |
| Depth of field | 32 taps at half-resolution CoC is fine. Lower the tap count before lowering the resolution. |

**When not to merge.** Merging is not free and is not always a win. Do not merge when:

- The pieces animate independently, or animate on the pose clock with different phases.
  Merged geometry cannot step separately, so either the whole group moves or nothing does.
- The pieces have different boil amounts or seeds. Merging shares one material, so one
  `uSeed` and one `uBoilAmount` apply to all of it, and the surface would look copied.
- Frustum culling would help. One merged mesh spanning the whole level is always drawn in
  full; separate meshes outside the view are culled. Merge per zone or per screen, not per
  level.
- The triangle count is small. Below about 150 draw calls, the CPU cost of merging is not
  worth the complexity.

Merge what is genuinely static and identical: pebbles on one path, grass tufts in one
patch, the bricks of one wall.

## Measuring

Three ways to measure frame time, in descending order of how much to trust them:

1. **Pause the game's own loop, render N frames in a tight loop, and force each one to
   finish with a 1-pixel `gl.readPixels`.** This is the real GPU cost and cannot be skewed by
   vsync, the compositor, or the page being throttled. Take the median, p95 and worst.
2. **Wall-clock poses per second.** Run the scene in real time for a few seconds and count
   pose changes. This catches a pose clock that has been slowed by a dt clamp, which a
   frame-time number will not show at all.
3. `requestAnimationFrame` deltas, as a sanity check only. Unreliable in headless Chrome
   with vsync disabled (a 2.9 ms median beside 2600 ms spikes).

**Do not time renders while the app's own loop is still running.** A timed frame then carries
the work of a second frame from the `requestAnimationFrame` callback that ran in between, and
the number is roughly double the truth. Set the app's paused flag first.

Also print `renderer.info.render.calls` and `renderer.info.render.triangles`, and report the
measured number with the resolution and the GPU it was measured on. Do not claim a frame rate
you did not measure.

**Read the scene stats, not the last pass.** `renderer.info` resets on every render call and
the lens does several, so reading it after `world.render()` returns the final fullscreen pass
(1 call, 2 triangles). `world.sceneStats()` disables auto-reset, renders the scene once, and
returns the scene's own calls and triangles.

```js
const { calls, triangles } = world.sceneStats();
```

## Capture

For recording video, do not screen-capture a real-time run. Make the app deterministic and
step it frame by frame at exactly 1/60 s, then grab each frame. That gives a clean 60 fps
video regardless of how fast the machine renders. Set `preserveDrawingBuffer: true` when the
capture uses `canvas.toDataURL` or a screenshot.

For audio, render the same event sequence offline and mux it with ffmpeg.

### Capture hooks

The templates expose a small fixed set of hooks; the game fills in its own state.

| Hook | What it does |
| --- | --- |
| `window.__ready` | `true` once the scene is built. Wait for it before evaluating anything. |
| `window.__step(n)` | Advances `n` frames of exactly 1/60 s. |
| `window.__input(o)` | Sets held input (`moveX`, `moveZ`, `run`, `camL`, `camR`). |
| `window.__press(action)` | Fires one edge-triggered action (`jump`, `start`). |
| `window.__start()` | Leaves the title card. |
| `window.__state()` | Returns whatever the recorder needs. The game defines it. |
| `window.__audioWav(seconds)` | Renders the logged sound offline and returns a WAV. |

### Log sound in video time, not game time

A recorded event's time is the time it must be heard at in the video. If the recorder ever
steps the game's clock faster or slower than 1/60 s per frame (to shorten a long ending, for
instance), game time and video time diverge and every sound after the change lands early or
late. Count captured frames and log `frames * (1/60)`.

The same applies to the music bed: `renderOffline` takes the music marks as video times, and
cross-fades to the next zone at the first bar after the mark. A `2x` ending captured over 12 s
of video needs its mark at the video second the lamp lights, not at the game second.

Seed any randomness **before** the scene is constructed, not inside a capture hook: geometry
created at module load is already built by the time the hook runs.

### Shipping a build that opens from `file://`

Chrome blocks module scripts on `file://` origins, so a normal multi-file production build
cannot be opened by double-clicking `index.html`. Build to one self-contained file with
`vite-plugin-singlefile` (the templates do) and open the result through a `file://` URL in at
least one check.
