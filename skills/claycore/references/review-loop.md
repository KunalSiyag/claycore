# Build and review loop

The loop is: build one piece, look at it against the reference, fix the biggest difference,
repeat. Never fix five things at once; the biggest one is usually hiding the others.

## The loop

1. **Pick one piece.** A material, a light rig, a character, a zone.
2. **Build it.**
3. **Grab a frame** at the real resolution and look at it. Read the image, do not assume.
4. **Compare against the reference** with the checklist in `look.md`. Name the differences
   in order of how much they hurt the illusion.
5. **Fix the biggest one.** Then grab the frame again.
6. **Record it**: piece, round, verdict, next fix. A status table is enough.

## Grabbing frames

Headless Chrome with a real GPU:

```bash
export __NV_PRIME_RENDER_OFFLOAD=1 __GLX_VENDOR_LIBRARY_NAME=nvidia
google-chrome --headless=new --use-angle=gl --enable-gpu --ignore-gpu-blocklist \
  --window-size=1920,1080 --screenshot=out.png URL
```

With Puppeteer you can also run JavaScript before the screenshot, which is how you get a
specific pose, camera position or time. **Write your own hook for this.** There is no
standard `__setPose` in the templates: the capture hooks are the generic set listed in
`references/performance.md` (`__ready`, `__step`, `__input`, `__press`, `__start`,
`__state`, `__audioWav`). For anything else, define the hook in your own `main.js` and call
it from the capture script.

```js
await page.evaluate(() => { window.__start(); window.__input({ moveX: 1 }); window.__step(60); });
await page.screenshot({ path: 'out.png' });
```

**Wait for `window.__ready === true` before evaluating.** A `load` event is not enough: the
scene is built after the module runs.

**Then wait about a second before the screenshot**, unless the capture mode steps the DOM
itself. DOM overlays (a title card, a banner) fade with CSS transitions, which run on
wall-clock time, not on the stepped game clock. Shooting immediately after `__step()` catches
the overlay mid-fade and you will spend a round chasing a "ghost" of the title in your frame.
The `world/` template sets its card opacity from the stepped clock in capture mode, so a
recording has no ghost and no wall-clock dependency.

**Title cards must not be in a recording unless they belong there.** A clip that starts at
the goal should not open on the title. Give the capture hook a way to skip the opening (the
`world/` template's `__cam({ intro: 0 })` does that and hides the card).

For animation, step the app deterministically and grab several frames in a row, then look at
them side by side as a contact sheet. A single still cannot tell you whether the motion is
on twos.

## Long captures lose the WebGL context

Stepping a heavy shader scene for hundreds or thousands of frames in one page can raise
`CONTEXT_LOST_WEBGL`, and every screenshot after that is blank (around 8 KB). It looks like a
rendering bug; it is the browser reclaiming the GPU context.

- For a contact sheet or a frame-by-frame check, **launch a fresh browser per pose or per
  small group of poses**, and step only as far as that pose needs.
- For a long deterministic run, write frames to disk as you go and check that the file sizes
  stay plausible, rather than looking only at the last frame.
- A blank or tiny screenshot after a long run means context loss. Re-run in smaller batches.

## Checking a loop

For a looping shot, do not judge the seam by eye from two frames. Step two full loops,
record every animated value at each pose, and compare loop 1 against loop 2. The seam step
(pose `LOOP-1` to pose 0) must be no larger than the largest single-pose step elsewhere in
the loop. Exclude surface boil, which is keyed to the absolute pose and correctly never
repeats. See `animation.md`.

## What to compare

| Check | How |
| --- | --- |
| Surface | Put your frame next to the reference at the same size. Are the prints the same scale and depth? |
| Materials | Can you name three different materials in the frame without being told? |
| Light | One shadow per object, all in the same direction; a cool key over a dark cool ambient; warm practicals that light what is near them |
| Lens | Is the subject sharp and everything else soft? Is there a vignette and grain? |
| Framing | Is the whole subject in frame? A follow camera that crops the top of a tower is a framing bug, not a style. |
| Motion | 12 poses a second? Anticipation, hold, overshoot? Boil on characters only? |
| Readability | Do the eyes and mouth read at thumbnail size? |
| Frame rate | Measured at the target resolution in the real scene |

## Recording a route

A recording is a scripted run of real play. Time the script before capturing it: step the
game with the same input script, take no screenshots, and print the state once a second.
That dry run takes about 35 seconds for a 56-second trailer, against 8 minutes to capture
it, and it catches the two things a script gets wrong: the goal is reached too early (the
rest of the video is a static ending) or not at all, and the character is stuck against
something.

- **Walk the route, don't beeline to the goal.** The viewer wants to see the set. A route
  that visits the hut, the jetty and the cave before the climb makes a minute of play read as
  a world.
- **Cut the ending short.** The lamp catching, the storm easing and the pull-back are the
  ending; anything after the mood has settled is dead time. If a real-time ending is longer
  than the video can spare, a capture hook may step the game's clock faster for those frames
  (`__timeScale(2)` in the island build: 24 s of easing in 12 s of video). Say so in the
  report, and log sound in video time so it stays in sync (see `performance.md`).
- **Use the real inputs.** Drive the camera nudge through the same key path a player uses,
  not by writing the camera's state, so the recording shows the game as it plays.

### Check the camera never clips

"Never clipping into geometry" is a requirement a still cannot prove. Step the whole route
with no screenshots and, every few frames, read the camera's world position and its distance
to the nearest point of every mesh's bounding box. Report the smallest distance and the
nearest object; it must be well above the near plane. A bounding box is a conservative test
(real surfaces are further away than their boxes), so a pass against boxes is a pass.

On the island build the nearest mesh over a 50-second route was the beam cone at 2.38 units
against a near plane of 0.5, and the camera stayed between 4.0 and 7.8 units above the sea.

## Verdicts

Use plain words: `pass`, `not yet`, `blocked`. A verdict needs evidence: the frame you looked
at, the number you measured.

## Common fixes, in order of how often they are needed

1. Relief too strong: clay reads as rock. Halve the amplitudes.
2. No real shadows: the custom shader is not multiplying by the shadow mask.
3. Set too dark: raise the key and the ambient, not the exposure.
4. Everything in focus: the lens aperture is too small or focus is on the wrong plane.
5. Motion is smooth: something is reading the render clock instead of the pose clock.
6. Boil everywhere: set pieces have `boil` above zero.
7. The character is lost against the ground: raise the character's value and saturation, or
   lower the ground's.
