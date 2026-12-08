import type { AthleteCommand } from './types';

export type MenuInput = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back';
interface Hooks { onPause: () => void; onMenu: (input: MenuInput) => void; onActivity: () => void }

const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

/** Keyboard, mouse and gamepad, merged into one athlete command per frame. */
export class InputController {
  private keys = new Set<string>();
  private mouseThrow = false;
  private catchPressed = false;
  private dodgePressed = false;
  private specialPressed = false;
  private pad = { x: 0, y: 0, throw: false, duck: false, sprint: false };
  private padButtons: boolean[] = [];
  private repeat = 0;
  private readonly abort = new AbortController();

  constructor(target: HTMLElement, private readonly hooks: Hooks) {
    const signal = this.abort.signal;
    window.addEventListener('keydown', (event) => this.down(event), { signal });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code), { signal });
    window.addEventListener('blur', () => this.clear(), { signal });
    target.addEventListener('mousedown', (event) => {
      event.preventDefault();
      this.hooks.onActivity();
      if (event.button === 0) this.mouseThrow = true;
      if (event.button === 2) this.catchPressed = true;
    }, { signal });
    window.addEventListener('mouseup', (event) => { if (event.button === 0) this.mouseThrow = false; }, { signal });
    target.addEventListener('contextmenu', (event) => event.preventDefault(), { signal });
  }

  private down(event: KeyboardEvent): void {
    if ((event.target as HTMLElement | null)?.tagName === 'INPUT') return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    this.keys.add(event.code);
    if (event.repeat) return;
    this.hooks.onActivity();
    if (event.code === 'KeyK' || event.code === 'KeyX') this.catchPressed = true;
    if (event.code === 'Space') this.dodgePressed = true;
    if (event.code === 'KeyF' || event.code === 'KeyE') this.specialPressed = true;
  }

  pollGamepad(dt: number, menu: boolean): void {
    const pad = navigator.getGamepads?.().find((candidate) => candidate?.connected);
    if (!pad) { this.pad = { x: 0, y: 0, throw: false, duck: false, sprint: false }; return; }
    const pressed = (i: number) => Boolean(pad.buttons[i]?.pressed || (pad.buttons[i]?.value ?? 0) > 0.4);
    const edge = (i: number) => pressed(i) && !this.padButtons[i];
    const dead = (v: number) => (Math.abs(v) < 0.2 ? 0 : v);
    const x = Math.max(-1, Math.min(1, dead(pad.axes[0] ?? 0) + Number(pressed(PAD.RIGHT)) - Number(pressed(PAD.LEFT))));
    const y = Math.max(-1, Math.min(1, dead(pad.axes[1] ?? 0) + Number(pressed(PAD.DOWN)) - Number(pressed(PAD.UP))));
    if (edge(PAD.START)) this.hooks.onPause();
    if (menu) {
      this.repeat -= dt;
      const dir = Math.abs(y) > 0.5 ? (y < 0 ? 'up' : 'down') : Math.abs(x) > 0.5 ? (x < 0 ? 'left' : 'right') : undefined;
      if (dir && this.repeat <= 0) { this.hooks.onMenu(dir); this.repeat = 0.22; }
      if (!dir) this.repeat = 0;
      if (edge(PAD.A)) this.hooks.onMenu('confirm');
      if (edge(PAD.B)) this.hooks.onMenu('back');
      this.pad = { x: 0, y: 0, throw: false, duck: false, sprint: false };
    } else {
      this.pad = { x, y, throw: pressed(PAD.RT), duck: pressed(PAD.LT), sprint: pressed(PAD.LB) };
      if (edge(PAD.A) || edge(PAD.RB)) this.catchPressed = true;
      if (edge(PAD.B)) this.dodgePressed = true;
      if (edge(PAD.Y)) this.specialPressed = true;
      if (pad.buttons.some((button) => button.pressed)) this.hooks.onActivity();
    }
    this.padButtons = pad.buttons.map((button) => button.pressed);
  }

  command(): AthleteCommand {
    const k = (code: string) => this.keys.has(code);
    const moveX = Number(k('KeyD') || k('ArrowRight')) - Number(k('KeyA') || k('ArrowLeft')) + this.pad.x;
    const moveZ = Number(k('KeyS') || k('ArrowDown')) - Number(k('KeyW') || k('ArrowUp')) + this.pad.y;
    const command: AthleteCommand = {
      moveX: Math.max(-1, Math.min(1, moveX)),
      moveZ: Math.max(-1, Math.min(1, moveZ)),
      sprint: k('ShiftLeft') || k('ShiftRight') || this.pad.sprint,
      throwHeld: k('KeyJ') || k('KeyZ') || this.mouseThrow || this.pad.throw,
      duck: k('KeyC') || k('ControlLeft') || k('KeyL') || this.pad.duck,
      catchPressed: this.catchPressed,
      dodgePressed: this.dodgePressed,
      specialPressed: this.specialPressed,
    };
    this.catchPressed = this.dodgePressed = this.specialPressed = false;
    return command;
  }

  clear(): void { this.keys.clear(); this.mouseThrow = false; this.catchPressed = this.dodgePressed = this.specialPressed = false; }
  dispose(): void { this.abort.abort(); }
}
