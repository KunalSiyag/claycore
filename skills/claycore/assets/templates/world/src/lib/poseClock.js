// poseClock.js
// The stop-motion clock. Everything that is "animated by hand" is quantised to
// 12 poses a second (on twos at 24 fps). The camera and the lights are NOT
// quantised: they run on the smooth 60 fps render clock, like a motion-control rig.

export const POSE_FPS = 12;

export class PoseClock {
  constructor() {
    this.t = 0;           // smooth render time (s)
    this.pose = 0;        // integer pose index
    this.poseT = 0;       // seconds since the pose started
    this.poseFrac = 0;    // 0..1 inside the pose
    this.frame = 0;       // render frame counter
    this.dt = 0;
    this.started = false;
  }

  /**
   * Advance. dt in seconds.
   *
   * Time accumulates; the pose is quantised with a small bias so that a frame
   * landing exactly on a pose boundary (60 fps at 12 poses/s: every 5th frame)
   * belongs to the new pose rather than flickering between the two.
   *
   * An earlier version derived time as `frame * dt`, which is exact only while
   * dt never changes. On a machine that drops a frame, dt for that frame is
   * larger, and `frame * dt` jumps: time runs backwards or forwards by however
   * many frames the dt change represents. Accumulating avoids that, and the
   * 1e-6 bias replaces the frame counting that was there to stop float drift
   * from making a pose 4 or 6 frames long instead of 5.
   */
  tick(dt) {
    this.dt = dt;
    this.frame++;
    this.t += dt;
    const p = Math.floor(this.t * POSE_FPS + 1e-6);
    this.pose = p;
    this.poseT = Math.max(0, this.t - p / POSE_FPS);
    this.poseFrac = this.poseT * POSE_FPS;
    this.started = true;
  }

  /** Set the time directly, in seconds. Use after a seek or a loop wrap. */
  seek(seconds) {
    this.t = seconds;
    this.pose = Math.floor(seconds * POSE_FPS + 1e-6);
    this.poseT = Math.max(0, seconds - this.pose / POSE_FPS);
    this.poseFrac = this.poseT * POSE_FPS;
  }

  /** Seconds on the pose clock (for boil drift inside a pose). */
  get poseSeconds() { return this.t; }

  /** Has the pose changed since the last call? */
  poseChanged(lastPose) { return this.pose !== lastPose; }
}

/** Quantise a smooth 0..1 phase to the pose clock. */
export function quantise(t, clock) {
  return Math.floor(t * POSE_FPS) / POSE_FPS;
}

/**
 * Stepped sampler: evaluate fn at the pose time rather than the render time.
 * Use for anything an animator would have posed by hand.
 */
export function onTwos(clock, fn) {
  const t = clock.pose / POSE_FPS;
  return fn(t);
}

/**
 * Hand-placed timing curve. Given a normalised phase 0..1 and a table of
 * [time, value] pairs, returns the value with NO easing between pairs unless a
 * pair asks for it: this is what gives stop-motion its snap, holds and overshoot.
 *
 * Each pair: { t, v, hold } where `hold: true` means "hold the previous value
 * until here". The default interpolation is linear between key poses, which is
 * how an animator spaces a move: equal steps, no tween curve.
 */
export function poseTrack(keys, phase) {
  if (phase <= keys[0].t) return keys[0].v;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    if (phase <= b.t) {
      if (b.hold) return a.v;
      const u = (phase - a.t) / Math.max(1e-6, b.t - a.t);
      return a.v + (b.v - a.v) * u;
    }
  }
  return keys[keys.length - 1].v;
}

/**
 * A stepped spring: value snaps toward a target on each pose, with overshoot.
 * This is the "hand-placed" feel for reactive motion (landing squash, eye
 * darts, a creature's recoil). It updates only when the pose changes.
 *
 * The step is sub-divided so the spring is stable at 12 Hz. A single
 * semi-implicit Euler step of 1/12 s diverges for any freq above about 1.9 Hz
 * (freq 2.6, damp 0.75 gave -0.26, 0.49, -1.21, 2.80, -6.57, 15.4...), and
 * what reached the screen was a sign-flipping jitter clamped at the call site
 * rather than a squash. Eight sub-steps per pose keep every spring in the
 * library stable.
 */
export class StepSpring {
  constructor(freq = 3.0, damp = 0.45, value = 0) {
    this.x = value; this.v = 0; this.target = value;
    this.freq = freq; this.damp = damp;
    this._lastPose = -1;
  }
  update(clock) {
    if (clock.pose === this._lastPose) return this.x;
    this._lastPose = clock.pose;
    const SUB = 8;
    const dt = 1 / POSE_FPS / SUB;
    const w = this.freq * Math.PI * 2;
    for (let i = 0; i < SUB; i++) {
      const a = -w * w * (this.x - this.target) - 2 * this.damp * w * this.v;
      this.v += a * dt;
      this.x += this.v * dt;
    }
    return this.x;
  }
  kick(v) { this.v += v; }
  snap(x) { this.x = x; this.v = 0; this.target = x; this._lastPose = -1; }
}

/** A stepped random: re-rolls a value on each pose, used for boil and jitter. */
export function poseRand(clock, channel = 0) {
  return hash2(clock.pose, channel);
}

/** Integer hash of two values to 0..1. */
function hash2(a, b) {
  let n = Math.imul((a | 0) + 1, 374761393) ^ Math.imul((b | 0) + 7, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Stepped noise in [-1,1] that changes every pose. */
export function poseNoise(clock, channel = 0) {
  return poseRand(clock, channel) * 2 - 1;
}

/**
 * Stepped noise that changes every `hold` poses and holds in between.
 * Use for blinks, eye darts and camera shake: things an animator would hold
 * for a few frames rather than re-roll on every single pose.
 */
export function poseNoiseHold(clock, channel = 0, hold = 2) {
  const h = Math.max(1, Math.floor(hold));
  // Hash the HELD INDEX, not an offset of the channel: adding a multiple of
  // the channel to the pose still re-rolls on every pose.
  return hash2(Math.floor(clock.pose / h), channel + 7919 * h) * 2 - 1;
}
