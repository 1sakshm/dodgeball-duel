import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/game/config';
import { DodgeballMatch } from '../src/game/Match';
import { ROSTER } from '../src/game/roster';
import type { AthleteCommand, Ball, MatchEvent, OpponentId } from '../src/game/types';

const STEP = 1 / 60;

function setup(opponent: OpponentId = 'rookie', seed = 7, mode: 'quick' | 'career' | 'practice' = 'quick') {
  const match = new DodgeballMatch(undefined, seed);
  match.start({ mode, opponent });
  return match;
}

function run(match: DodgeballMatch, seconds: number, command: () => AthleteCommand = () => ({}), events: MatchEvent[] = []): MatchEvent[] {
  for (let i = 0; i < Math.ceil(seconds / STEP); i += 1) {
    match.commandPlayer(command());
    match.update(STEP);
    events.push(...match.drainEvents());
    if (match.state.phase === 'over') break;
  }
  return events;
}

function toLive(match: DodgeballMatch): void {
  run(match, 5);
  expect(match.state.phase).toBe('live');
}

/** Freeze the AI so a mechanic can be isolated. */
function freezeAI(match: DodgeballMatch): void {
  (match as unknown as { ai: { update: () => AthleteCommand } }).ai.update = () => ({});
}

/** Fire a ball from the opponent straight at the player. */
function incoming(match: DodgeballMatch, options: Partial<Ball> = {}): Ball {
  const s = match.state;
  const ball = s.balls[0];
  Object.assign(ball, { state: 'live', holder: null, thrower: 'opponent', x: s.player.x, y: 1.2, z: s.player.z - 1.2, vx: 0, vy: 0.4, vz: 16, power: 0.5, special: false, spin: 0, grazed: false }, options);
  return ball;
}

describe('Dodgeball Duel engine', () => {
  it('opens with an intro, a whistle and three balls on the centre line', () => {
    const match = setup();
    expect(match.state.phase).toBe('intro');
    expect(match.state.balls).toHaveLength(3);
    expect(match.state.balls.every((ball) => Math.abs(ball.z) < 0.01)).toBe(true);
    const events = run(match, 5);
    expect(events.some((event) => event.type === 'whistle')).toBe(true);
  });

  it('lets the player rush, pick up a centre ball and throw it across', () => {
    const match = setup();
    toLive(match);
    freezeAI(match);
    const events = run(match, 2.2, () => ({ moveZ: -1, sprint: true }));
    expect(events.some((event) => event.type === 'pickup' && event.side === 'player')).toBe(true);
    expect(match.state.player.z).toBeGreaterThanOrEqual(CONFIG.court.centerMargin - 0.001);
    let frame = 0;
    const thrown = run(match, 1.2, () => ({ throwHeld: frame++ < 20 }));
    const throwEvent = thrown.find((event) => event.type === 'throw');
    expect(throwEvent).toBeDefined();
    expect(match.state.player.ballId).toBeNull();
  });

  it('hits a defenceless opponent and costs them a heart', () => {
    const match = setup('rookie', 3);
    toLive(match);
    freezeAI(match);
    incoming(match);
    const events = run(match, 0.3);
    expect(events.some((event) => event.type === 'hit' && event.side === 'player')).toBe(true);
    expect(match.state.player.hearts).toBe(CONFIG.hearts - 1);
  });

  it('catches with good timing: the thrower loses a heart; late presses are perfect', () => {
    const match = setup('rookie', 3);
    toLive(match);
    freezeAI(match);
    incoming(match, { z: match.state.player.z - 1.0 });
    let pressed = false;
    const events = run(match, 0.3, () => { const press = !pressed; pressed = true; return { catchPressed: press }; });
    const caught = events.find((event) => event.type === 'catch');
    expect(caught && caught.type === 'catch' && caught.perfect).toBe(true);
    expect(match.state.opponent.hearts).toBe(CONFIG.hearts - 1);
    expect(match.state.player.ballId).not.toBeNull();
    expect(match.state.player.special).toBeGreaterThanOrEqual(CONFIG.special.perfectCatch);
  });

  it('blocks with a held ball instead of catching', () => {
    const match = setup('rookie', 3);
    toLive(match);
    freezeAI(match);
    const held = match.state.balls[1];
    Object.assign(held, { state: 'held', holder: 'player' });
    match.state.player.ballId = held.id;
    incoming(match);
    let pressed = false;
    const events = run(match, 0.3, () => { const press = !pressed; pressed = true; return { catchPressed: press }; });
    expect(events.some((event) => event.type === 'block')).toBe(true);
    expect(match.state.player.hearts).toBe(CONFIG.hearts);
  });

  it('dodge rolls pass through a throw with a near-miss bonus', () => {
    const match = setup('rookie', 3);
    toLive(match);
    freezeAI(match);
    incoming(match, { z: match.state.player.z - 2.2 });
    let pressed = false;
    const events = run(match, 0.4, () => { const press = !pressed; pressed = true; return { dodgePressed: press }; });
    expect(events.some((event) => event.type === 'hit')).toBe(false);
    expect(events.some((event) => event.type === 'near-miss')).toBe(true);
  });

  it('ducking under a chest-high throw avoids it', () => {
    const match = setup('rookie', 3);
    toLive(match);
    freezeAI(match);
    incoming(match, { y: 1.45, vy: 0.2, z: match.state.player.z - 2 });
    const events = run(match, 0.4, () => ({ duck: true }));
    expect(events.some((event) => event.type === 'hit')).toBe(false);
  });

  it('enforces the shot clock', () => {
    const match = setup('rookie', 3);
    toLive(match);
    freezeAI(match);
    const held = match.state.balls[1];
    Object.assign(held, { state: 'held', holder: 'player' });
    match.state.player.ballId = held.id;
    const events = run(match, CONFIG.athlete.shotClock + 0.5);
    expect(events.some((event) => event.type === 'shot-clock')).toBe(true);
    expect(events.some((event) => event.type === 'throw' && event.side === 'player')).toBe(true);
  });

  it('wins a round on a knockout and a match at two rounds', () => {
    const match = setup('rookie', 5);
    toLive(match);
    freezeAI(match);
    for (let round = 0; round < 2; round += 1) {
      match.state.opponent.hearts = 1;
      const ball = match.state.balls[0];
      Object.assign(ball, { state: 'live', holder: null, thrower: 'player', x: match.state.opponent.x, y: 1.2, z: match.state.opponent.z + 1.2, vx: 0, vy: 0.4, vz: -16, power: 0.5, special: false, spin: 0, grazed: false });
      const events = run(match, 0.4);
      expect(events.some((event) => event.type === 'ko' && event.side === 'opponent')).toBe(true);
      if (round === 0) { run(match, CONFIG.pointSeconds + CONFIG.introSeconds + 0.5); expect(match.state.round).toBe(2); }
    }
    run(match, CONFIG.pointSeconds + 2);
    expect(match.state.phase).toBe('over');
    expect(match.state.result?.winner).toBe('player');
  });

  it('goes to sudden death when time expires level', () => {
    const match = setup('rookie', 5);
    toLive(match);
    freezeAI(match);
    match.state.timeRemaining = 0.05;
    const events = run(match, 0.2);
    expect(events.some((event) => event.type === 'sudden-death')).toBe(true);
    expect(match.state.player.hearts).toBe(1);
    expect(match.state.suddenDeath).toBe(true);
  });

  it('special throws deal double damage and need a perfect catch', () => {
    const match = setup('rookie', 3);
    toLive(match);
    freezeAI(match);
    incoming(match, { special: true, z: match.state.player.z - 3, vz: 16 });
    let frame = 0;
    // Press too early: not perfect, so the special smashes through.
    const events = run(match, 0.4, () => ({ catchPressed: frame++ === 0 }));
    expect(events.some((event) => event.type === 'hit' && event.special)).toBe(true);
    expect(match.state.player.hearts).toBe(CONFIG.hearts - CONFIG.special.damage);
  });

  it('practice mode never ends and keeps Coach supplied', () => {
    const match = setup('coach', 3, 'practice');
    toLive(match);
    const events = run(match, 25);
    expect(match.state.phase).toBe('live');
    expect(events.filter((event) => event.type === 'throw' && event.side === 'opponent').length).toBeGreaterThan(3);
  });

  it('every roster opponent plays a full match against a scripted player', () => {
    for (const profile of ROSTER) {
      const match = setup(profile.id, 11);
      let frame = 0;
      for (let i = 0; i < 60 * 600 && match.state.phase !== 'over'; i += 1) {
        const me = match.state.player;
        const loose = match.state.balls.find((ball) => ball.state === 'loose' && ball.z > 0);
        const live = match.state.balls.find((ball) => ball.state === 'live' && ball.thrower === 'opponent');
        frame += 1;
        match.commandPlayer({
          moveX: loose && me.ballId === null ? Math.sign(loose.x - me.x) : Math.sin(frame / 50),
          moveZ: loose && me.ballId === null ? Math.sign(loose.z - me.z) : (me.z > 3 ? -0.5 : 0.5),
          throwHeld: me.ballId !== null && frame % 120 < 30,
          catchPressed: Boolean(live && Math.abs(live.z - me.z) < 1.4 && frame % 3 === 0),
        });
        match.update(STEP);
        match.drainEvents();
      }
      expect(match.state.phase).toBe('over');
      expect(match.state.opponent.stats.thrown + match.state.player.stats.thrown).toBeGreaterThan(4);
    }
  });
});
