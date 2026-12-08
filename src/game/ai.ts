import { CONFIG } from './config';
import { clamp, Random } from './math';
import type { AIProfile } from './roster';
import type { Athlete, AthleteCommand, Ball } from './types';

interface Threat { ball: Ball; time: number; miss: number; height: number }

/**
 * Opponent brain. Reads only public state and returns the same command shape as
 * the player's input, so it plays by the same rules.
 */
export class OpponentAI {
  private seen = new Set<number>();
  private reactTimer = -1;
  private plan: { kind: 'catch' | 'dodge' | 'duck' | 'none'; ball: number; lead: number } | null = null;
  private duckTimer = 0;
  private strafe = 1;
  private strafeTimer = 0;
  private spot = { x: 0, z: -4 };
  private chargeTarget = 0;
  private charging = false;
  private curveDir = 0;
  private patienceTarget = 2;
  private juke = 0;

  constructor(private profile: AIProfile, private readonly random: Random) {}

  reset(profile: AIProfile = this.profile): void { this.profile = profile; this.interrupt(); }

  interrupt(): void {
    this.seen.clear();
    this.reactTimer = -1;
    this.plan = null;
    this.duckTimer = 0;
    this.charging = false;
    this.juke = 0;
    this.patienceTarget = this.profile.patience * this.random.range(0.5, 1.2);
  }

  private findThreat(me: Athlete, balls: Ball[]): Threat | null {
    let best: Threat | null = null;
    for (const ball of balls) {
      if (ball.state !== 'live' || ball.thrower === me.side) continue;
      // Closest approach of the ball's horizontal path to me.
      const rx = me.x - ball.x;
      const rz = me.z - ball.z;
      const v2 = ball.vx * ball.vx + ball.vz * ball.vz || 1;
      const t = (rx * ball.vx + rz * ball.vz) / v2;
      if (t < 0 || t > 1.6) continue;
      const miss = Math.hypot(ball.x + ball.vx * t - me.x, ball.z + ball.vz * t - me.z);
      const height = ball.y + ball.vy * t - 0.5 * CONFIG.gravity * t * t;
      if (miss > 1.1) continue;
      if (!best || t < best.time) best = { ball, time: t, miss, height };
    }
    return best;
  }

  update(dt: number, me: Athlete, foe: Athlete, balls: Ball[], practice: boolean): AthleteCommand {
    const p = this.profile;
    const rnd = () => this.random.next();
    const command: AthleteCommand = {};
    if (me.state === 'ko' || me.state === 'celebrate') return command;

    // ---- Defence -----------------------------------------------------------
    const threat = p.drill ? null : this.findThreat(me, balls);
    if (threat && !this.seen.has(threat.ball.id)) {
      this.seen.add(threat.ball.id);
      this.reactTimer = p.reaction * this.random.range(0.75, 1.3);
      this.plan = null;
    }
    if (threat && this.reactTimer >= 0) {
      this.reactTimer -= dt;
      if (this.reactTimer < 0 && !this.plan) {
        const ball = threat.ball;
        let catchChance = p.catchRate * (1 - Math.abs(ball.spin) * 0.45) * (ball.power > 0.85 ? 0.7 : 1);
        if (ball.special) catchChance *= p.catchTiming > 0.7 ? 0.5 : 0.1;
        const high = threat.height > CONFIG.athlete.duckHeight + 0.05;
        // Perfect catches need the press late; skill decides how late.
        const lead = 0.03 + (1 - p.catchTiming) * this.random.range(0.05, 0.3);
        if (me.ballId !== null && rnd() < p.catchRate + 0.2) this.plan = { kind: 'catch', ball: ball.id, lead: 0.12 };
        else if (rnd() < catchChance) this.plan = { kind: 'catch', ball: ball.id, lead };
        else if (rnd() < p.dodgeRate) this.plan = { kind: 'dodge', ball: ball.id, lead: this.random.range(0.08, 0.3) };
        else if (high && rnd() < p.duckRate) this.plan = { kind: 'duck', ball: ball.id, lead: 0.35 };
        else this.plan = { kind: 'none', ball: ball.id, lead: 0 };
      }
    }
    if (threat && this.plan && this.plan.ball === threat.ball.id && threat.time <= this.plan.lead) {
      if (this.plan.kind === 'catch') command.catchPressed = true;
      if (this.plan.kind === 'dodge') { command.dodgePressed = true; command.moveX = threat.ball.vx > 0 ? -1 : 1; }
      if (this.plan.kind === 'duck') this.duckTimer = 0.5;
      this.plan = { ...this.plan, kind: 'none' };
    }
    if (this.duckTimer > 0) { this.duckTimer -= dt; command.duck = true; }

    // ---- Offence -----------------------------------------------------------
    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeTimer = this.random.range(0.6, 1.6);
      this.strafe = rnd() < 0.5 ? -1 : 1;
      this.spot = { x: clamp(this.random.range(-3.5, 3.5), -5, 5), z: -this.random.range(practice ? 5 : 2.6, 5.5) };
    }
    if (me.ballId !== null) {
      if (me.state === 'pickup') return command;
      const ready = me.holdTime > this.patienceTarget || (foe.state === 'down' || foe.state === 'hit' || foe.state === 'throw');
      if (p.specials && me.special >= 100 && ready && foe.state !== 'catch') {
        command.specialPressed = true;
      } else if (!this.charging && ready && me.state !== 'dodge') {
        this.charging = true;
        this.chargeTarget = clamp(p.power + this.random.range(-0.25, 0.2), 0.05, 1);
        this.curveDir = rnd() < p.curve ? (rnd() < 0.5 ? -1 : 1) : 0;
        this.juke = p.feints && rnd() < 0.35 ? 0.25 : 0;
      }
      if (this.charging) {
        command.throwHeld = me.state !== 'charge' || me.charge < this.chargeTarget;
        me.curve = this.curveDir;
        if (this.juke > 0) { this.juke -= dt; command.moveX = this.strafe; }
        if (!command.throwHeld) {
          this.charging = false;
          this.patienceTarget = p.patience * this.random.range(0.5, 1.2);
        }
        return command;
      }
      // Work into a throwing spot while strafing.
      command.moveX = clamp((this.spot.x - me.x) * 0.8 + this.strafe * 0.5, -1, 1);
      command.moveZ = clamp((this.spot.z - me.z) * 0.8, -1, 1);
      return command;
    }
    this.charging = false;

    // ---- Go get a ball -----------------------------------------------------
    let target: Ball | null = null;
    let best = Infinity;
    for (const ball of balls) {
      if (ball.state !== 'loose' || ball.z > CONFIG.court.centerMargin) continue;
      const d = Math.hypot(ball.x - me.x, ball.z - me.z);
      if (d < best) { best = d; target = ball; }
    }
    if (target && !command.duck) {
      command.moveX = clamp((target.x - me.x) * 1.5, -1, 1);
      command.moveZ = clamp((target.z - me.z) * 1.5, -1, 1);
      command.sprint = best > 3 && me.stamina > 40;
      return command;
    }
    // Defensive shuffle: stay away from the opponent's line when they hold a ball.
    const threatened = foe.ballId !== null;
    const tx = threatened ? clamp(me.x + this.strafe * 2, -4.5, 4.5) : this.spot.x;
    command.moveX = clamp((tx - me.x) * 0.7, -1, 1);
    command.moveZ = clamp(((threatened ? -6 : this.spot.z) - me.z) * 0.6, -1, 1);
    return command;
  }
}
