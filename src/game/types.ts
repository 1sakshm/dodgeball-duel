export type Side = 'player' | 'opponent';
export type Phase = 'ready' | 'intro' | 'live' | 'point' | 'over';
export type Mode = 'career' | 'quick' | 'practice';
export type OpponentId = 'coach' | 'rookie' | 'wall' | 'slingshot' | 'ghost' | 'captain';
export type AthleteState = 'idle' | 'move' | 'pickup' | 'charge' | 'throw' | 'catch' | 'dodge' | 'duck' | 'hit' | 'down' | 'ko' | 'celebrate';

export interface Vec3 { x: number; y: number; z: number }

export interface MatchStats {
  thrown: number;
  hits: number;
  catches: number;
  perfectCatches: number;
  dodges: number;
  blocks: number;
  specials: number;
  timesHit: number;
}

export interface Athlete {
  side: Side;
  name: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  state: AthleteState;
  stateTime: number;
  hearts: number;
  stamina: number;
  /** 0–100; full unlocks a special throw. */
  special: number;
  ballId: number | null;
  /** Seconds the current ball has been held (shot clock). */
  holdTime: number;
  /** 0–1 while charging a throw. */
  charge: number;
  /** Lateral input captured at release: curves the throw. */
  curve: number;
  catchTimer: number;
  catchCooldown: number;
  dodgeTimer: number;
  dodgeCooldown: number;
  dodgeDir: number;
  invulnerable: number;
  ducking: boolean;
  sprinting: boolean;
  stats: MatchStats;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** loose: rolling or resting; held: in someone's hands; live: thrown and dangerous. */
  state: 'loose' | 'held' | 'live';
  holder: Side | null;
  thrower: Side | null;
  power: number;
  special: boolean;
  spin: number;
  age: number;
  /** A near miss has already been awarded for this throw. */
  grazed: boolean;
}

export interface MatchResult {
  winner: Side | null;
  playerRounds: number;
  opponentRounds: number;
  detail: string;
}

export interface MatchState {
  phase: Phase;
  paused: boolean;
  mode: Mode;
  opponentId: OpponentId;
  round: number;
  roundsToWin: number;
  wins: Record<Side, number>;
  roundSeconds: number;
  timeRemaining: number;
  suddenDeath: boolean;
  phaseTime: number;
  phaseRemaining: number;
  player: Athlete;
  opponent: Athlete;
  balls: Ball[];
  roundWinner: Side | null;
  result: MatchResult | null;
  timeScale: number;
  elapsed: number;
  message: string;
}

export type MatchEvent =
  | { type: 'intro'; round: number }
  | { type: 'whistle'; round: number }
  | { type: 'pickup'; side: Side; ball: number }
  | { type: 'charge'; side: Side }
  | { type: 'throw'; side: Side; ball: number; power: number; special: boolean; curve: number }
  | { type: 'hit'; side: Side; by: Side; ball: number; damage: number; heavy: boolean; special: boolean }
  | { type: 'catch'; side: Side; by: Side; ball: number; perfect: boolean }
  | { type: 'block'; side: Side; ball: number }
  | { type: 'dodge'; side: Side }
  | { type: 'near-miss'; side: Side; ball: number }
  | { type: 'bounce'; ball: number; speed: number; wall: boolean }
  | { type: 'special-ready'; side: Side }
  | { type: 'shot-clock'; side: Side; seconds: number }
  | { type: 'ko'; side: Side }
  | { type: 'round-end'; winner: Side | null; round: number; reason: 'ko' | 'time' }
  | { type: 'sudden-death' }
  | { type: 'match-end'; result: MatchResult };

export interface AthleteCommand {
  /** Screen-relative: +x right, +z toward the camera (your back line). */
  moveX?: number;
  moveZ?: number;
  sprint?: boolean;
  /** Held throw button. Release fires. */
  throwHeld?: boolean;
  catchPressed?: boolean;
  dodgePressed?: boolean;
  duck?: boolean;
  specialPressed?: boolean;
}

export interface MatchOptions {
  mode: Mode;
  opponent: OpponentId;
  roundSeconds?: number;
}

export interface MatchRenderer {
  render(state: Readonly<MatchState>, delta: number): void;
}
