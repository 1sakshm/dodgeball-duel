import { ROSTER } from '../game/roster';
import type { MatchResult, OpponentId } from '../game/types';

export interface Progress { unlocked: number; champion: boolean; wins: number; losses: number; beaten: Partial<Record<OpponentId, string>>; losses_to: Partial<Record<OpponentId, number>> }
const KEY = 'dodgeballduel.career.v1';
const fresh = (): Progress => ({ unlocked: 0, champion: false, wins: 0, losses: 0, beaten: {}, losses_to: {} });

export function loadProgress(): Progress {
  try { return { ...fresh(), ...(JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? {}) }; } catch { return fresh(); }
}
export function saveProgress(progress: Progress): void { try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* optional */ } }
export function resetProgress(): Progress { try { localStorage.removeItem(KEY); } catch { /* optional */ } return fresh(); }

/** Record a finished match; returns a newly unlocked rival or the title. */
export function recordMatch(progress: Progress, opponent: OpponentId, result: MatchResult, career: boolean): { unlocked?: OpponentId; champion: boolean } {
  const won = result.winner === 'player';
  if (won) {
    progress.wins += 1;
    const score = `${result.playerRounds}-${result.opponentRounds}`;
    if (!progress.beaten[opponent] || score > (progress.beaten[opponent] ?? '')) progress.beaten[opponent] = score;
  } else {
    progress.losses += 1;
    progress.losses_to[opponent] = (progress.losses_to[opponent] ?? 0) + 1;
  }
  let unlocked: OpponentId | undefined;
  let champion = false;
  const index = ROSTER.findIndex((entry) => entry.id === opponent);
  if (won && career && index === progress.unlocked) {
    if (index < ROSTER.length - 1) { progress.unlocked = index + 1; unlocked = ROSTER[index + 1].id; }
    else if (!progress.champion) { progress.champion = true; champion = true; }
  }
  saveProgress(progress);
  return { unlocked, champion };
}
