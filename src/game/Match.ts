import { OpponentAI } from './ai';
import { CONFIG } from './config';
import { clamp, Random } from './math';
import { getOpponent, type OpponentProfile } from './roster';
import type {
  Athlete, AthleteCommand, Ball, MatchEvent, MatchOptions, MatchRenderer, MatchResult, MatchState, MatchStats, Side,
} from './types';

const A = CONFIG.athlete;
const B = CONFIG.ball;
const C = CONFIG.court;
const BALL_SPOTS = [-3.4, 0, 3.4];
export const LIMITS = { x: C.wallX - 0.5, z: C.wallZ - 0.5 };

const emptyStats = (): MatchStats => ({ thrown: 0, hits: 0, catches: 0, perfectCatches: 0, dodges: 0, blocks: 0, specials: 0, timesHit: 0 });
export const other = (side: Side): Side => (side === 'player' ? 'opponent' : 'player');
export const homeZ = (side: Side) => (side === 'player' ? 1 : -1);

/** Fixed-step dodgeball simulation. Renderer, UI and audio only read state and events. */
export class DodgeballMatch {
  state: MatchState;
  profile: OpponentProfile;
  private renderer?: MatchRenderer;
  private readonly random: Random;
  private readonly ai: OpponentAI;
  private events: MatchEvent[] = [];
  private accumulator = 0;
  private slowMo = 0;
  private freeze = 0;
  private playerCommand: AthleteCommand = {};
  private readonly lastThrowHeld: Record<Side, boolean> = { player: false, opponent: false };
  private readonly lastCurve: Record<Side, number> = { player: 0, opponent: 0 };
  private nextBallId = 0;
  private drillFeed = 0;

  constructor(renderer?: MatchRenderer, seed?: number) {
    this.renderer = renderer;
    this.random = new Random(seed);
    this.profile = getOpponent('rookie');
    this.ai = new OpponentAI(this.profile.ai, this.random);
    this.state = this.createState({ mode: 'quick', opponent: 'rookie' });
  }

  attachRenderer(renderer: MatchRenderer): void { this.renderer = renderer; }

  private createAthlete(side: Side, name: string): Athlete {
    return {
      side, name, x: 0, z: homeZ(side) * 7.2, vx: 0, vz: 0, facing: side === 'player' ? Math.PI : 0,
      state: 'idle', stateTime: 0, hearts: CONFIG.hearts, stamina: A.staminaMax, special: 0,
      ballId: null, holdTime: 0, charge: 0, curve: 0, catchTimer: 0, catchCooldown: 0,
      dodgeTimer: 0, dodgeCooldown: 0, dodgeDir: 1, invulnerable: 0, ducking: false, sprinting: false,
      stats: emptyStats(),
    };
  }

  private createState(options: MatchOptions): MatchState {
    const profile = getOpponent(options.opponent);
    const practice = options.mode === 'practice';
    const seconds = practice ? 0 : options.roundSeconds ?? CONFIG.roundSeconds;
    return {
      phase: 'ready', paused: false, mode: options.mode, opponentId: profile.id, round: 0,
      roundsToWin: practice ? 99 : CONFIG.roundsToWin, wins: { player: 0, opponent: 0 },
      roundSeconds: seconds, timeRemaining: seconds, suddenDeath: false, phaseTime: 0, phaseRemaining: 0,
      player: this.createAthlete('player', 'YOU'), opponent: this.createAthlete('opponent', profile.nickname.toUpperCase()),
      balls: [], roundWinner: null, result: null, timeScale: 1, elapsed: 0, message: '',
    };
  }

  start(options: MatchOptions): void {
    this.profile = getOpponent(options.opponent);
    this.ai.reset(this.profile.ai);
    this.state = this.createState(options);
    this.events = [];
    this.accumulator = 0;
    this.slowMo = 0;
    this.freeze = 0;
    this.playerCommand = {};
    this.startRound(1);
  }

  rematch(): void { this.start({ mode: this.state.mode, opponent: this.state.opponentId, roundSeconds: this.state.roundSeconds || undefined }); }
  quit(): void { this.state = this.createState({ mode: 'quick', opponent: this.state.opponentId }); this.events = []; }
  togglePause(force?: boolean): void { if (this.state.phase !== 'ready' && this.state.phase !== 'over') this.state.paused = force ?? !this.state.paused; }
  drainEvents(): MatchEvent[] { return this.events.splice(0); }

  commandPlayer(command: AthleteCommand): void {
    // One-shot presses survive until a fixed step consumes them.
    this.playerCommand = {
      ...command,
      catchPressed: Boolean(command.catchPressed || this.playerCommand.catchPressed),
      dodgePressed: Boolean(command.dodgePressed || this.playerCommand.dodgePressed),
      specialPressed: Boolean(command.specialPressed || this.playerCommand.specialPressed),
    };
  }

  private emit(event: MatchEvent): void { this.events.push(event); }

  update(delta: number): void {
    const raw = clamp(Number.isFinite(delta) ? delta : 0, 0, 0.1);
    this.renderer?.render(this.state, raw);
    if (this.state.paused || this.state.phase === 'ready' || this.state.phase === 'over') return;
    if (this.freeze > 0) { this.freeze -= raw; this.state.timeScale = 0.05; return; }
    const scale = this.slowMo > 0 ? 0.32 : 1;
    this.slowMo = Math.max(0, this.slowMo - raw);
    this.state.timeScale = scale;
    this.accumulator = Math.min(0.25, this.accumulator + raw * scale);
    while (this.accumulator >= CONFIG.fixedStep) {
      this.accumulator -= CONFIG.fixedStep;
      this.step(CONFIG.fixedStep);
      if ((this.state.phase as string) === 'over') break;
    }
  }

  // ---------------------------------------------------------------- flow

  private startRound(round: number): void {
    const s = this.state;
    s.round = round;
    s.phase = 'intro';
    s.phaseTime = 0;
    s.phaseRemaining = round === 1 && s.mode !== 'practice' ? CONFIG.introSeconds + 1.2 : CONFIG.introSeconds;
    s.timeRemaining = s.roundSeconds;
    s.suddenDeath = false;
    s.roundWinner = null;
    s.message = s.mode === 'practice' ? 'Practice' : `Round ${round}`;
    for (const athlete of [s.player, s.opponent]) {
      const special = athlete.special;
      Object.assign(athlete, this.createAthlete(athlete.side, athlete.name), { stats: athlete.stats, special: special * 0.5 });
    }
    s.balls = BALL_SPOTS.map((x) => this.makeBall(x, B.radius, 0));
    this.ai.interrupt();
    this.lastThrowHeld.player = this.lastThrowHeld.opponent = false;
    this.emit({ type: 'intro', round });
  }

  private makeBall(x: number, y: number, z: number): Ball {
    return { id: this.nextBallId++, x, y, z, vx: 0, vy: 0, vz: 0, state: 'loose', holder: null, thrower: null, power: 0, special: false, spin: 0, age: 0, grazed: false };
  }

  private step(dt: number): void {
    const s = this.state;
    s.elapsed += dt;
    s.phaseTime += dt;
    if (s.phase === 'intro') {
      s.phaseRemaining -= dt;
      for (const athlete of [s.player, s.opponent]) this.face(athlete);
      if (s.phaseRemaining <= 0) {
        s.phase = 'live';
        s.phaseTime = 0;
        s.message = s.mode === 'practice' ? 'Catch, dodge and duck Coach\'s throws' : 'Go!';
        this.emit({ type: 'whistle', round: s.round });
      }
      return;
    }
    if (s.phase === 'point') {
      s.phaseRemaining -= dt;
      this.updateBalls(dt);
      for (const athlete of [s.player, s.opponent]) this.tickTimers(athlete, dt);
      if (s.phaseRemaining <= 0) this.afterPoint();
      return;
    }
    // Live play.
    const aiCommand = this.ai.update(dt, s.opponent, s.player, s.balls, s.mode === 'practice');
    this.updateAthlete(s.player, this.playerCommand, dt);
    this.updateAthlete(s.opponent, aiCommand, dt);
    this.playerCommand = { moveX: this.playerCommand.moveX, moveZ: this.playerCommand.moveZ, sprint: this.playerCommand.sprint, throwHeld: this.playerCommand.throwHeld, duck: this.playerCommand.duck };
    this.updateBalls(dt);
    if (s.phase !== 'live') return;
    if (s.mode === 'practice') { this.practiceUpkeep(dt); return; }
    if (!s.suddenDeath) {
      s.timeRemaining = Math.max(0, s.timeRemaining - dt);
      if (s.timeRemaining <= 0) this.timeUp();
    }
  }

  private timeUp(): void {
    const s = this.state;
    if (s.player.hearts === s.opponent.hearts) {
      s.suddenDeath = true;
      s.player.hearts = s.opponent.hearts = 1;
      s.message = 'Sudden death — next hit wins';
      this.emit({ type: 'sudden-death' });
      return;
    }
    this.endRound(s.player.hearts > s.opponent.hearts ? 'player' : 'opponent', 'time');
  }

  private endRound(winner: Side | null, reason: 'ko' | 'time'): void {
    const s = this.state;
    if (s.phase !== 'live') return;
    s.phase = 'point';
    s.phaseTime = 0;
    s.phaseRemaining = CONFIG.pointSeconds;
    s.roundWinner = winner;
    if (winner) {
      s.wins[winner] += 1;
      const champ = s[winner];
      if (champ.state !== 'down' && champ.state !== 'ko') this.setState(champ, 'celebrate');
    }
    s.message = winner === 'player' ? 'Round to you' : winner ? `Round to ${s.opponent.name}` : 'Round drawn';
    this.emit({ type: 'round-end', winner, round: s.round, reason });
  }

  private afterPoint(): void {
    const s = this.state;
    const winner = s.wins.player >= s.roundsToWin ? 'player' : s.wins.opponent >= s.roundsToWin ? 'opponent' : null;
    if (!winner) { this.startRound(s.round + 1); return; }
    const result: MatchResult = {
      winner, playerRounds: s.wins.player, opponentRounds: s.wins.opponent,
      detail: winner === 'player' ? `You beat ${this.profile.name} ${s.wins.player}–${s.wins.opponent}` : `${this.profile.name} wins ${s.wins.opponent}–${s.wins.player}`,
    };
    s.phase = 'over';
    s.result = result;
    s.timeScale = 1;
    s.message = result.detail;
    this.emit({ type: 'match-end', result });
  }

  // ---------------------------------------------------------------- athletes

  private setState(athlete: Athlete, state: Athlete['state']): void {
    athlete.state = state;
    athlete.stateTime = 0;
  }

  private face(athlete: Athlete): void {
    const target = this.state[other(athlete.side)];
    athlete.facing = Math.atan2(target.x - athlete.x, target.z - athlete.z);
  }

  private tickTimers(athlete: Athlete, dt: number): void {
    athlete.stateTime += dt;
    athlete.catchTimer = Math.max(0, athlete.catchTimer - dt);
    athlete.catchCooldown = Math.max(0, athlete.catchCooldown - dt);
    athlete.dodgeTimer = Math.max(0, athlete.dodgeTimer - dt);
    athlete.dodgeCooldown = Math.max(0, athlete.dodgeCooldown - dt);
    athlete.invulnerable = Math.max(0, athlete.invulnerable - dt);
  }

  private busy(athlete: Athlete): boolean {
    return ['pickup', 'throw', 'dodge', 'hit', 'down', 'ko', 'celebrate'].includes(athlete.state);
  }

  private updateAthlete(a: Athlete, cmd: AthleteCommand, dt: number): void {
    this.tickTimers(a, dt);
    // Timed states resolve first.
    if (a.state === 'pickup' && a.stateTime >= A.pickupTime) this.setState(a, 'idle');
    if (a.state === 'throw' && a.stateTime >= A.throwRecover) this.setState(a, 'idle');
    if (a.state === 'dodge' && a.dodgeTimer <= 0) this.setState(a, 'idle');
    if (a.state === 'hit' && a.stateTime >= A.hitStun) this.setState(a, 'idle');
    if (a.state === 'down' && a.stateTime >= A.knockdown) this.setState(a, 'idle');
    if (a.state === 'catch' && a.catchTimer <= 0) this.setState(a, 'idle');
    if (a.state === 'ko' || a.state === 'celebrate') { a.vx *= 0.9; a.vz *= 0.9; return; }

    const free = !this.busy(a);
    // Catch / block.
    if (cmd.catchPressed && free && a.catchCooldown <= 0 && a.state !== 'charge') {
      a.catchTimer = A.catchWindow;
      a.catchCooldown = A.catchWindow + A.catchCooldown;
      a.ducking = false;
      this.setState(a, 'catch');
    }
    // Dodge roll.
    if (cmd.dodgePressed && !this.busy(a) && a.dodgeCooldown <= 0 && a.stamina >= A.dodgeCost && a.state !== 'charge') {
      const mx = cmd.moveX ?? 0;
      a.dodgeDir = Math.abs(mx) > 0.2 ? Math.sign(mx) : (a.x > 0 ? -1 : 1);
      a.dodgeTimer = A.dodgeDuration;
      a.dodgeCooldown = A.dodgeDuration + A.dodgeCooldown;
      a.stamina -= A.dodgeCost;
      a.ducking = false;
      a.catchTimer = 0;
      this.setState(a, 'dodge');
      a.stats.dodges += 1;
      this.emit({ type: 'dodge', side: a.side });
    }
    // Duck.
    a.ducking = Boolean(cmd.duck) && (a.state === 'idle' || a.state === 'move' || a.state === 'duck');
    if (a.ducking && a.state !== 'duck') this.setState(a, 'duck');
    if (!a.ducking && a.state === 'duck') this.setState(a, 'idle');

    // Throwing.
    const held = Boolean(cmd.throwHeld);
    if (a.ballId !== null) {
      a.holdTime += dt;
      if (cmd.specialPressed && a.special >= 100 && !this.busy(a)) {
        this.throwBall(a, 1, true);
      } else if (held && !this.lastThrowHeld[a.side] && (a.state === 'idle' || a.state === 'move' || a.state === 'duck' || a.state === 'catch')) {
        this.setState(a, 'charge');
        a.charge = 0;
        a.catchTimer = 0;
        this.emit({ type: 'charge', side: a.side });
      }
      if (a.state === 'charge') {
        a.charge = Math.min(1, a.charge + dt / A.chargeTime);
        this.lastCurve[a.side] = cmd.moveX ?? 0;
        if (!held) this.throwBall(a, a.charge, false);
      }
      if (a.ballId !== null) {
        const before = a.holdTime - dt;
        if (before < A.shotClockWarn && a.holdTime >= A.shotClockWarn) this.emit({ type: 'shot-clock', side: a.side, seconds: A.shotClock - A.shotClockWarn });
        if (a.holdTime >= A.shotClock && !this.busy(a)) this.throwBall(a, Math.max(0.2, a.charge), false);
      }
    } else if (a.state === 'charge') {
      this.setState(a, 'idle');
    }
    this.lastThrowHeld[a.side] = held;

    // Pick up loose balls on your half.
    if (a.ballId === null && (a.state === 'idle' || a.state === 'move' || a.state === 'duck')) {
      const ball = this.reachableBall(a);
      if (ball) {
        ball.state = 'held';
        ball.holder = a.side;
        ball.thrower = null;
        ball.vx = ball.vy = ball.vz = 0;
        a.ballId = ball.id;
        a.holdTime = 0;
        a.ducking = false;
        this.setState(a, 'pickup');
        this.emit({ type: 'pickup', side: a.side, ball: ball.id });
      }
    }

    // Movement.
    let speed: number = A.speed * (a.side === 'opponent' ? this.profile.ai.speed : 1);
    a.sprinting = false;
    if (cmd.sprint && a.stamina > 5 && (a.state === 'idle' || a.state === 'move')) { speed = A.sprintSpeed; a.sprinting = true; }
    if (a.state === 'charge') speed = A.chargeSpeed;
    if (a.state === 'duck') speed = A.duckSpeed;
    if (a.state === 'catch') speed *= 0.45;
    let mx = clamp(cmd.moveX ?? 0, -1, 1);
    let mz = clamp(cmd.moveZ ?? 0, -1, 1);
    const length = Math.hypot(mx, mz);
    if (length > 1) { mx /= length; mz /= length; }
    let tx = mx * speed;
    let tz = mz * speed;
    if (a.state === 'dodge') { tx = a.dodgeDir * A.dodgeSpeed * (0.4 + a.dodgeTimer / A.dodgeDuration); tz = 0; }
    if (a.state === 'hit' || a.state === 'down' || a.state === 'pickup' || a.state === 'throw') { tx *= a.state === 'throw' ? 0.3 : 0; tz *= a.state === 'throw' ? 0.3 : 0; }
    const accel = a.state === 'dodge' ? 60 : A.accel;
    a.vx += clamp(tx - a.vx, -accel * dt, accel * dt);
    a.vz += clamp(tz - a.vz, -accel * dt, accel * dt);
    a.x = clamp(a.x + a.vx * dt, -LIMITS.x, LIMITS.x);
    const zMin = a.side === 'player' ? C.centerMargin : -LIMITS.z;
    const zMax = a.side === 'player' ? LIMITS.z : -C.centerMargin;
    a.z = clamp(a.z + a.vz * dt, zMin, zMax);
    if (a.state === 'idle' && Math.hypot(a.vx, a.vz) > 0.4) this.setState(a, 'move');
    if (a.state === 'move' && Math.hypot(a.vx, a.vz) <= 0.4) this.setState(a, 'idle');
    // Stamina.
    if (a.sprinting && Math.hypot(a.vx, a.vz) > 1) a.stamina = Math.max(0, a.stamina - A.sprintCost * dt);
    else if (a.state !== 'dodge') a.stamina = Math.min(A.staminaMax, a.stamina + A.staminaRegen * dt);
    this.face(a);
  }

  private reachableBall(a: Athlete): Ball | undefined {
    let best: Ball | undefined;
    let bestDistance: number = A.pickupRadius;
    for (const ball of this.state.balls) {
      if (ball.state !== 'loose' || ball.y > 0.7) continue;
      if (Math.hypot(ball.vx, ball.vz) > B.pickupSpeed) continue;
      const onSide = a.side === 'player' ? ball.z > -C.centerMargin : ball.z < C.centerMargin;
      if (!onSide) continue;
      const d = Math.hypot(ball.x - a.x, ball.z - a.z);
      if (d < bestDistance) { best = ball; bestDistance = d; }
    }
    return best;
  }

  /** Release a held ball toward the opponent, leading their movement. */
  private throwBall(a: Athlete, charge: number, special: boolean): void {
    const ball = this.state.balls.find((entry) => entry.id === a.ballId);
    if (!ball) { a.ballId = null; return; }
    const target = this.state[other(a.side)];
    const speed = special ? B.specialSpeed : B.minSpeed + (B.maxSpeed - B.minSpeed) * charge;
    const forwardX = Math.sin(a.facing);
    const forwardZ = Math.cos(a.facing);
    const sx = a.x + forwardX * 0.35 + forwardZ * -0.25;
    const sz = a.z + forwardZ * 0.35 - forwardX * -0.25;
    const sy = 1.75;
    const distance = Math.hypot(target.x - sx, target.z - sz);
    const t = distance / speed;
    // Lead the target, aim low at duckers.
    let ax = target.x + target.vx * t * 0.85;
    let az = target.z + target.vz * t * 0.85;
    const ay = target.ducking ? 0.75 : 1.2;
    const error = a.side === 'opponent' ? this.profile.ai.inaccuracy : Math.min(0.9, Math.hypot(a.vx, a.vz) * 0.12) * (1 - charge * 0.5);
    ax += (this.random.next() - 0.5) * 2 * error;
    // Curve: lateral input at release bends the ball; pre-compensate so it still arrives.
    let spin = 0;
    const curveInput = a.side === 'opponent' ? a.curve : this.lastCurve.player;
    if (!special && Math.abs(curveInput) > 0.3 && charge > 0.25) spin = Math.sign(curveInput) * Math.min(1, charge * 1.4);
    if (special) spin = (this.random.next() < 0.5 ? -1 : 1) * 0.6;
    const dirX = (ax - sx) / (distance || 1);
    const dirZ = (az - sz) / (distance || 1);
    const sideways = 0.5 * spin * B.curveAccel * t * t;
    ax -= -dirZ * sideways;
    az -= dirX * sideways;
    const dx = ax - sx;
    const dz = az - sz;
    const horizontal = Math.hypot(dx, dz) || 1;
    const flight = horizontal / speed;
    ball.state = 'live';
    ball.holder = null;
    ball.thrower = a.side;
    ball.power = charge;
    ball.special = special;
    ball.spin = spin;
    ball.age = 0;
    ball.grazed = false;
    ball.x = sx; ball.y = sy; ball.z = sz;
    ball.vx = dx / flight;
    ball.vz = dz / flight;
    ball.vy = (ay - sy + 0.5 * CONFIG.gravity * flight * flight) / flight;
    a.ballId = null;
    a.charge = 0;
    a.curve = 0;
    a.holdTime = 0;
    if (special) { a.special = 0; a.stats.specials += 1; }
    a.stats.thrown += 1;
    this.setState(a, 'throw');
    this.emit({ type: 'throw', side: a.side, ball: ball.id, power: charge, special, curve: spin });
  }

  private gainSpecial(a: Athlete, amount: number): void {
    const before = a.special;
    a.special = Math.min(100, a.special + amount);
    if (before < 100 && a.special >= 100) this.emit({ type: 'special-ready', side: a.side });
  }

  // ---------------------------------------------------------------- balls

  private updateBalls(dt: number): void {
    const s = this.state;
    for (const ball of s.balls) {
      ball.age += dt;
      if (ball.state === 'held') {
        const holder = ball.holder ? s[ball.holder] : null;
        if (holder) {
          ball.x = holder.x + Math.sin(holder.facing) * 0.3;
          ball.z = holder.z + Math.cos(holder.facing) * 0.3;
          ball.y = 1.1;
        }
        continue;
      }
      ball.vy -= CONFIG.gravity * dt;
      if (ball.state === 'live' && ball.spin !== 0) {
        const h = Math.hypot(ball.vx, ball.vz) || 1;
        ball.vx += (-ball.vz / h) * ball.spin * B.curveAccel * dt;
        ball.vz += (ball.vx / h) * ball.spin * B.curveAccel * dt;
      }
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.z += ball.vz * dt;
      if (ball.state === 'live') this.collideAthletes(ball);
      // Floor.
      if (ball.y < B.radius) {
        ball.y = B.radius;
        if (Math.abs(ball.vy) > 1.2) this.emit({ type: 'bounce', ball: ball.id, speed: Math.abs(ball.vy), wall: false });
        ball.vy = Math.abs(ball.vy) * B.restitution;
        if (ball.vy < 0.6) ball.vy = 0;
        ball.vx *= B.floorFriction;
        ball.vz *= B.floorFriction;
        this.killBall(ball);
      }
      if (ball.y <= B.radius + 0.001) {
        const roll = Math.max(0, 1 - 1.4 * dt);
        ball.vx *= roll;
        ball.vz *= roll;
        if (Math.hypot(ball.vx, ball.vz) < 0.05) { ball.vx = 0; ball.vz = 0; }
      }
      // Padded gym walls.
      for (const [axis, limit] of [['x', C.wallX], ['z', C.wallZ]] as const) {
        const velocity = axis === 'x' ? 'vx' : 'vz';
        if (Math.abs(ball[axis]) > limit - B.radius) {
          ball[axis] = Math.sign(ball[axis]) * (limit - B.radius);
          if (Math.abs(ball[velocity]) > 1.5) this.emit({ type: 'bounce', ball: ball.id, speed: Math.abs(ball[velocity]), wall: true });
          ball[velocity] = -ball[velocity] * 0.5;
          this.killBall(ball);
        }
      }
    }
  }

  private killBall(ball: Ball): void {
    if (ball.state !== 'live') return;
    ball.state = 'loose';
    ball.spin = 0;
    ball.special = false;
  }

  private collideAthletes(ball: Ball): void {
    const s = this.state;
    const target = s[other(ball.thrower ?? 'player')];
    if (s.phase !== 'live' || target.state === 'ko') return;
    const dx = ball.x - target.x;
    const dz = ball.z - target.z;
    const horizontal = Math.hypot(dx, dz);
    const top = target.ducking ? A.duckHeight : A.height;
    const inHeight = ball.y > -B.radius && ball.y < top + B.radius;
    // Near misses reward slick defence.
    if (!ball.grazed && horizontal < 0.75 && ball.y < A.height + 0.2 && (target.state === 'dodge' || target.ducking) && !(horizontal < A.radius + B.radius && inHeight)) {
      ball.grazed = true;
      this.gainSpecial(target, CONFIG.special.nearMiss);
      this.slowMo = Math.max(this.slowMo, 0.35);
      this.emit({ type: 'near-miss', side: target.side, ball: ball.id });
      return;
    }
    if (horizontal > A.radius + B.radius || !inHeight) return;
    const dodging = target.state === 'dodge' && target.dodgeTimer < A.dodgeDuration - A.dodgeInvulnerable[0] && target.dodgeTimer > A.dodgeDuration - A.dodgeInvulnerable[1];
    if (dodging || target.invulnerable > 0) {
      if (!ball.grazed && dodging) {
        ball.grazed = true;
        this.gainSpecial(target, CONFIG.special.nearMiss);
        this.slowMo = Math.max(this.slowMo, 0.35);
        this.emit({ type: 'near-miss', side: target.side, ball: ball.id });
      }
      return;
    }
    const thrower = s[ball.thrower ?? 'player'];
    // Catch or block: the ball must arrive from in front.
    const facingDot = (Math.sin(target.facing) * -ball.vx + Math.cos(target.facing) * -ball.vz) / (Math.hypot(ball.vx, ball.vz) || 1);
    if (target.catchTimer > 0 && facingDot > 0.2) {
      const sincePress = A.catchWindow - target.catchTimer;
      const perfect = sincePress <= A.perfectCatch;
      if (target.ballId !== null) {
        // Hands full: deflect with the held ball.
        ball.vx *= -0.3; ball.vz *= -0.3; ball.vy = 3;
        this.killBall(ball);
        target.stats.blocks += 1;
        target.catchTimer = 0;
        this.gainSpecial(target, CONFIG.special.block);
        this.freeze = 0.05;
        this.emit({ type: 'block', side: target.side, ball: ball.id });
        return;
      }
      if (!ball.special || perfect) {
        ball.state = 'held';
        ball.holder = target.side;
        ball.thrower = null;
        ball.special = false;
        ball.spin = 0;
        ball.vx = ball.vy = ball.vz = 0;
        target.ballId = ball.id;
        target.holdTime = 0;
        target.catchTimer = 0;
        this.setState(target, 'pickup');
        target.stats.catches += 1;
        if (perfect) target.stats.perfectCatches += 1;
        this.gainSpecial(target, perfect ? CONFIG.special.perfectCatch : CONFIG.special.catch);
        this.freeze = perfect ? 0.09 : 0.06;
        if (perfect) this.slowMo = Math.max(this.slowMo, 0.45);
        this.emit({ type: 'catch', side: target.side, by: thrower.side, ball: ball.id, perfect });
        // Caught out: the thrower loses a heart.
        this.damage(thrower, 1, false, target.side);
        return;
      }
    }
    // Hit.
    const damage = ball.special ? CONFIG.special.damage : 1;
    const heavy = ball.special || ball.power > 0.82;
    const speed = Math.hypot(ball.vx, ball.vz) || 1;
    ball.vx = -ball.vx / speed * 2.2 + dx * 2;
    ball.vz = -ball.vz / speed * 2.2 + dz * 2;
    ball.vy = 3.2;
    const special = ball.special;
    this.killBall(ball);
    if (target.ballId !== null) this.dropBall(target);
    target.vx += (ball.x - target.x) * -3;
    target.vz += Math.sign(target.z) * (heavy ? 5 : 3);
    thrower.stats.hits += 1;
    this.gainSpecial(thrower, CONFIG.special.hit);
    this.freeze = heavy ? 0.12 : 0.07;
    this.emit({ type: 'hit', side: target.side, by: thrower.side, ball: ball.id, damage, heavy, special });
    this.damage(target, damage, heavy, thrower.side);
  }

  private dropBall(a: Athlete): void {
    const ball = this.state.balls.find((entry) => entry.id === a.ballId);
    a.ballId = null;
    a.charge = 0;
    if (!ball) return;
    ball.state = 'loose';
    ball.holder = null;
    ball.vx = (this.random.next() - 0.5) * 2;
    ball.vz = homeZ(a.side) * 1.5;
    ball.vy = 2.5;
  }

  private damage(a: Athlete, amount: number, heavy: boolean, by: Side): void {
    const s = this.state;
    a.stats.timesHit += amount > 0 ? 1 : 0;
    a.hearts = Math.max(0, a.hearts - amount);
    if (s.mode === 'practice') a.hearts = Math.max(1, a.hearts);
    a.invulnerable = A.invulnerableAfterHit;
    a.catchTimer = 0;
    if (a.ballId !== null && a.state !== 'pickup') this.dropBall(a);
    if (a.hearts <= 0) {
      if (a.ballId !== null) this.dropBall(a);
      this.setState(a, 'ko');
      this.slowMo = 1.1;
      this.emit({ type: 'ko', side: a.side });
      this.endRound(by, 'ko');
      return;
    }
    if (a.state !== 'pickup') this.setState(a, heavy ? 'down' : 'hit');
  }

  /** Practice: keep Coach supplied and the player alive. */
  private practiceUpkeep(dt: number): void {
    const s = this.state;
    s.player.hearts = CONFIG.hearts;
    s.opponent.hearts = CONFIG.hearts;
    const coach = s.opponent;
    const coachHasBall = coach.ballId !== null || s.balls.some((ball) => ball.state === 'loose' && ball.z < -0.5);
    if (coachHasBall) { this.drillFeed = 0; return; }
    this.drillFeed += dt;
    if (this.drillFeed < 1.2) return;
    this.drillFeed = 0;
    // A spare ball rolls out from the rack behind Coach.
    let ball = s.balls.find((entry) => entry.state === 'loose' && entry.z > 3 && Math.hypot(entry.x - s.player.x, entry.z - s.player.z) > 3);
    if (!ball || s.balls.length < 5) { ball = this.makeBall(0, B.radius, -8); s.balls.push(ball); }
    ball.x = clamp(coach.x + (this.random.next() - 0.5) * 2, -4, 4);
    ball.z = coach.z - 0.4;
    ball.y = B.radius;
    ball.vx = ball.vy = ball.vz = 0;
    ball.state = 'loose';
  }
}
