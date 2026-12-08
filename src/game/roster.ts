import type { OpponentId } from './types';

export interface AIProfile {
  /** Seconds before reacting to an incoming ball. */
  reaction: number;
  /** Chance to try a catch when a ball is coming. */
  catchRate: number;
  /** How well catches are timed (0 sloppy – 1 always perfect). */
  catchTiming: number;
  dodgeRate: number;
  duckRate: number;
  /** Typical charge before releasing (0–1). */
  power: number;
  /** Aim error in metres. */
  inaccuracy: number;
  /** Likelihood of curving a throw. */
  curve: number;
  /** Seconds it is happy to hold the ball before throwing. */
  patience: number;
  speed: number;
  /** Throws a fake to bait a dodge. */
  feints: boolean;
  /** Uses the special throw when the meter is full. */
  specials: boolean;
  /** Passive practice partner: never catches or dodges. */
  drill?: boolean;
}

export interface Appearance {
  body: 'male' | 'female';
  skin: 'light' | 'dark';
  tint: number;
  hair: string;
  hairColor: number;
  beard?: boolean;
  kit: number;
  trim: number;
}

export interface OpponentProfile {
  id: OpponentId;
  name: string;
  nickname: string;
  team: string;
  record: string;
  style: string;
  bio: string;
  tip: string;
  ratings: { arm: number; hands: number; agility: number; accuracy: number; iq: number };
  look: Appearance;
  ai: AIProfile;
}

export const PLAYER_LOOK: Appearance = { body: 'male', skin: 'light', tint: 0xffffff, hair: 'hair-simpleparted', hairColor: 0x3a2a1e, kit: 0x1f6fff, trim: 0xffffff };

export const ROSTER: OpponentProfile[] = [
  {
    id: 'rookie', name: 'Jess Park', nickname: 'Rookie', team: 'Northside Rec', record: '3-5', style: 'Wild thrower',
    bio: 'First season in the league. Big heart, bigger windup, no idea how to catch.',
    tip: 'Her throws are slow and loopy. Stand your ground and catch them.',
    ratings: { arm: 1, hands: 1, agility: 2, accuracy: 1, iq: 1 },
    look: { body: 'female', skin: 'light', tint: 0xfff0e6, hair: 'hair-buns', hairColor: 0xb5472a, kit: 0x2fbf71, trim: 0x0b2a18 },
    ai: { reaction: 0.42, catchRate: 0.15, catchTiming: 0.2, dodgeRate: 0.25, duckRate: 0.1, power: 0.3, inaccuracy: 0.9, curve: 0.05, patience: 2.6, speed: 0.82, feints: false, specials: false },
  },
  {
    id: 'wall', name: 'Marcus Okoye', nickname: 'The Wall', team: 'Harbor Iron', record: '11-4', style: 'Catcher',
    bio: 'Has caught more balls than he has thrown. Feeds on lazy, straight throws.',
    tip: 'Don\'t throw at his chest. Curve it (hold A/D on release) or wait for him to throw first.',
    ratings: { arm: 2, hands: 5, agility: 2, accuracy: 3, iq: 3 },
    look: { body: 'male', skin: 'dark', tint: 0xffffff, hair: 'hair-buzzed', hairColor: 0x15100c, beard: true, kit: 0x6b3fd6, trim: 0xf0c94a },
    ai: { reaction: 0.22, catchRate: 0.82, catchTiming: 0.7, dodgeRate: 0.1, duckRate: 0.05, power: 0.45, inaccuracy: 0.45, curve: 0.1, patience: 3.2, speed: 0.85, feints: false, specials: false },
  },
  {
    id: 'slingshot', name: 'Rina Sato', nickname: 'Slingshot', team: 'Metro Comets', record: '16-3', style: 'Sniper',
    bio: 'Fastest arm in the city. Curves the ball around anything that moves.',
    tip: 'Her heaters are hard to catch. Duck the high ones and punish her while she reloads.',
    ratings: { arm: 5, hands: 2, agility: 3, accuracy: 5, iq: 3 },
    look: { body: 'female', skin: 'light', tint: 0xffe9dc, hair: 'hair-long', hairColor: 0x15151a, kit: 0xff4a3a, trim: 0x1a1a22 },
    ai: { reaction: 0.3, catchRate: 0.2, catchTiming: 0.4, dodgeRate: 0.35, duckRate: 0.25, power: 0.9, inaccuracy: 0.2, curve: 0.55, patience: 1.6, speed: 1.0, feints: false, specials: true },
  },
  {
    id: 'ghost', name: 'Leo Vance', nickname: 'Ghost', team: 'Southgate Shades', record: '21-2', style: 'Dodger',
    bio: 'Rolls, ducks and slides out of anything. Wears you down, then strikes.',
    tip: 'He reads your windup. Fake a charge, then throw quick — or wait for him to land a roll.',
    ratings: { arm: 3, hands: 3, agility: 5, accuracy: 4, iq: 4 },
    look: { body: 'male', skin: 'light', tint: 0xf3e2d6, hair: 'hair-buzzed', hairColor: 0xd9c9a8, kit: 0x101418, trim: 0x5fe1ff },
    ai: { reaction: 0.2, catchRate: 0.32, catchTiming: 0.55, dodgeRate: 0.78, duckRate: 0.45, power: 0.6, inaccuracy: 0.32, curve: 0.35, patience: 2.2, speed: 1.12, feints: true, specials: true },
  },
  {
    id: 'captain', name: 'Dana Cross', nickname: 'The Captain', team: 'League Champions', record: '34-1', style: 'Complete player',
    bio: 'Three-time league MVP. Catches, curves, and saves her special for the moment you blink.',
    tip: 'Mix your throws. Perfect catches build your special fast — you will need it.',
    ratings: { arm: 5, hands: 5, agility: 4, accuracy: 5, iq: 5 },
    look: { body: 'female', skin: 'dark', tint: 0xffffff, hair: 'hair-buzzedfemale', hairColor: 0x0e0a08, kit: 0xf1be4b, trim: 0x111111 },
    ai: { reaction: 0.15, catchRate: 0.6, catchTiming: 0.75, dodgeRate: 0.5, duckRate: 0.35, power: 0.8, inaccuracy: 0.18, curve: 0.45, patience: 1.8, speed: 1.08, feints: true, specials: true },
  },
];

export const COACH: OpponentProfile = {
  id: 'coach', name: 'Coach Bea', nickname: 'Coach', team: 'Practice', record: '—', style: 'Ball machine',
  bio: 'Feeds you throws all day so you can learn to catch, dodge and duck.',
  tip: 'Try each move: catch (K), dodge (Space), duck (C).',
  ratings: { arm: 2, hands: 1, agility: 1, accuracy: 3, iq: 1 },
  look: { body: 'female', skin: 'light', tint: 0xffffff, hair: 'hair-simpleparted', hairColor: 0x6b4a2e, kit: 0x4a5568, trim: 0xffffff },
  ai: { reaction: 1, catchRate: 0, catchTiming: 0, dodgeRate: 0, duckRate: 0, power: 0.45, inaccuracy: 0.25, curve: 0.2, patience: 1.2, speed: 0.9, feints: false, specials: false, drill: true },
};

export function getOpponent(id: OpponentId): OpponentProfile {
  return id === 'coach' ? COACH : ROSTER.find((entry) => entry.id === id) ?? ROSTER[0];
}
