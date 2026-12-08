import * as THREE from 'three';
import type { AssetBundle } from '../assets';
import { formatClock } from '../game/format';
import { getOpponent, PLAYER_LOOK } from '../game/roster';
import type { MatchEvent, MatchRenderer, MatchState, OpponentId, Side } from '../game/types';
import { AthleteRig } from './Athlete';
import { BallViews } from './Balls';
import { Effects } from './Effects';
import { Gym } from './Gym';
import { PostFX } from './PostFX';

export interface RenderOptions { cameraShake: boolean; reducedMotion: boolean; quality: 'high' | 'performance' }
type Shot = 'menu' | 'intro' | 'play' | 'point' | 'over';

const smooth = (a: number, b: number, x: number) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export class GameRenderer implements MatchRenderer {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 120);
  private readonly gym: Gym;
  private readonly balls = new BallViews();
  private readonly effects = new Effects();
  private readonly post: PostFX;
  private rigs: Record<Side, AthleteRig>;
  private opponentId: OpponentId = 'rookie';
  private options: RenderOptions = { cameraShake: true, reducedMotion: false, quality: 'high' };
  private readonly camPos = new THREE.Vector3(0, 6, 16);
  private readonly camLook = new THREE.Vector3(0, 1, 0);
  private shake = 0;
  private fovKick = 0;
  private time = 0;
  private shotTime = 0;
  private shot: Shot = 'menu';
  private lastState?: Readonly<MatchState>;
  private width = 1;
  private height = 1;
  private teamColors: Record<Side, THREE.Color> = { player: new THREE.Color(PLAYER_LOOK.kit), opponent: new THREE.Color(0xff6a2b) };
  private koSide: Side | null = null;

  constructor(container: HTMLElement, private readonly assets: AssetBundle) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.domElement.setAttribute('aria-label', '3D dodgeball court');
    container.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color(0x0a0c12);
    this.scene.fog = new THREE.Fog(0x0a0c12, 26, 60);
    const opponent = getOpponent('rookie');
    this.gym = new Gym(this.renderer, this.scene, PLAYER_LOOK.kit, opponent.look.kit);
    this.scene.add(this.gym.group, this.balls.group, this.effects.group);
    this.rigs = { player: this.makeRig('player'), opponent: this.makeRig('opponent') };
    this.post = new PostFX(this.renderer, this.scene, this.camera);
    new ResizeObserver(() => this.resize(container.clientWidth, container.clientHeight)).observe(container);
    this.resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  }

  private makeRig(side: Side): AthleteRig {
    const look = side === 'player' ? PLAYER_LOOK : getOpponent(this.opponentId).look;
    const rig = new AthleteRig(this.assets, look, side);
    this.scene.add(rig.root);
    return rig;
  }

  setOpponent(id: OpponentId): void {
    if (id === this.opponentId) return;
    this.opponentId = id;
    this.scene.remove(this.rigs.opponent.root);
    this.rigs.opponent.dispose();
    this.rigs.opponent = this.makeRig('opponent');
    const look = getOpponent(id).look;
    this.teamColors.opponent = new THREE.Color(look.kit);
    this.gym.setTeams(PLAYER_LOOK.kit, look.kit);
  }

  setOptions(options: RenderOptions): void {
    this.options = { ...options };
    const high = options.quality === 'high';
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, high ? 2 : 1));
    this.renderer.shadowMap.enabled = high;
    this.gym.setShadows(high);
    this.resize(this.width, this.height);
  }

  private shotFor(state: Readonly<MatchState>): Shot {
    switch (state.phase) {
      case 'ready': return 'menu';
      case 'intro': return 'intro';
      case 'point': return 'point';
      case 'over': return 'over';
      default: return 'play';
    }
  }

  render(state: Readonly<MatchState>, delta: number): void {
    const dt = state.paused ? 0 : delta;
    const simDt = dt * Math.max(0.3, state.timeScale);
    this.lastState = state;
    this.time += dt;
    if (state.phase !== 'ready' && state.opponentId !== this.opponentId) this.setOpponent(state.opponentId);
    const shot = this.shotFor(state);
    if (shot !== this.shot) { this.shot = shot; this.shotTime = 0; if (shot === 'over' && state.result?.winner === 'player') this.effects.confetti(new THREE.Vector3(0, 0, 3)); }
    this.shotTime += dt;
    if (state.phase === 'ready') {
      // Menu: both athletes warming up at centre court.
      state.player.x = -1.1; state.player.z = 1.4; state.opponent.x = 1.1; state.opponent.z = -1.4;
    }
    this.rigs.player.update(state.player, state, simDt);
    this.rigs.opponent.update(state.opponent, state, simDt);
    this.balls.update(state, this.rigs, this.camera, simDt, this.teamColors);
    this.gym.update(dt, shot === 'over');
    this.effects.update(simDt);
    this.updateScoreboard(state);
    this.updateCamera(state, dt);
    if (this.options.quality === 'high') this.post.render(dt, state.phase === 'ready' ? 100 : 100 - (3 - state.player.hearts) * 25, this.options.reducedMotion);
    else this.renderer.render(this.scene, this.camera);
  }

  private updateScoreboard(state: Readonly<MatchState>): void {
    const opponent = getOpponent(state.opponentId);
    const banner = state.phase === 'ready' ? 'CITY LEAGUE · TONIGHT'
      : state.mode === 'practice' ? 'PRACTICE'
        : state.suddenDeath ? 'SUDDEN DEATH'
          : state.phase === 'over' ? (state.result?.winner === 'player' ? 'HOME TEAM WINS' : `${opponent.nickname.toUpperCase()} WINS`)
            : `ROUND ${state.round}`;
    const clock = state.mode === 'practice' || state.phase === 'ready' ? '—' : formatClock(state.timeRemaining);
    this.gym.scoreboard.draw('HOME', opponent.nickname.toUpperCase(), state.wins.player, state.wins.opponent, clock, banner, hex(PLAYER_LOOK.kit), hex(opponent.look.kit));
  }

  private updateCamera(state: Readonly<MatchState>, dt: number): void {
    const p = this.rigs.player.root.position;
    const o = this.rigs.opponent.root.position;
    const desired = new THREE.Vector3();
    const look = new THREE.Vector3();
    const portrait = this.camera.aspect < 1;
    let fov = portrait ? 70 : 50;
    let rate = 6;
    const play = () => {
      desired.set(p.x * 0.55, portrait ? 7.4 : 3.9, Math.min(p.z + (portrait ? 7 : 5.2), 15));
      look.set(p.x * 0.35 + o.x * 0.15, portrait ? -0.2 : 0.9, p.z - (portrait ? 5 : 6.5));
    };
    switch (this.shot) {
      case 'menu': {
        const a = this.time * 0.08;
        desired.set(Math.sin(a) * 11, 4.2 + Math.sin(this.time * 0.2) * 0.6, Math.cos(a) * 11);
        look.set(0, 1.1, 0);
        rate = 2.5;
        fov = portrait ? 72 : 46;
        break;
      }
      case 'intro': {
        play();
        const gameplay = desired.clone();
        const gameplayLook = look.clone();
        const t = this.shotTime;
        if (state.round === 1 && state.mode !== 'practice') {
          const head = this.rigs.opponent.headPosition(new THREE.Vector3());
          const close = new THREE.Vector3(o.x + 0.6, head.y + 0.05, o.z + 2.6 - t * 0.15);
          const blend = smooth(2.2, 3.9, t);
          desired.copy(close).lerp(gameplay, blend);
          look.copy(head).setY(head.y - 0.15).lerp(gameplayLook, blend);
          fov = 38 + blend * 12;
          rate = t < 0.1 ? 1000 : 3 + blend * 5;
        } else {
          const blend = smooth(0.2, 1.8, t);
          desired.set(0, 11, 4).lerp(gameplay, blend);
          look.set(0, 0, -1).lerp(gameplayLook, blend);
          rate = t < 0.1 ? 1000 : 4;
        }
        break;
      }
      case 'play':
        play();
        break;
      case 'point':
      case 'over': {
        const focusSide: Side = this.shot === 'over' ? (state.result?.winner ?? 'player') : this.koSide && this.shotTime < 1.6 ? this.koSide : (state.roundWinner ?? 'player');
        const focus = this.rigs[focusSide].root.position;
        const a = this.time * 0.25 + (focusSide === 'player' ? 0 : Math.PI);
        const radius = this.shot === 'over' ? 4.2 : 4.8;
        desired.set(focus.x + Math.sin(a) * radius, 2.1, focus.z + Math.cos(a) * radius);
        look.copy(focus).setY(this.koSide === focusSide && this.shotTime < 1.6 ? 0.5 : 1.2);
        rate = 2.5;
        fov = 44;
        break;
      }
    }
    const k = Math.min(1, 1 - Math.exp(-dt * rate));
    this.camPos.lerp(desired, k);
    this.camLook.lerp(look, k);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.fovKick = Math.max(0, this.fovKick - dt * 12);
    const shake = this.options.cameraShake && !this.options.reducedMotion ? this.shake : 0;
    this.camera.position.copy(this.camPos);
    this.camera.position.x += Math.sin(this.time * 71) * shake * 0.4;
    this.camera.position.y += Math.cos(this.time * 89) * shake * 0.3;
    const target = fov - (this.options.reducedMotion ? 0 : this.fovKick);
    this.camera.fov += (target - this.camera.fov) * Math.min(1, dt * 10);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.camLook);
  }

  handleEvent(event: MatchEvent): void {
    const state = this.lastState;
    const motion = this.options.cameraShake && !this.options.reducedMotion;
    const ballPos = (id: number) => {
      const ball = state?.balls.find((entry) => entry.id === id);
      return ball ? new THREE.Vector3(ball.x, ball.y, ball.z) : new THREE.Vector3();
    };
    switch (event.type) {
      case 'hit': {
        const rig = this.rigs[event.side];
        rig.impact(event.heavy);
        const point = ballPos(event.ball);
        const dir = new THREE.Vector3(0, 0, event.side === 'player' ? 1 : -1);
        this.effects.impact(point, dir, event.heavy ? 1.6 : 1, event.special ? 'power' : 'hit');
        if (motion) this.shake = Math.max(this.shake, event.special ? 0.35 : event.heavy ? 0.22 : 0.12);
        this.fovKick = Math.max(this.fovKick, event.special ? 6 : 2.5);
        this.post.pulse(event.special ? 2.4 : 1.4, event.side === 'player');
        this.gym.excite(event.special ? 0.9 : 0.35);
        break;
      }
      case 'catch': {
        const point = ballPos(event.ball);
        this.effects.impact(point, new THREE.Vector3(0, 0, event.side === 'player' ? -1 : 1), event.perfect ? 1.2 : 0.6, event.perfect ? 'parry' : 'block');
        if (event.perfect) { this.post.flash(0.05, 0.12, 0.2); this.fovKick = Math.max(this.fovKick, 4); }
        this.gym.excite(event.perfect ? 0.8 : 0.5);
        this.gym.flashBurst(event.perfect ? 20 : 8);
        break;
      }
      case 'block':
        this.effects.impact(ballPos(event.ball), new THREE.Vector3(0, 1, 0), 0.6, 'block');
        if (motion) this.shake = Math.max(this.shake, 0.06);
        break;
      case 'near-miss':
        this.gym.excite(0.3);
        if (event.side === 'player') this.post.flash(0.02, 0.06, 0.12);
        break;
      case 'throw':
        if (event.special) { this.post.flash(0.25, 0.12, 0.0); this.gym.excite(0.6); }
        break;
      case 'ko':
        this.koSide = event.side;
        this.gym.excite(1.2);
        this.gym.flashBurst(35);
        if (motion) this.shake = 0.4;
        window.setTimeout(() => this.effects.dust(this.rigs[event.side].root.position.clone()), 700);
        break;
      case 'intro':
        this.koSide = null;
        this.gym.excite(0.5);
        break;
      case 'whistle':
        this.gym.excite(0.6);
        this.gym.flashBurst(10);
        break;
      case 'match-end':
        this.gym.excite(1.3);
        this.gym.flashBurst(40);
        break;
      default:
        break;
    }
  }

  get domElement(): HTMLCanvasElement { return this.renderer.domElement; }

  diagnostics(): { missingClips: string[] } {
    return { missingClips: [...new Set([...this.rigs.player.missing, ...this.rigs.opponent.missing])] };
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height, false);
    this.post.setSize(this.width, this.height, this.renderer.getPixelRatio());
  }
}
