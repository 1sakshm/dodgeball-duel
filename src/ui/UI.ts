import { CONFIG } from '../game/config';
import { formatClock } from '../game/format';
import type { MenuInput } from '../game/Input';
import { getOpponent, ROSTER, type OpponentProfile } from '../game/roster';
import type { MatchEvent, MatchState, MatchStats, Mode, OpponentId } from '../game/types';
import { publicPath } from '../paths';
import { UI_MARKUP } from './markup';
import { loadProgress, recordMatch, resetProgress, type Progress } from './progress';
import type { UIControl, UIHandle, UIHooks, UISettings } from './types';

const DEFAULTS: UISettings = { sound: true, music: true, cameraShake: true, reducedMotion: false, touchControls: false, hints: true, volume: 0.7, quality: 'high', roundSeconds: 60 };
const SETTINGS_KEY = 'dodgeballduel.settings.v1';
type Modal = 'howto' | 'settings' | 'credits';

export class DodgeballUI implements UIHandle {
  readonly viewport: HTMLElement;
  private readonly refs = new Map<string, HTMLElement>();
  private current: UISettings = { ...DEFAULTS };
  private ready = false;
  private state?: Readonly<MatchState>;
  private menu: 'title' | 'select' = 'title';
  private selectMode: Mode = 'career';
  private selected = 0;
  private modals: Modal[] = [];
  private returnFocus: Array<HTMLElement | null> = [];
  private progress: Progress = loadProgress();
  private creditsLoaded = false;
  private resultSignature = '';
  private unlock: { unlocked?: OpponentId; champion: boolean } = { champion: false };
  private announceTimer?: number;
  private toastTimer?: number;
  private heartsSeen: Record<'player' | 'opponent', number> = { player: 3, opponent: 3 };
  private played = false;
  private last?: { phase: string; paused: boolean; ref: Readonly<MatchState> };

  constructor(private readonly root: HTMLElement, private readonly hooks: UIHooks) {
    root.classList.add('dd-ui');
    root.innerHTML = UI_MARKUP;
    root.querySelectorAll<HTMLElement>('[data-ref]').forEach((element) => { if (element.dataset.ref) this.refs.set(element.dataset.ref, element); });
    this.viewport = this.el('viewport');
    this.restoreSettings();
    this.bind();
    this.syncInputs();
    this.renderTitle();
    hooks.onSettings(this.current);
    this.focusFirst();
  }

  get settings(): Readonly<UISettings> { return this.current; }
  private el<T extends HTMLElement = HTMLElement>(name: string): T {
    const element = this.refs.get(name);
    if (!element) throw new Error(`Missing UI element ${name}`);
    return element as T;
  }
  private screen(name: string): HTMLElement { return this.root.querySelector<HTMLElement>(`[data-screen="${name}"]`)!; }

  // ------------------------------------------------------------------ input

  private bind(): void {
    this.root.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      const rung = target.closest<HTMLElement>('[data-opponent]');
      if (rung) { const index = Number(rung.dataset.index); if (index === this.selected && event.detail >= 2) this.act('fight'); else this.select(index); return; }
      const length = target.closest<HTMLElement>('[data-round-length]');
      if (length) { this.setSetting('roundSeconds', Number(length.dataset.roundLength)); this.renderDossier(); this.hooks.onSound('move'); return; }
      const button = target.closest<HTMLElement>('[data-action]');
      if (button?.dataset.action) this.act(button.dataset.action);
    });
    this.root.addEventListener('pointerover', (event) => {
      const nav = (event.target as HTMLElement).closest<HTMLElement>('[data-nav]');
      if (nav && !nav.classList.contains('is-focused') && this.menuActive()) this.focus(nav, false);
    });
    window.addEventListener('keydown', (event) => this.key(event));
    this.root.querySelectorAll<HTMLInputElement>('[data-setting]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.dataset.setting as keyof UISettings;
        const value = key === 'volume' ? Number(input.value) : key === 'quality' ? (input.checked ? 'high' : 'performance') : input.checked;
        this.setSetting(key, value as never);
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-control]').forEach((button) => {
      const control = button.dataset.control as UIControl;
      const release = () => { if (!button.classList.contains('active')) return; button.classList.remove('active'); this.hooks.onControl(control, false); };
      button.addEventListener('pointerdown', (event) => { event.preventDefault(); button.setPointerCapture(event.pointerId); button.classList.add('active'); this.hooks.onActivity(); this.hooks.onControl(control, true); });
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
      button.addEventListener('contextmenu', (event) => event.preventDefault());
    });
  }

  private key(event: KeyboardEvent): void {
    if ((event.target as HTMLElement | null)?.tagName === 'INPUT' && event.code !== 'Escape') return;
    if (event.repeat && (event.code === 'Enter' || event.code === 'Escape')) return;
    if (event.code === 'KeyP' && this.inMatch()) { this.hooks.onPause(); return; }
    const map: Record<string, MenuInput> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', Enter: 'confirm', NumpadEnter: 'confirm', Escape: 'back' };
    const input = map[event.code];
    if (!input) return;
    if (input === 'back' || this.menuActive()) { if (this.menuActive() || input === 'back') event.preventDefault(); this.menuInput(input); }
  }

  private inMatch(): boolean { const phase = this.state?.phase; return phase !== undefined && phase !== 'ready' && phase !== 'over'; }

  menuActive(): boolean {
    const s = this.state;
    if (this.modals.length) return true;
    if (!s || s.phase === 'ready' || s.phase === 'over') return true;
    return s.paused;
  }

  menuInput(input: MenuInput): void {
    this.hooks.onActivity();
    const s = this.state;
    if (input === 'back') {
      if (this.modals.length) { this.closeModal(); return; }
      if (!s || s.phase === 'ready') { if (this.menu === 'select') { this.showMenu('title'); this.hooks.onSound('back'); } return; }
      if (s.phase !== 'over') this.hooks.onPause();
      return;
    }
    if (!this.menuActive()) return;
    const items = this.navItems();
    if (!items.length) return;
    const index = items.findIndex((item) => item.classList.contains('is-focused'));
    if (input === 'confirm') { const target = items[Math.max(0, index)]; if (target.dataset.opponent) this.act('fight'); else target.click(); return; }
    const onMenu = (!s || s.phase === 'ready') && !this.modals.length;
    if (onMenu && this.menu === 'title') {
      // Tiles are a 3 x 2 grid.
      const i = Math.max(0, index);
      const next = input === 'left' ? i - 1 : input === 'right' ? i + 1 : input === 'up' ? i - 3 : i + 3;
      this.focus(items[(next + items.length) % items.length], true);
      return;
    }
    if (onMenu && this.menu === 'select') {
      const cards = items.filter((item) => item.dataset.opponent);
      const play = items.find((item) => item.dataset.action === 'fight');
      const onCard = index >= 0 && Boolean(items[index].dataset.opponent);
      if (input === 'left' || input === 'right') {
        const at = cards.findIndex((card) => Number(card.dataset.index) === this.selected);
        this.focus(cards[(Math.max(0, at) + (input === 'left' ? -1 : 1) + cards.length) % cards.length], true);
      } else if (input === 'up' && onCard && play && !(play as HTMLButtonElement).disabled) this.focus(play, true);
      else if (input === 'down' && !onCard) this.focus(cards.find((card) => Number(card.dataset.index) === this.selected) ?? cards[0], true);
      return;
    }
    const step = input === 'up' || input === 'left' ? -1 : 1;
    this.focus(items[(Math.max(0, index) + step + items.length) % items.length], true);
  }

  private navItems(): HTMLElement[] {
    let layer: HTMLElement;
    if (this.modals.length) layer = this.screen(this.modals[this.modals.length - 1]);
    else if (this.state?.paused) layer = this.screen('pause');
    else if (this.state?.phase === 'over') layer = this.screen('results');
    else layer = this.screen(this.menu);
    return [...layer.querySelectorAll<HTMLElement>('[data-nav]')].filter((element) => element.offsetParent !== null && !(element as HTMLButtonElement).disabled);
  }

  private focus(element: HTMLElement, sound: boolean): void {
    this.root.querySelectorAll('.is-focused').forEach((item) => item.classList.remove('is-focused'));
    element.classList.add('is-focused');
    element.focus({ preventScroll: false });
    if (element.dataset.opponent) this.select(Number(element.dataset.index), false);
    if (sound) this.hooks.onSound('move');
  }

  private focusFirst(): void {
    requestAnimationFrame(() => {
      const items = this.navItems();
      const preferred = items.find((item) => item.classList.contains('is-selected')) ?? items[0];
      if (preferred) this.focus(preferred, false);
    });
  }

  // ------------------------------------------------------------------ actions

  private act(action: string): void {
    this.hooks.onActivity();
    switch (action) {
      case 'career': case 'quick':
        this.clearModals();
        this.selectMode = action;
        this.selected = action === 'career' ? Math.min(this.progress.unlocked, ROSTER.length - 1) : Math.min(this.selected, this.progress.unlocked);
        if (this.state && this.state.phase !== 'ready') this.hooks.onQuit();
        this.showMenu('select');
        this.hooks.onSound('select');
        if (this.selected <= this.progress.unlocked) this.hooks.onPreview(ROSTER[this.selected].id);
        break;
      case 'practice':
        if (!this.ready) return;
        this.clearModals();
        this.hooks.onSound('select');
        this.hooks.onStart({ mode: 'practice', opponent: 'coach' });
        break;
      case 'fight':
        if (!this.ready) return;
        if (this.selected > this.progress.unlocked) { this.toast('Beat the rival above to unlock'); return; }
        this.hooks.onSound('select');
        this.hooks.onStart({ mode: this.selectMode, opponent: ROSTER[this.selected].id, roundSeconds: this.selectMode === 'quick' ? this.current.roundSeconds : CONFIG.roundSeconds });
        break;
      case 'howto': case 'settings': case 'credits': this.openModal(action); break;
      case 'close': this.closeModal(); break;
      case 'back': this.showMenu('title'); this.hooks.onSound('back'); break;
      case 'pause': case 'resume': this.hooks.onPause(); break;
      case 'rematch': this.hooks.onSound('select'); this.hooks.onRematch(); break;
      case 'quit': this.clearModals(); this.hooks.onSound('back'); this.hooks.onQuit(); this.showMenu('title'); break;
      case 'next': {
        const index = ROSTER.findIndex((entry) => entry.id === this.unlock.unlocked);
        this.selected = Math.max(0, index);
        this.selectMode = 'career';
        this.hooks.onQuit();
        this.showMenu('select');
        this.hooks.onPreview(ROSTER[this.selected].id);
        break;
      }
      case 'reset-career':
        if (window.confirm('Reset your career?')) { this.progress = resetProgress(); this.renderTitle(); this.toast('Career reset'); }
        break;
      default: break;
    }
  }

  private showMenu(menu: 'title' | 'select'): void {
    this.menu = menu;
    if (menu === 'select') this.renderSelect(); else this.renderTitle();
    this.focusFirst();
  }
  private openModal(modal: Modal): void {
    if (this.modals.includes(modal)) return;
    this.returnFocus.push(this.root.querySelector<HTMLElement>('.is-focused'));
    this.modals.push(modal);
    this.syncModals();
    if (modal === 'credits' && !this.creditsLoaded) void this.loadCredits();
    this.hooks.onSound('select');
    this.focusFirst();
  }
  private closeModal(): void {
    this.modals.pop();
    this.syncModals();
    this.hooks.onSound('back');
    const previous = this.returnFocus.pop();
    if (previous?.isConnected && previous.offsetParent !== null) this.focus(previous, false); else this.focusFirst();
  }
  private clearModals(): void { this.modals = []; this.returnFocus = []; this.syncModals(); }
  private syncModals(): void { for (const name of ['howto', 'settings', 'credits'] as const) this.screen(name).hidden = !this.modals.includes(name); }

  private async loadCredits(): Promise<void> {
    try {
      const response = await fetch(publicPath('CREDITS.md'), { cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      this.el('creditsText').textContent = await response.text();
      this.creditsLoaded = true;
    } catch (error) { this.el('creditsText').textContent = `Could not load CREDITS.md: ${String(error)}`; }
  }

  private setSetting<K extends keyof UISettings>(key: K, value: UISettings[K]): void {
    this.current = { ...this.current, [key]: value };
    this.root.classList.toggle('dd-reduced-motion', this.current.reducedMotion);
    this.hooks.onSettings(this.current);
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.current)); } catch { /* optional */ }
  }
  private restoreSettings(): void {
    try { this.current = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }; } catch { this.current = { ...DEFAULTS }; }
    this.root.classList.toggle('dd-reduced-motion', this.current.reducedMotion);
  }
  private syncInputs(): void {
    this.root.querySelectorAll<HTMLInputElement>('[data-setting]').forEach((input) => {
      const key = input.dataset.setting as keyof UISettings;
      if (key === 'volume') input.value = String(this.current.volume);
      else if (key === 'quality') input.checked = this.current.quality === 'high';
      else input.checked = Boolean(this.current[key]);
    });
  }

  setReady(ready: boolean): void { this.ready = ready; this.root.classList.toggle('dd-loading', !ready); }

  // ------------------------------------------------------------------ menus

  private renderTitle(): void {
    const p = this.progress;
    setText(this.el('titleRecord'), `RECORD ${p.wins}-${p.losses}${p.champion ? ' · ★ LEAGUE CHAMPION' : ''}`);
    const next = ROSTER[Math.min(p.unlocked, ROSTER.length - 1)];
    setText(this.el('careerSub'), p.champion ? 'League champion — defend the title' : p.wins === 0 ? 'Beat five rivals to win the league' : `Next: ${next.nickname} (${p.unlocked + 1}/${ROSTER.length})`);
  }

  private renderSelect(): void {
    setText(this.el('selectMode'), this.selectMode === 'career' ? `CAREER · ${Math.min(this.progress.unlocked + 1, ROSTER.length)} OF ${ROSTER.length}` : 'QUICK MATCH');
    this.el('ladder').innerHTML = ROSTER.map((profile, index) => {
      const locked = index > this.progress.unlocked;
      const beaten = this.progress.beaten[profile.id];
      const kit = `#${profile.look.kit.toString(16).padStart(6, '0')}`;
      const initials = profile.name.split(' ').map((part) => part[0]).join('');
      return `<button data-nav data-opponent="${profile.id}" data-index="${index}" style="--kit:${kit}" class="dd-rival${locked ? ' locked' : ''}${beaten ? ' beaten' : ''}${index === this.selected ? ' is-selected' : ''}" role="option">
        <span class="dd-rival-num">${index === ROSTER.length - 1 ? '★' : index + 1}</span>
        <span class="dd-rival-face">${locked ? '?' : initials}</span>
        <strong>${locked ? 'LOCKED' : profile.nickname}</strong>
        <small>${locked ? 'Win to unlock' : profile.style}</small>
        ${beaten ? `<em>WON ${beaten}</em>` : ''}
      </button>`;
    }).join('');
    this.renderDossier();
  }

  private select(index: number, sound = true): void {
    if (index !== this.selected) {
      this.selected = index;
      this.el('ladder').querySelectorAll<HTMLElement>('[data-opponent]').forEach((item) => item.classList.toggle('is-selected', Number(item.dataset.index) === index));
      if (index <= this.progress.unlocked) this.hooks.onPreview(ROSTER[index].id);
      if (sound) this.hooks.onSound('move');
    }
    this.renderDossier();
  }

  private renderDossier(): void {
    const profile = ROSTER[this.selected];
    const locked = this.selected > this.progress.unlocked;
    const dossier = this.el('dossier');
    dossier.classList.toggle('locked', locked);
    dossier.style.setProperty('--accent', `#${profile.look.kit.toString(16).padStart(6, '0')}`);
    setText(this.el('dossierRank'), this.selected === ROSTER.length - 1 ? 'LEAGUE CHAMPION' : `RIVAL ${this.selected + 1} OF ${ROSTER.length}`);
    setText(this.el('dossierNick'), locked ? 'LOCKED' : profile.nickname.toUpperCase());
    setText(this.el('dossierName'), locked ? 'Beat the rival below to unlock.' : `${profile.name} · ${profile.team} · ${profile.record}`);
    setText(this.el('dossierStyle'), locked ? '' : profile.style.toUpperCase());
    setText(this.el('dossierBio'), locked ? '' : profile.bio);
    setText(this.el('dossierTip'), locked ? '—' : profile.tip);
    const labels: Array<[keyof OpponentProfile['ratings'], string]> = [['arm', 'ARM'], ['hands', 'HANDS'], ['agility', 'AGILITY'], ['accuracy', 'ACCURACY'], ['iq', 'GAME IQ']];
    this.el('tape').innerHTML = labels.map(([k, label]) => `<div class="dd-rating"><span>${label}</span><div>${Array.from({ length: 5 }, (_, i) => `<i class="${!locked && i < profile.ratings[k] ? 'on' : ''}"></i>`).join('')}</div></div>`).join('');
    const quick = this.selectMode === 'quick';
    this.el('options').classList.toggle('career', !quick);
    this.root.querySelectorAll<HTMLElement>('[data-round-length]').forEach((button) => button.classList.toggle('on', Number(button.dataset.roundLength) === (quick ? this.current.roundSeconds : CONFIG.roundSeconds)));
    const play = dossier.querySelector<HTMLButtonElement>('[data-action="fight"]');
    if (play) play.disabled = locked;
  }

  // ------------------------------------------------------------------ frame

  update(state: Readonly<MatchState>, _dt: number): void {
    // The match mutates its state in place, so remember the last frame's values, not the object.
    const was = this.last;
    this.last = { phase: state.phase, paused: state.paused, ref: state };
    this.state = state;
    const phase = state.phase;
    const menu = phase === 'ready';
    this.root.dataset.phase = phase;
    const newMatch = was?.ref !== state;
    if (menu && was && was.phase !== 'ready') { this.renderTitle(); this.showMenu(this.menu); }
    if (!menu && (!was || was.phase === 'ready' || newMatch)) { this.played = true; this.resultSignature = ''; this.heartsSeen = { player: 3, opponent: 3 }; }
    this.screen('title').hidden = !(menu && this.menu === 'title');
    this.screen('select').hidden = !(menu && this.menu === 'select');
    this.screen('pause').hidden = !state.paused || phase === 'over' || this.modals.length > 0;
    this.screen('results').hidden = phase !== 'over' || this.modals.length > 0;
    if (state.paused && !was?.paused) { this.renderPause(state); this.focusFirst(); }
    if (phase === 'over' && was?.phase !== 'over') this.focusFirst();

    const playing = !menu && phase !== 'over';
    const vs = phase === 'intro' && state.round === 1 && state.mode !== 'practice' && state.phaseRemaining > 1.6;
    this.el('hud').hidden = !playing || vs;
    this.el('action').hidden = !(phase === 'live') || state.paused;
    this.el('hints').hidden = !playing || !this.current.hints || phase !== 'live' || state.paused;
    this.el('letterbox').classList.toggle('on', phase === 'point');
    const pause = this.root.querySelector<HTMLElement>('[data-action="pause"]');
    if (pause) pause.hidden = !playing || state.paused;
    const touch = this.current.touchControls || window.matchMedia('(pointer: coarse)').matches;
    this.el('touch').hidden = phase !== 'live' || state.paused || !touch;
    this.updateVs(state, vs);
    if (!playing) { if (phase === 'over') this.renderResults(state); return; }
    this.updateHud(state);
  }

  private updateVs(state: Readonly<MatchState>, show: boolean): void {
    const vs = this.el('vs');
    if (show && vs.hidden) {
      const p = getOpponent(state.opponentId);
      setText(this.el('vsName'), p.nickname.toUpperCase());
      setText(this.el('vsTeam'), p.team.toUpperCase());
      setText(this.el('vsRecord'), `${p.name.toUpperCase()} · ${p.record}`);
      setText(this.el('vsPlayer'), `${this.progress.wins}-${this.progress.losses}`);
      setText(this.el('vsMeta'), `BEST OF 3 · ${formatClock(state.roundSeconds)} ROUNDS · ${p.style.toUpperCase()}`);
    }
    vs.hidden = !show;
  }

  private updateHud(state: Readonly<MatchState>): void {
    for (const side of ['player', 'opponent'] as const) {
      const athlete = state[side];
      const hearts = this.el(`${side}Hearts`).children;
      for (let i = 0; i < hearts.length; i += 1) {
        const lost = i >= athlete.hearts;
        const element = hearts[i] as HTMLElement;
        if (lost && !element.classList.contains('lost') && this.heartsSeen[side] > athlete.hearts) { element.classList.remove('pop'); void element.offsetWidth; element.classList.add('pop'); }
        element.classList.toggle('lost', lost);
      }
      this.heartsSeen[side] = athlete.hearts;
      this.el(`${side}Special`).style.transform = `scaleX(${athlete.special / 100})`;
      this.el(`${side}SpecialWrap`).classList.toggle('full', athlete.special >= 100);
    }
    setText(this.el('playerSpecialLabel'), state.player.special >= 100 ? 'FIREBALL READY · F' : 'SPECIAL');
    setText(this.el('opponentName'), state.opponent.name);
    const practice = state.mode === 'practice';
    setText(this.el('timer'), practice ? '∞' : state.suddenDeath ? 'SD' : formatClock(state.timeRemaining));
    this.el('timer').classList.toggle('urgent', !practice && !state.suddenDeath && state.timeRemaining <= 10 && state.phase === 'live');
    this.el('timer').classList.toggle('dd-sudden', state.suddenDeath);
    setText(this.el('phase'), practice ? 'PRACTICE' : state.suddenDeath ? 'SUDDEN DEATH' : `ROUND ${state.round}`);
    const rounds = this.el('rounds');
    const sig = `${state.wins.player}-${state.wins.opponent}-${practice}`;
    if (rounds.dataset.sig !== sig) {
      rounds.dataset.sig = sig;
      rounds.innerHTML = practice ? '' : `${Array.from({ length: state.roundsToWin }, (_, i) => `<i class="${i < state.wins.player ? 'won-p' : ''}"></i>`).join('')}<i class="sep"></i>${Array.from({ length: state.roundsToWin }, (_, i) => `<i class="${i < state.wins.opponent ? 'won-o' : ''}"></i>`).join('')}`;
    }
    // Action bar.
    const me = state.player;
    const holding = me.ballId !== null;
    const chip = this.el('ballchip');
    chip.classList.toggle('has', holding);
    const clockLeft = CONFIG.athlete.shotClock - me.holdTime;
    chip.classList.toggle('warn', holding && me.holdTime >= CONFIG.athlete.shotClockWarn);
    setText(this.el('ballText'), !holding ? 'Grab a ball' : me.holdTime >= CONFIG.athlete.shotClockWarn ? `Shot clock ${Math.ceil(clockLeft)}` : me.state === 'charge' ? (me.charge >= 1 ? 'MAX POWER!' : 'Release to throw') : 'Hold J to throw');
    chip.classList.toggle('charging', me.state === 'charge');
    chip.style.setProperty('--charge', String(me.state === 'charge' ? me.charge : 0));
    chip.classList.toggle('full', me.state === 'charge' && me.charge >= 1);
    this.el('stamina').style.transform = `scaleX(${me.stamina / 100})`;
    this.el('staminaWrap').classList.toggle('low', me.stamina < CONFIG.athlete.dodgeCost);
    this.el('danger').style.opacity = String(state.phase === 'live' && me.hearts === 1 && !practice ? 0.6 : 0);
  }

  private renderPause(state: Readonly<MatchState>): void {
    const p = getOpponent(state.opponentId);
    setText(this.el('pauseInfo'), state.mode === 'practice' ? 'Practice with Coach Bea' : `vs ${p.nickname} · Round ${state.round} · ${state.wins.player}–${state.wins.opponent}`);
    this.el('pauseRestart').hidden = state.mode === 'practice';
  }

  private renderResults(state: Readonly<MatchState>): void {
    const result = state.result;
    if (!result) return;
    const sig = `${state.elapsed}:${result.winner}`;
    if (sig === this.resultSignature) return;
    this.resultSignature = sig;
    const won = result.winner === 'player';
    if (state.mode !== 'practice' && this.played) { this.unlock = recordMatch(this.progress, state.opponentId, result, state.mode === 'career'); this.renderTitle(); }
    const p = getOpponent(state.opponentId);
    setText(this.el('resultEyebrow'), `FINAL · VS ${p.nickname.toUpperCase()}`);
    const title = this.el('resultTitle');
    setText(title, won ? 'VICTORY' : 'DEFEAT');
    title.dataset.result = won ? 'win' : 'loss';
    setText(this.el('resultMethod'), `ROUNDS ${result.playerRounds}–${result.opponentRounds}`);
    setText(this.el('resultDetail'), result.detail);
    const grade = gradeFor(state.player.stats, state.opponent.stats, won);
    this.el('resultGrade').innerHTML = `<small>GRADE</small><b>${grade}</b>`;
    this.el('resultGrade').dataset.grade = grade;
    this.el('compare').innerHTML = statRows(state.player.stats, state.opponent.stats);
    const unlock = this.el('unlock');
    if (won && this.unlock.champion) { unlock.hidden = false; unlock.innerHTML = '<b>🏆 CITY LEAGUE CHAMPION</b><span>You beat the Captain. The trophy is yours.</span>'; }
    else if (won && this.unlock.unlocked) { const n = getOpponent(this.unlock.unlocked); unlock.hidden = false; unlock.innerHTML = `<b>NEW RIVAL UNLOCKED</b><span>${n.nickname.toUpperCase()} · ${n.name} · ${n.team}</span>`; }
    else unlock.hidden = true;
    this.el('nextBtn').hidden = !(won && state.mode === 'career' && this.unlock.unlocked);
  }

  // ------------------------------------------------------------------ events

  handleEvent(event: MatchEvent): void {
    const me = (side: string) => side === 'player';
    switch (event.type) {
      case 'intro': this.announce(this.state?.mode === 'practice' ? 'PRACTICE' : `ROUND ${event.round}`, 'round', event.round === 1 && this.state?.mode !== 'practice' ? 2400 : 0); break;
      case 'whistle': this.announce(this.state?.mode === 'practice' ? 'CATCH!' : 'RUSH!', 'fight'); break;
      case 'hit':
        if (me(event.by)) this.callout(event.special ? 'FIREBALL!' : event.heavy ? 'SMASHED!' : 'HIT!', event.special ? 'gold big' : 'gold');
        else this.flash('hurt', event.heavy ? 0.5 : 0.3);
        break;
      case 'catch':
        if (me(event.side)) { this.callout(event.perfect ? 'PERFECT CATCH!' : 'CAUGHT!', event.perfect ? 'cyan big' : 'cyan'); this.flash('cyan', 0.2); }
        else this.callout(event.perfect ? 'PERFECT CATCH' : 'CAUGHT OUT', 'red');
        break;
      case 'block': if (me(event.side)) this.callout('BLOCKED', 'small'); break;
      case 'near-miss': if (me(event.side)) this.callout('CLOSE CALL!', 'cyan'); break;
      case 'special-ready':
        if (me(event.side)) this.toast('SPECIAL READY — press F with a ball', 'gold');
        else this.toast(`${this.state?.opponent.name ?? 'Rival'} has a FIREBALL ready`, 'red');
        break;
      case 'shot-clock': if (me(event.side)) this.toast('Shot clock! Throw it!', 'red'); break;
      case 'sudden-death': this.announce('SUDDEN DEATH', 'red'); break;
      case 'round-end':
        this.announce(event.winner === 'player' ? 'ROUND WON' : event.winner ? 'ROUND LOST' : 'DRAW', event.winner === 'player' ? 'gold' : 'red');
        break;
      case 'match-end': this.announce(event.result.winner === 'player' ? 'VICTORY' : 'DEFEAT', event.result.winner === 'player' ? 'gold' : 'red'); break;
      default: break;
    }
  }

  private announce(text: string, kind: string, delay = 0): void {
    const element = this.el('announce');
    if (this.announceTimer) clearTimeout(this.announceTimer);
    const show = () => {
      element.textContent = text;
      element.dataset.kind = kind;
      element.classList.remove('anim');
      void element.offsetWidth;
      element.classList.add('anim');
      this.announceTimer = window.setTimeout(() => { element.textContent = ''; }, 1500);
    };
    if (delay) this.announceTimer = window.setTimeout(show, delay); else show();
  }

  private callout(text: string, kind: string): void {
    const container = this.el('callouts');
    const element = document.createElement('div');
    element.className = `dd-callout ${kind}`;
    element.textContent = text;
    container.append(element);
    while (container.children.length > 2) container.firstElementChild?.remove();
    setTimeout(() => element.remove(), 1300);
  }

  private toast(text: string, kind = ''): void {
    const toast = this.el('toast');
    toast.textContent = text;
    toast.dataset.kind = kind;
    toast.classList.add('on');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => toast.classList.remove('on'), 2400);
  }

  private flash(kind: string, strength: number): void {
    if (this.current.reducedMotion) return;
    const element = this.el('flash');
    element.dataset.kind = kind;
    element.animate([{ opacity: Math.min(0.7, strength) }, { opacity: 0 }], { duration: 250 + strength * 300, easing: 'ease-out' });
  }
}

function setText(element: HTMLElement, text: string): void { if (element.textContent !== text) element.textContent = text; }

function statRows(a: MatchStats, b: MatchStats): string {
  const acc = (x: MatchStats) => (x.thrown ? Math.round(x.hits / x.thrown * 100) : 0);
  const rows: Array<[string, number, number, string?]> = [
    ['Hits', a.hits, b.hits], ['Throws', a.thrown, b.thrown], ['Accuracy', acc(a), acc(b), '%'], ['Catches', a.catches, b.catches],
    ['Perfect catches', a.perfectCatches, b.perfectCatches], ['Dodges', a.dodges, b.dodges], ['Blocks', a.blocks, b.blocks], ['Fireballs', a.specials, b.specials],
  ];
  return `<div class="dd-stat-head"><span class="home">YOU</span><span class="away">THEM</span></div>` + rows.map(([label, x, y, suffix = '']) => {
    const share = x + y ? x / (x + y) : 0.5;
    return `<div class="dd-stat"><b class="${x > y ? 'lead' : ''}">${x}${suffix}</b><span>${label}<i style="--share:${share}"></i></span><b class="${y > x ? 'lead' : ''}">${y}${suffix}</b></div>`;
  }).join('');
}

function gradeFor(me: MatchStats, them: MatchStats, won: boolean): string {
  const accuracy = me.thrown ? me.hits / me.thrown : 0;
  const score = accuracy * 40 + me.catches * 6 + me.perfectCatches * 6 + me.blocks * 3 + (me.hits - me.timesHit) * 4 + (won ? 25 : 0) - them.catches * 3;
  return score >= 80 ? 'S' : score >= 58 ? 'A' : score >= 38 ? 'B' : score >= 20 ? 'C' : 'D';
}
