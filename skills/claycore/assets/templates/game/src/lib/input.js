// input.js
// Keyboard and gamepad. Produces the input object the hero and the UI expect.

// Two vocabularies share one keyboard map:
//   the side-scroller fields (move, jump, dash) and the 3D-world fields
//   (moveX, moveZ, run, camL, camR). `poll()` fills both.
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'jump',
  ShiftLeft: 'run', ShiftRight: 'run', KeyX: 'run',
  KeyQ: 'camL', KeyE: 'camR', Comma: 'camL', Period: 'camR',
  Enter: 'start', KeyP: 'start', Escape: 'start',
  KeyM: 'mute', KeyR: 'restart',
};

export class Input {
  constructor(target = window) {
    this.down = new Set();
    this.pressed = new Set();
    this.state = { move: 0, jump: false, jumpPressed: false, dashPressed: false, moveX: 0, moveZ: 0, run: false, camL: false, camR: false };
    this.padIndex = null;
    this._padPrev = {};
    this.enabled = true;
    this.onAny = null;      // called on the first gesture, for audio resume
    this.onKey = null;      // called with the mapped name for UI keys

    target.addEventListener('keydown', (e) => {
      const k = KEYMAP[e.code];
      if (!k) return;
      if (['left', 'right', 'up', 'down', 'jump'].includes(k)) e.preventDefault();
      if (!this.down.has(k)) { this.pressed.add(k); if (this.onKey) this.onKey(k); }
      this.down.add(k);
      if (this.onAny) this.onAny();
    });
    target.addEventListener('keyup', (e) => {
      const k = KEYMAP[e.code];
      if (k) this.down.delete(k);
    });
    target.addEventListener('blur', () => this.down.clear());
    target.addEventListener('pointerdown', () => { if (this.onAny) this.onAny(); });
  }

  /** Call once per frame, before reading `state`. */
  poll() {
    let move = 0, moveX = 0, moveZ = 0;
    if (this.down.has('left')) { move -= 1; moveX -= 1; }
    if (this.down.has('right')) { move += 1; moveX += 1; }
    if (this.down.has('up')) moveZ -= 1;
    if (this.down.has('down')) moveZ += 1;
    let jump = this.down.has('jump');
    let jumpPressed = this.pressed.has('jump');
    let dashPressed = this.pressed.has('dash');
    let run = this.down.has('run');
    let camL = this.down.has('camL'), camR = this.down.has('camR');

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const ax = p.axes[0] ?? 0;
      const ax2 = p.axes[2] ?? 0;
      if (ax < -0.35 || ax2 < -0.5) move = -1;
      if (ax > 0.35 || ax2 > 0.5) move = 1;
      const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
      if (b(14)) { move = -1; moveX = -1; }
      if (b(15)) { move = 1; moveX = 1; }
      if (b(12)) moveZ = -1;
      if (b(13)) moveZ = 1;
      if (ax2 < -0.5 || (p.axes[1] ?? 0) < -0.5) moveZ = -1;
      if (ax2 > 0.5 || (p.axes[1] ?? 0) > 0.5) moveZ = 1;
      if (b(4)) camL = true;
      if (b(5)) camR = true;
      const pj = b(0) || b(1);
      const pd = b(2) || b(3) || b(5) || b(7);
      const ps = b(9) || b(0);
      const key = p.index;
      const prev = this._padPrev[key] ?? {};
      if (pj) jump = true;
      if (pj && !prev.jump) { jumpPressed = true; if (this.onAny) this.onAny(); if (this.onKey) this.onKey('jump'); }
      if (pd && !prev.dash) { dashPressed = true; if (this.onAny) this.onAny(); }
      if (ps && !prev.start) { if (this.onKey) this.onKey('start'); if (this.onAny) this.onAny(); }
      this._padPrev[key] = { jump: pj, dash: pd, start: ps };
      break;
    }

    const on = this.enabled;
    this.state.move = on ? move : 0;
    this.state.jump = on ? jump : false;
    this.state.jumpPressed = on ? jumpPressed : false;
    this.state.dashPressed = on ? dashPressed : false;
    this.state.moveX = on ? moveX : 0;
    this.state.moveZ = on ? moveZ : 0;
    this.state.run = on ? run : false;
    this.state.camL = camL; this.state.camR = camR;
    this.pressed.clear();
    return this.state;
  }
}
