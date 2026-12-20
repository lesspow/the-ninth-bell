// input.js — keyboard and mouse for the keeper: WASD and arrows, mouse
// look with pointer lock (drag as a fallback), run, crouch, lantern,
// interact, pause, mute. It reports held keys and one-shot presses; the
// game decides what they mean in each screen.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseDX = 0;
    this.dragging = false;
    this.lastDragX = 0;
    this.pointerLocked = false;
    this.clicked = null; // {x, y} in canvas pixels, consumed by screens
    this.wheel = 0;

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(code);
      this.keys.add(code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.clicked = {
        x: (e.clientX - rect.left) * (canvas.width / rect.width),
        y: (e.clientY - rect.top) * (canvas.height / rect.height),
      };
      this.dragging = true;
      this.lastDragX = e.clientX;
    });
    window.addEventListener('mouseup', () => { this.dragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (this.pointerLocked) {
        this.mouseDX += e.movementX || 0;
      } else if (this.dragging) {
        this.mouseDX += (e.clientX - this.lastDragX) * 2.2;
        this.lastDragX = e.clientX;
      }
      const rect = canvas.getBoundingClientRect();
      this.hover = {
        x: (e.clientX - rect.left) * (canvas.width / rect.width),
        y: (e.clientY - rect.top) * (canvas.height / rect.height),
      };
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.wheel += Math.sign(e.deltaY);
    }, { passive: false });
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === canvas;
    });
  }

  lockPointer() {
    if (!this.pointerLocked && this.canvas.requestPointerLock) {
      const result = this.canvas.requestPointerLock();
      if (result && result.catch) result.catch(() => {});
    }
  }

  unlockPointer() {
    if (this.pointerLocked && document.exitPointerLock) document.exitPointerLock();
  }

  held(...codes) { return codes.some((c) => this.keys.has(c)); }
  wasPressed(...codes) { return codes.some((c) => this.pressed.has(c)); }

  takeClick() {
    const click = this.clicked;
    this.clicked = null;
    return click;
  }

  takeMouseDX() {
    const dx = this.mouseDX;
    this.mouseDX = 0;
    return dx;
  }

  endFrame() {
    this.pressed.clear();
    this.wheel = 0;
  }
}

export const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  strafeLeft: ['KeyA'],
  strafeRight: ['KeyD'],
  turnLeft: ['ArrowLeft', 'KeyQ'],
  turnRight: ['ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  crouch: ['KeyC', 'ControlLeft', 'ControlRight'],
  interact: ['KeyE', 'Space'],
  lantern: ['KeyF'],
  pause: ['KeyP', 'Escape'],
  mute: ['KeyM'],
  restart: ['KeyR'],
  confirm: ['Enter', 'Space'],
};
