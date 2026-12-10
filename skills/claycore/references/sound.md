# Sound

No audio files. Everything is synthesised with the Web Audio API.

## The palette

A handmade world sounds like a table: soft thuds, paper rustles, plucked strings, a toy
glockenspiel, a music box, a reed. Avoid synthesiser leads, sub bass and anything with a
long clean tail.

| Voice | How | Use |
| --- | --- | --- |
| Thump | Sine with a fast downward pitch sweep | Landings, stomps, body hits |
| Noise hit | Filtered white noise with a filter sweep | Rustle, puff, smash, footsteps |
| Pluck | Triangle plus a quiet octave, lowpass that closes over the note | Lead, chords |
| Bell | Sine plus a detuned third partial that decays fast | Coins, checkpoints, music box |
| Reed | Sawtooth through a resonant lowpass | Bass, boss, hurt |

### Material and game-verb voices

`Audio.sfx` has two groups. The platformer set (`jump`, `land`, `dash`, `coin`, `hurt`,
`stomp`, `spring`, `smash`, `step`, `checkpoint`, `bossHit`, `bossDown`, `uiStart`, `uiEnd`,
`thunder`, `puff`) and a neutral set for any world or tabletop game. Reach for the neutral
set first; mapping a putt onto `stomp` makes every game sound like the same platformer.

| Voice | Sounds like | Use |
| --- | --- | --- |
| `tap` | A finger on a table | Light contact, a button, a card |
| `knock` | Wood | A ball on a rail, a mallet, a door |
| `splash` | Water | A float, a stone in a pond, a boat |
| `click` | A ratchet | A reel, a latch, a switch |
| `creak` | A hinge or rope | A swinging thing, a moored boat |
| `flutter` | Paper wings | A moth, a flag, a page |
| `whoosh` | Air | A swing, a wind gust |
| `lamp` | A match catching, then a low hum | A lantern lit, a lamp relit |
| `gust` | Wind across the table | Weather |
| `rain` | A short burst of drops | Weather |

`audio.ambience(level, storm)` is a looping weather bed (wind, rain, low rumble) whose level
and storminess can be changed while it plays. Use it under a storm set and ease it down as
the weather clears.

## Rules

- **Keep it soft.** Peaks around 0.3 to 0.7 for effects, music RMS around 0.05. A compressor
  on the master bus stops clipping when many things happen at once.
- **Footsteps are the quietest thing** but must not be inaudible: peak about 0.1.
- **Pitch every repetition.** Vary the pitch of footsteps and coins slightly so they do not
  sound like a machine.
- **Music sits on the animation grid.** Schedule notes on a 12 per second grid (sixteenth
  notes at 112 bpm are close to that) so the music and the twos feel like one thing.
- **One mood per zone.** Change instrumentation and tempo rather than melody: plucked and
  bouncy for a meadow, bells and a slow drip for a cave, driving plucks and noise for a
  storm.
- **Resume the context on a user gesture.** Browsers start audio suspended.

## Checking audio without ears

Render offline and measure. This is a real check, not a guess:

```js
const c = new OfflineAudioContext(2, 44100 * 1.2, 44100);
// build the same graph, then:
const buf = await c.startRendering();
const d = buf.getChannelData(0);
let peak = 0, sum = 0;
for (let i = 0; i < d.length; i++) { peak = Math.max(peak, Math.abs(d[i])); sum += d[i] * d[i]; }
```

For every effect and every music bed, check: not silent (peak above 0.01), not clipping
(peak below 0.95), and in a sensible range relative to the others. A WAV from the offline
render can be analysed with `ffmpeg -i x.wav -af volumedetect -f null -`.

### If the audio is going into a video, measure the ENCODED file

A render that peaks at 0.94 is clean as a WAV and still clips after AAC. A lossy encoder
overshoots a hard transient (a stomp, a smash) by roughly 10%, so the file that ships is
what has to be measured, not the render:

```bash
ffmpeg -v error -i shipped.mp4 -f f32le -ac 2 -ar 48000 - \
  | python3 -c "import sys,numpy as np; a=np.frombuffer(sys.stdin.buffer.read(),dtype=np.float32); print('peak',abs(a).max(),'clipped',int((abs(a)>=0.999).sum()))"
```

The library's `Audio._ceiling()` leaves room for this: it is linear to 0.55 and knees to a
maximum of 0.727, so an encoded file peaks around 0.80 to 0.88. Four ceilings were tried
against the decoded file, not the render: 0.97 (render clean, trailer still clipped 8
samples), 0.881 (trailer clean, one clip still had a sample at 0.9991), 0.792 (clean on the
first clip set, but a re-cut clip's dash transient overshot to 1.0093), and 0.727 (clean
everywhere).

**The overshoot is not a fixed 10%.** The 0.792 ceiling assumed roughly 10% and lasted until a
different clip produced a 27% overshoot on a single sample: 1.0093 / 0.792 = 1.27. Pick the
ceiling from the worst overshoot you have measured, with margin, and re-measure the encoded
file whenever the content changes. A new clip is new content.

If you raise the ceiling for a louder mix, re-measure the encoded file.

## Wiring

- Effects fire from game events, not from frame polling.
- Music switches at the next bar, not mid-bar.
- Mute toggles the master gain, never the context.
- **Log music calls for the offline render.** `audio.music(zone)` and `audio.ambience(...)`
  are logged with their simulation time, and `audio.renderOffline({ musicEvents,
  ambienceEvents })` replays them. A recorder that passes `musicEvents: []` produces a video
  with effects and no music bed.
