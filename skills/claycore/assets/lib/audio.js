// audio.js
// All sound is synthesised with the Web Audio API: no audio files.
//
// The palette is deliberately "handmade world": soft thuds and paper rustles,
// plucked strings, a toy glockenspiel, a kazoo-ish reed, a music box. Notes are
// scheduled on a 12 per second grid so the music sits with the animation on
// twos rather than floating against it.

const POSE = 1 / 12;

function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

// Scales and patterns per zone. Each track is a list of bars; each bar is a
// list of [stepIndex (in 12ths of a beat), midiNote, lengthInSteps, velocity].
export const TRACKS = {
  title: {
    bpm: 96, swing: 0.0,
    bass: [0, 4, 7, 12],
    chords: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]],
    lead: [
      [[0, 76, 3, 0.9], [4, 79, 3, 0.8], [8, 84, 4, 0.9]],
      [[0, 81, 3, 0.9], [4, 77, 3, 0.8], [8, 72, 4, 0.9]],
      [[0, 74, 3, 0.9], [4, 79, 3, 0.8], [8, 83, 4, 0.9]],
      [[0, 84, 6, 0.9], [8, 79, 4, 0.8]],
    ],
    drums: 'soft',
  },
  // The opening zone: a slow 6/8-feeling sea tune in D minor, written for this
  // game. Low and rolling, so the waves and the beam carry the scene and the
  // music does not fight them.
  // The storm-dusk island: low, slow and minor, so the waves and the beam carry the scene.
  dusk: {
    bpm: 84, swing: 0.05,
    bass: [0, 7, 5, 7],
    chords: [[50, 53, 57], [48, 53, 57], [55, 58, 62], [57, 60, 64]],
    lead: [
      [[0, 74, 4, 0.7], [4, 77, 2, 0.5], [6, 81, 4, 0.7], [10, 77, 2, 0.5]],
      [[0, 75, 4, 0.7], [4, 72, 2, 0.5], [6, 69, 4, 0.7], [10, 72, 2, 0.5]],
      [[0, 74, 2, 0.6], [2, 77, 2, 0.6], [4, 82, 4, 0.7], [8, 79, 4, 0.6]],
      [[0, 76, 6, 0.7], [6, 73, 2, 0.5], [8, 69, 4, 0.6]],
    ],
    drums: 'soft',
  },
  // The ending once the lamp is lit: the same tempo, major, and an octave of bells.
  dawn: {
    bpm: 84, swing: 0.05,
    bass: [0, 7, 4, 7],
    chords: [[50, 54, 57], [55, 59, 62], [57, 61, 64], [50, 54, 57]],
    lead: [
      [[0, 74, 2, 0.8], [2, 78, 2, 0.7], [4, 81, 4, 0.8], [8, 86, 6, 0.9]],
      [[0, 83, 2, 0.8], [2, 79, 2, 0.7], [4, 74, 4, 0.8], [8, 79, 6, 0.9]],
      [[0, 81, 2, 0.8], [2, 85, 2, 0.7], [4, 88, 4, 0.8], [8, 85, 6, 0.9]],
      [[0, 86, 10, 0.9]],
    ],
    drums: 'skitter',
  },
  coast: {
    bpm: 92, swing: 0.06,
    bass: [0, 7, 5, 7],
    chords: [[50, 53, 57], [48, 53, 57], [55, 58, 62], [57, 60, 64]],
    lead: [
      [[0, 74, 4, 0.8], [4, 77, 2, 0.6], [6, 81, 4, 0.8], [10, 77, 2, 0.6]],
      [[0, 75, 4, 0.8], [4, 72, 2, 0.6], [6, 69, 4, 0.8], [10, 72, 2, 0.6]],
      [[0, 74, 2, 0.7], [2, 77, 2, 0.7], [4, 82, 4, 0.8], [8, 79, 4, 0.7]],
      [[0, 76, 6, 0.8], [6, 73, 2, 0.6], [8, 69, 4, 0.7]],
    ],
    drums: 'soft',
  },
  meadow: {
    bpm: 112, swing: 0.12,
    bass: [0, 7, 4, 7],
    chords: [[60, 64, 67], [67, 71, 74], [69, 72, 76], [67, 71, 74]],
    lead: [
      [[0, 72, 2, 0.9], [3, 76, 2, 0.8], [6, 79, 3, 0.9], [10, 76, 2, 0.7]],
      [[0, 74, 2, 0.9], [3, 79, 2, 0.8], [6, 83, 3, 0.9], [10, 79, 2, 0.7]],
      [[0, 76, 2, 0.9], [3, 81, 2, 0.8], [6, 84, 3, 0.9], [10, 81, 2, 0.7]],
      [[0, 83, 2, 0.9], [3, 79, 2, 0.8], [6, 74, 2, 0.8], [8, 72, 4, 0.9]],
    ],
    drums: 'skitter',
  },
  cave: {
    bpm: 84, swing: 0.0,
    bass: [0, 3, 7, 3],
    chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]],
    lead: [
      [[0, 69, 4, 0.8], [6, 72, 2, 0.6], [8, 76, 4, 0.8]],
      [[0, 77, 4, 0.8], [6, 72, 2, 0.6], [8, 69, 4, 0.8]],
      [[0, 67, 4, 0.8], [6, 71, 2, 0.6], [8, 74, 4, 0.8]],
      [[0, 76, 6, 0.8], [8, 71, 4, 0.7]],
    ],
    drums: 'drip',
  },
  storm: {
    bpm: 128, swing: 0.0,
    bass: [0, 0, 3, 5],
    chords: [[62, 65, 69], [58, 62, 65], [60, 64, 67], [57, 61, 64]],
    lead: [
      [[0, 74, 2, 0.9], [2, 77, 2, 0.8], [4, 81, 2, 0.9], [6, 77, 2, 0.7], [8, 82, 4, 0.9]],
      [[0, 77, 2, 0.9], [2, 74, 2, 0.8], [4, 70, 2, 0.9], [6, 74, 2, 0.7], [8, 77, 4, 0.9]],
      [[0, 79, 2, 0.9], [2, 76, 2, 0.8], [4, 72, 2, 0.9], [6, 76, 2, 0.7], [8, 79, 4, 0.9]],
      [[0, 81, 3, 0.9], [4, 76, 3, 0.8], [8, 73, 4, 0.9]],
    ],
    drums: 'storm',
  },
  boss: {
    bpm: 140, swing: 0.0,
    bass: [0, 0, 1, 0],
    chords: [[62, 65, 69], [63, 67, 70], [62, 65, 69], [58, 61, 65]],
    lead: [
      [[0, 74, 1, 1.0], [2, 77, 1, 0.9], [4, 81, 2, 1.0], [8, 82, 2, 0.9], [10, 81, 2, 0.9]],
      [[0, 75, 1, 1.0], [2, 79, 1, 0.9], [4, 82, 2, 1.0], [8, 84, 4, 1.0]],
      [[0, 74, 1, 1.0], [2, 77, 1, 0.9], [4, 81, 2, 1.0], [8, 82, 2, 0.9], [10, 81, 2, 0.9]],
      [[0, 79, 2, 1.0], [4, 75, 2, 0.9], [8, 70, 4, 1.0]],
    ],
    drums: 'storm',
  },
  end: {
    bpm: 92, swing: 0.0,
    bass: [0, 4, 7, 12],
    chords: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]],
    lead: [
      [[0, 72, 2, 0.9], [2, 76, 2, 0.8], [4, 79, 2, 0.9], [6, 84, 6, 1.0]],
      [[0, 81, 2, 0.9], [2, 77, 2, 0.8], [4, 72, 2, 0.9], [6, 77, 6, 1.0]],
      [[0, 74, 2, 0.9], [2, 79, 2, 0.8], [4, 83, 2, 0.9], [6, 86, 6, 1.0]],
      [[0, 84, 12, 1.0]],
    ],
    drums: 'soft',
  },
};

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.muted = false;
    this.zone = 'off';
    this._bar = 0;
    this._step = 0;
    this._nextTime = 0;
    this._timer = null;
    this._noise = null;
    this.volume = 0.8;
  }

  /** The soft ceiling curve: linear up to 0.55, then a smooth knee that tops out
   *  at 0.55 + 0.18*tanh(2.5) = 0.727. Nothing reaches full scale, so a stack of
   *  transients never clips.
   *
   *  The ceiling is set by the encoder, not by the render. Four ceilings were
   *  tried, each measured on the DECODED file rather than the rendered WAV:
   *
   *  - 0.97: the render peaked at 0.942 and was clean, but AAC still clipped 8
   *    samples in a 55 s trailer, all on a stomp.
   *  - 0.881: the trailer came out clean at a decoded peak of 0.9034, but one of
   *    the six clips still had a single sample at 0.9991.
   *  - 0.792: clean on the old clip set, but when the clips were re-cut with the
   *    Lighthouse Coast opening, clip 03's dash transient overshot to 1.0093:
   *    a 27% overshoot on a single sample, more than the 10% this assumed.
   *  - 0.727: this one. The measured overshoot was 1.0093 / 0.792 = 1.27, so the
   *    render has to top out below 1 / 1.27 = 0.787 with margin.
   *
   *  The extra margin costs nothing audible: RMS is unchanged at about -18 dB,
   *  since only the top of the loudest transients moves.
   */
  static _ceiling() {
    const n = 2048, c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
      const y = a <= 0.55 ? a : 0.55 + 0.18 * Math.tanh((a - 0.55) / 0.18);
      c[i] = Math.sign(x) * y;
    }
    return c;
  }

  /** Create the context. Must be called from a user gesture. */
  resume() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      // gentle glue: a compressor so the mix never clips
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 3;
      comp.attack.value = 0.006; comp.release.value = 0.18;
      // ...and a soft ceiling after it. The compressor has a 6 ms attack, so a
      // coin plus a stomp on the same frame still overshoots full scale. The
      // curve rounds the last few dB off instead of hard-clipping.
      const lim = this.ctx.createWaveShaper();
      lim.curve = Audio._ceiling();
      lim.oversample = '2x';
      this.master.connect(comp); comp.connect(lim); lim.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 1.15;
      this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 2.6;
      this.musicBus.connect(this.master); this.sfxBus.connect(this.master);
      this._buildNoise();
      this._startClock();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  _buildNoise() {
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < len; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      d[i] = (s / 0x3fffffff) - 1;
    }
    this._noise = buf;
  }

  /**
   * A looping noise bed for weather: one filtered-noise voice whose colour and level the
   * game sets (`level` 0..1, `storm` 0..1 where 1 is wind and rain and 0 is a calm sea).
   * Offline renders take the same calls, so a recorded clip has the same bed as live play.
   */
  ambience(level = 0.5, storm = 1) {
    if (!this.ctx || (this.ctx.state !== 'running' && !this.offline)) return;
    const c = this.ctx;
    if (!this._amb) {
      const src = c.createBufferSource();
      src.buffer = this._noise; src.loop = true;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.5;
      const g = c.createGain(); g.gain.value = 0;
      // a slow swell, so the sea breathes instead of hissing
      const lfo = c.createOscillator(); lfo.frequency.value = 0.19;
      const lg = c.createGain(); lg.gain.value = 0.25;
      lfo.connect(lg); lg.connect(g.gain);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(); lfo.start();
      this._amb = { f, g };
    }
    const t = c.currentTime;
    this._amb.g.gain.setTargetAtTime(0.30 * level, t, 0.4);
    this._amb.f.frequency.setTargetAtTime(500 + 900 * storm, t, 0.6);
    if (this.log) this.log.push({ t: this.logT ?? 0, name: 'ambience', opts: { gain: level, pitch: storm } });
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.05);
  }

  // ---------------------------------------------------------------- voices
  _env(g, t, a, d, peak, sus = 0.0001) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sus), t + a + d);
  }

  /** A plucked string (Karplus-Strong-ish via a short filtered noise burst + sine). */
  _pluck(t, freq, dur, vel, dest) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(freq, t);
    const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2, t);
    const g = c.createGain(); const g2 = c.createGain();
    g2.gain.value = 0.25;
    const f = c.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(Math.min(9000, freq * 8), t);
    f.frequency.exponentialRampToValueAtTime(Math.max(300, freq * 1.5), t + dur);
    this._env(g, t, 0.004, dur, 0.32 * vel);
    o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(dest);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }

  /** A toy glockenspiel / music box bar. */
  _bell(t, freq, dur, vel, dest) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(freq, t);
    const o3 = c.createOscillator(); o3.type = 'sine'; o3.frequency.setValueAtTime(freq * 3.01, t);
    const g = c.createGain(); const g3 = c.createGain();
    g3.gain.setValueAtTime(0.18, t); g3.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.3);
    this._env(g, t, 0.002, dur, 0.22 * vel);
    o.connect(g); o3.connect(g3); g3.connect(g); g.connect(dest);
    o.start(t); o3.start(t); o.stop(t + dur + 0.05); o3.stop(t + dur + 0.05);
  }

  /** A soft reed / kazoo for the bass and the boss. */
  _reed(t, freq, dur, vel, dest, bright = 900) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(freq, t);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(bright, t);
    f.Q.value = 2;
    const g = c.createGain();
    this._env(g, t, 0.02, dur, 0.20 * vel);
    o.connect(f); f.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }

  /** Filtered noise burst: thuds, rustles, puffs. */
  _noiseHit(t, dur, vel, dest, type = 'lowpass', f0 = 800, f1 = 200, q = 0.8) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this._noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain();
    this._env(g, t, 0.003, dur, vel);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }

  /** A pitched thump: body landing, stomp, dash. */
  _thump(t, f0, f1, dur, vel, dest) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    this._env(g, t, 0.002, dur, vel);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // ---------------------------------------------------------------- sfx
  sfx(name, opts = {}) {
    if (!this.ctx || (this.ctx.state !== 'running' && !this.offline)) return;
    const t = (opts.when ?? this.ctx.currentTime) + 0.005;
    const gain = opts.gain ?? 1;
    const pitch = opts.pitch ?? 1;
    const dest = this.sfxBus;
    if (this.log) this.log.push({ t: opts.logT ?? this.ctx.currentTime, name, opts: { gain, pitch } });
    switch (name) {
      case 'jump':
        this._thump(t, 220 * pitch, 520 * pitch, 0.13, 0.42 * gain, dest);
        this._noiseHit(t, 0.09, 0.18 * gain, dest, 'bandpass', 1200, 2600, 1.2);
        break;
      case 'land':
        this._thump(t, 150 * pitch, 55, 0.16, 0.5 * gain, dest);
        this._noiseHit(t, 0.12, 0.22 * gain, dest, 'lowpass', 900, 180, 0.7);
        break;
      case 'dash':
        this._noiseHit(t, 0.32, 0.55 * gain, dest, 'bandpass', 500, 3200, 1.5);
        this._thump(t, 320, 110, 0.22, 0.45 * gain, dest);
        // a little metallic ring: the thimble
        this._bell(t + 0.02, 1760 * pitch, 0.35, 0.35 * gain, dest);
        break;
      case 'coin':
        this._bell(t, 1320 * pitch, 0.22, 0.75 * gain, dest);
        this._bell(t + 0.07, 1760 * pitch, 0.35, 0.75 * gain, dest);
        break;
      case 'hurt':
        this._reed(t, 240, 0.22, 0.6 * gain, dest, 1400);
        this._thump(t, 180, 60, 0.2, 0.5 * gain, dest);
        break;
      case 'stomp':
        this._thump(t, 260, 70, 0.14, 0.6 * gain, dest);
        this._noiseHit(t, 0.10, 0.30 * gain, dest, 'lowpass', 1400, 250, 0.8);
        break;
      case 'spring':
        this._thump(t, 180, 900, 0.28, 0.42 * gain, dest);
        this._bell(t + 0.05, 880 * pitch, 0.4, 0.3 * gain, dest);
        break;
      case 'smash':
        this._noiseHit(t, 0.35, 0.6 * gain, dest, 'bandpass', 1800, 300, 0.6);
        this._thump(t, 140, 40, 0.25, 0.5 * gain, dest);
        break;
      case 'step':
        this._noiseHit(t, 0.06, 0.30 * gain, dest, 'bandpass', 520 * pitch, 240, 0.9);
        this._thump(t, 120, 70, 0.05, 0.16 * gain, dest);
        break;
      case 'checkpoint':
        this._bell(t, 784, 0.5, 0.4 * gain, dest);
        this._bell(t + 0.09, 988, 0.5, 0.4 * gain, dest);
        this._bell(t + 0.18, 1175, 0.7, 0.4 * gain, dest);
        break;
      case 'bossHit':
        this._thump(t, 200, 45, 0.35, 0.7 * gain, dest);
        this._noiseHit(t, 0.4, 0.5 * gain, dest, 'lowpass', 2500, 200, 0.7);
        break;
      case 'bossDown':
        this._thump(t, 160, 30, 0.9, 0.7 * gain, dest);
        this._noiseHit(t, 1.1, 0.5 * gain, dest, 'lowpass', 3000, 120, 0.6);
        for (let i = 0; i < 6; i++) this._bell(t + 0.15 + i * 0.11, midi(72 + i * 2), 0.6, 0.35 * gain, dest);
        break;
      case 'uiStart':
        this._bell(t, 660, 0.3, 0.4 * gain, dest);
        this._bell(t + 0.08, 880, 0.5, 0.4 * gain, dest);
        break;
      case 'uiEnd':
        for (let i = 0; i < 5; i++) this._bell(t + i * 0.1, midi(67 + [0, 4, 7, 12, 16][i]), 0.8, 0.4 * gain, dest);
        break;
      case 'thunder':
        this._noiseHit(t, 1.4, 0.6 * gain, dest, 'lowpass', 400, 60, 0.5);
        this._thump(t, 90, 28, 1.2, 0.5 * gain, dest);
        break;
      case 'puff':
        this._noiseHit(t, 0.20, 0.42 * gain, dest, 'bandpass', 800, 2200, 0.8);
        break;
      // ---- material and game-verb voices that are not a platformer's ------------
      case 'tap':            // a light knock: a foot on a plank, a putt, a knock on a door
        this._thump(t, 520 * pitch, 190, 0.07, 0.34 * gain, dest);
        this._noiseHit(t, 0.04, 0.16 * gain, dest, 'bandpass', 2400, 1200, 1.0);
        break;
      case 'knock':          // a wooden knock: hollow, two resonances
        this._thump(t, 340 * pitch, 150, 0.10, 0.42 * gain, dest);
        this._thump(t + 0.012, 760 * pitch, 420, 0.06, 0.20 * gain, dest);
        break;
      case 'splash':         // something into water: a low plunge and a hiss of spray
        this._noiseHit(t, 0.34, 0.50 * gain, dest, 'lowpass', 2600, 420, 0.7);
        this._thump(t, 190, 60, 0.20, 0.30 * gain, dest);
        this._noiseHit(t + 0.06, 0.50, 0.22 * gain, dest, 'highpass', 3800, 6200, 0.6);
        break;
      case 'click':          // a small ratchet: a reel, a latch, a switch
        this._noiseHit(t, 0.018, 0.30 * gain, dest, 'bandpass', 3600 * pitch, 3000, 2.2);
        this._thump(t, 900 * pitch, 500, 0.02, 0.12 * gain, dest);
        break;
      case 'creak':          // a rope, a gate, a door: a reed with a slow pitch bend
        this._reed(t, 190 * pitch, 0.34, 0.20 * gain, dest, 700);
        this._reed(t + 0.05, 235 * pitch, 0.26, 0.14 * gain, dest, 900);
        break;
      case 'flutter':        // wings, a moth, a page
        for (let i = 0; i < 5; i++) this._noiseHit(t + i * 0.045, 0.03, 0.16 * gain, dest, 'bandpass', 1800 + i * 260, 1200, 1.4);
        break;
      case 'whoosh':         // wind, a swing, a cast
        this._noiseHit(t, 0.55, 0.34 * gain, dest, 'bandpass', 420 * pitch, 1500, 0.9);
        break;
      case 'lamp':           // the lighthouse lamp catches: a flare, then a rising chord
        this._noiseHit(t, 0.9, 0.45 * gain, dest, 'bandpass', 300, 2600, 0.8);
        for (let i = 0; i < 6; i++) this._bell(t + 0.10 + i * 0.13, midi(62 + [0, 4, 7, 12, 16, 19][i]), 1.2, 0.38 * gain, dest);
        break;
      case 'gust':           // a gust of wind and rain across the set
        this._noiseHit(t, 1.8, 0.26 * gain, dest, 'bandpass', 260, 900, 0.6);
        break;
      case 'rain':           // a bed of rain on cellophane and felt
        this._noiseHit(t, 0.9, 0.07 * gain, dest, 'highpass', 5200, 7400, 0.6);
        break;
      default:
        break;
    }
  }

  // ---------------------------------------------------------------- music
  /** Switch the music bed. Zones cross-fade by swapping the pattern at the next bar. */
  music(zone) {
    if (zone === this.zone) return;
    this.zone = zone;
    this._bar = 0; this._step = 0;
    if (this.ctx) this._nextTime = this.ctx.currentTime + 0.08;
    if (this.log) this.log.push({ t: this.logT ?? 0, zone });
  }

  /**
   * Offline render of a captured session: the same voices, at the times they were
   * logged. `events` is [{ t, name, opts }] and `musicEvents` is [{ t, zone }].
   * Returns an AudioBuffer. Used by the capture tools to mux real game audio.
   */
  async renderOffline({ duration, events = [], musicEvents = [], sampleRate = 48000 }) {
    const c = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);
    const a = new Audio();
    a.ctx = c;
    a.offline = true;
    a.master = c.createGain(); a.master.gain.value = this.muted ? 0 : this.volume;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 3;
    comp.attack.value = 0.006; comp.release.value = 0.18;
    // The compressor feeds the ceiling, and ONLY the ceiling reaches the
    // destination. Connecting the compressor to the destination as well summed
    // the unclamped signal with the clamped one, so the peak was 1.21 and the
    // limiter did nothing.
    const lim = c.createWaveShaper();
    lim.curve = Audio._ceiling();
    lim.oversample = '2x';
    a.master.connect(comp); comp.connect(lim); lim.connect(c.destination);
    a.musicBus = c.createGain(); a.musicBus.gain.value = 1.15;
    a.sfxBus = c.createGain(); a.sfxBus.gain.value = 2.6;
    a.musicBus.connect(a.master); a.sfxBus.connect(a.master);
    a._buildNoise();
    for (const e of events) {
      if (e.name === 'ambience') { a.offline = true; a.ambience(e.opts.gain ?? 0.5, e.opts.pitch ?? 1); }
      else a.sfx(e.name, { ...(e.opts ?? {}), when: e.t });
    }
    // music: schedule the whole session up front, bar by bar
    let t = 0.05, zone = 'off';
    const marks = [...musicEvents].sort((x, y) => x.t - y.t);
    let mi = 0;
    while (t < duration) {
      while (mi < marks.length && marks[mi].t <= t) { zone = marks[mi].zone; mi++; }
      const tr = TRACKS[zone];
      if (!tr) { t += 0.1; continue; }
      const stepDur = 60 / tr.bpm / 4;
      for (let bar = 0; bar < 4 && t < duration; bar++) {
        for (let s = 0; s < 16 && t < duration; s++) {
          a._scheduleStep(tr, bar, s, t, stepDur);
          t += stepDur;
        }
      }
    }
    return c.startRendering();
  }

  _startClock() {
    // schedule a little ahead of the audio clock, in 12ths of a beat
    const tick = () => {
      if (!this.ctx) return;
      const tr = TRACKS[this.zone];
      if (tr && this.ctx.state === 'running') {
        const stepDur = 60 / tr.bpm / 4;      // sixteenth notes
        while (this._nextTime < this.ctx.currentTime + 0.25) {
          this._scheduleStep(tr, this._bar, this._step, this._nextTime, stepDur);
          this._nextTime += stepDur;
          this._step++;
          if (this._step >= 16) { this._step = 0; this._bar++; }
        }
      } else {
        this._nextTime = this.ctx.currentTime + 0.1;
      }
      this._timer = setTimeout(tick, 60);
    };
    tick();
  }

  _scheduleStep(tr, bar, step, t, stepDur) {
    const dest = this.musicBus;
    const ci = bar % tr.chords.length;
    const chord = tr.chords[ci];
    const lead = tr.lead[ci];
    const swing = (step % 2 === 1) ? tr.swing * stepDur : 0;
    const tt = t + swing;

    // bass on beats 1 and 3 (steps 0 and 8) and a pickup
    if (step === 0 || step === 8) {
      const n = chord[0] - 24 + tr.bass[(bar * 2 + (step === 0 ? 0 : 1)) % tr.bass.length];
      this._reed(tt, midi(n), stepDur * 3.2, 0.55, dest, 520);
    }
    if (step === 14 && (bar % 2 === 1)) {
      this._reed(tt, midi(chord[1] - 24), stepDur * 1.5, 0.4, dest, 520);
    }
    // chord: a soft off-beat pluck, like a ukulele
    if (step === 4 || step === 12 || (tr.drums === 'skitter' && step === 10)) {
      for (let i = 0; i < chord.length; i++) {
        this._pluck(tt + i * 0.012, midi(chord[i]), stepDur * 2.2, 0.34, dest);
      }
    }
    // lead
    for (const [s, n, len, vel] of lead) {
      if (s === step) {
        const f = midi(n);
        if (tr.drums === 'drip') this._bell(tt, f, stepDur * len * 1.4, 0.75 * vel, dest);
        else if (tr.drums === 'storm') this._pluck(tt, f, stepDur * len * 1.1, 0.8 * vel, dest);
        else this._pluck(tt, f, stepDur * len * 1.3, 0.75 * vel, dest);
        if (tr.drums === 'skitter') this._bell(tt, f * 2, stepDur * len, 0.22 * vel, dest);
      }
    }
    // percussion, all noise and thumps: no samples
    switch (tr.drums) {
      case 'soft':
        if (step === 0 || step === 8) this._thump(tt, 110, 50, 0.12, 0.35, dest);
        if (step === 4 || step === 12) this._noiseHit(tt, 0.05, 0.07, dest, 'highpass', 5000, 7000, 0.7);
        break;
      case 'skitter':
        if (step === 0 || step === 8) this._thump(tt, 120, 55, 0.10, 0.40, dest);
        if (step === 4 || step === 12) this._noiseHit(tt, 0.06, 0.13, dest, 'bandpass', 3200, 1800, 1.0);
        if (step % 2 === 1) this._noiseHit(tt, 0.025, 0.035, dest, 'highpass', 6000, 8000, 0.7);
        break;
      case 'drip':
        if (step === 0) this._thump(tt, 90, 40, 0.18, 0.40, dest);
        if (step === 6 || step === 11) this._bell(tt, midi(88 + ((bar + step) % 3) * 2), 0.25, 0.10, dest);
        break;
      case 'storm':
        if (step === 0 || step === 8 || step === 10) this._thump(tt, 130, 48, 0.11, 0.50, dest);
        if (step === 4 || step === 12) this._noiseHit(tt, 0.07, 0.16, dest, 'bandpass', 2600, 1500, 0.9);
        if (step % 2 === 0) this._noiseHit(tt, 0.02, 0.04, dest, 'highpass', 7000, 9000, 0.7);
        break;
      default: break;
    }
  }

  update() { /* scheduling is driven by the audio clock */ }
}
