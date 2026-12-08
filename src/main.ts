import './fonts.css';
import { loadAssets } from './assets';
import { SoundBank } from './audio/Sound';
import { InputController } from './game/Input';
import { DodgeballMatch } from './game/Match';
import type { AthleteCommand } from './game/types';
import { GameRenderer } from './render/Renderer';
import type { UIControl, UISettings } from './ui/types';

const root = document.querySelector<HTMLElement>('#app')!;
root.innerHTML = `<div class="dd-boot"><div class="dd-boot-logo"><span>DODGEBALL</span><span>DUEL</span></div><div class="dd-boot-bar"><i id="load-fill"></i></div><p id="load-progress">Opening the gym…</p></div>`;

async function boot(): Promise<void> {
  const uiModule = import('./ui');
  const fonts = Promise.race([Promise.all([document.fonts.load('64px "Saira Stencil One"'), document.fonts.load('600 16px "Saira Semi Condensed"')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => undefined);
  const assets = await loadAssets((fraction, label) => {
    const fill = document.querySelector<HTMLElement>('#load-fill');
    const text = document.querySelector<HTMLElement>('#load-progress');
    if (fill) fill.style.transform = `scaleX(${fraction})`;
    if (text) text.textContent = `Loading ${label.replace(/-/g, ' ')} (${Math.round(fraction * 100)}%)`;
  });
  await fonts;
  const { mountUI } = await uiModule;
  const match = new DodgeballMatch();
  const sound = new SoundBank(assets.audio);
  let renderer: GameRenderer | undefined;
  let settings: UISettings | undefined;
  let unlocked = false;
  const held = new Set<UIControl>();
  const pending = { catch: false, dodge: false, special: false };

  const unlock = () => {
    sound.unlock();
    if (unlocked) return;
    unlocked = true;
    sound.startLoop('crowd');
    sound.startLoop('ambience');
    if (settings?.music !== false) sound.startLoop('music');
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });

  const ui = mountUI(root, {
    onStart: (options) => { held.clear(); input.clear(); unlock(); renderer?.setOpponent(options.opponent); match.start(options); },
    onRematch: () => { held.clear(); input.clear(); match.rematch(); },
    onQuit: () => { held.clear(); match.quit(); },
    onPause: () => { held.clear(); match.togglePause(); },
    onSettings: (next) => {
      settings = { ...next };
      sound.setMuted(!next.sound);
      sound.setVolume(next.volume);
      sound.setMusic(next.music);
      if (next.music && unlocked) sound.startLoop('music');
      renderer?.setOptions(next);
    },
    onControl: (control, active) => {
      if (control === 'catch' || control === 'dodge' || control === 'special') { if (active) pending[control] = true; return; }
      if (active) held.add(control); else held.delete(control);
    },
    onPreview: (opponent) => renderer?.setOpponent(opponent),
    onSound: (kind) => sound.ui(kind),
    onActivity: unlock,
  });

  try {
    renderer = new GameRenderer(ui.viewport, assets);
    renderer.setOptions(ui.settings);
    match.attachRenderer(renderer);
  } catch (error) {
    console.error('[renderer] WebGL unavailable', error);
    ui.viewport.innerHTML = '<p style="padding:2rem;color:#fff">WebGL is unavailable in this browser.</p>';
  }
  const input = new InputController(renderer?.domElement ?? ui.viewport, {
    onPause: () => match.togglePause(),
    onMenu: (menu) => ui.menuInput(menu),
    onActivity: unlock,
  });
  ui.setReady(true);

  const command = (): AthleteCommand => {
    const keys = input.command();
    const result: AthleteCommand = {
      moveX: Math.max(-1, Math.min(1, (keys.moveX ?? 0) + Number(held.has('right')) - Number(held.has('left')))),
      moveZ: Math.max(-1, Math.min(1, (keys.moveZ ?? 0) + Number(held.has('down')) - Number(held.has('up')))),
      sprint: keys.sprint || held.has('sprint'),
      throwHeld: keys.throwHeld || held.has('throw'),
      duck: keys.duck || held.has('duck'),
      catchPressed: keys.catchPressed || pending.catch,
      dodgePressed: keys.dodgePressed || pending.dodge,
      specialPressed: keys.specialPressed || pending.special,
    };
    pending.catch = pending.dodge = pending.special = false;
    return result;
  };

  let previous = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - previous) / 1000));
    previous = now;
    input.pollGamepad(dt, ui.menuActive());
    const next = command();
    match.commandPlayer(ui.menuActive() ? {} : next);
    match.update(dt);
    for (const event of match.drainEvents()) { renderer?.handleEvent(event); ui.handleEvent(event); sound.handle(event); }
    const s = match.state;
    const live = s.phase === 'live' && !s.paused;
    sound.setCharge(live && s.player.state === 'charge' ? s.player.charge : null);
    sound.tick(s.paused ? 0 : dt, live);
    sound.setMusicDuck(s.phase !== 'ready' && s.phase !== 'over');
    ui.update(s, dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.addEventListener('blur', () => { held.clear(); input.clear(); if (match.state.phase === 'live' || match.state.phase === 'intro') match.togglePause(true); });
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__dd = { match, renderer, assets, sound };
}

void boot().catch((error: unknown) => {
  console.error('[boot] failed', error);
  root.innerHTML = '<div style="padding:3rem;color:#fff;font-family:sans-serif"><h1>Could not load the gym</h1><button onclick="location.reload()">Retry</button></div>';
});
