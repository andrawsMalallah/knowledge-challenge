/**
 * Freeze bonus (مكافأة التجميد): a team that answers correctly on enough of the other
 * team's questions (a 15-second rebound or a successful Steal) freezes one random
 * unplayed question of that team, once per match. The owner of a frozen question
 * can't gain points on it (see `additionalDelta`).
 *
 * The counter is derived from `history`, never stored, so it can't drift from the
 * record and corrections recompute it. Only the frozen mark on the tile and the
 * earning record's `frozeQuestionId` are stored.
 */
import type { ScoreRecord, Session, TeamId } from '../types/game';
import { opposite, tiers } from './rules';

export interface FreezeStatus {
  /** Correct answers this team has given on the other team's questions. */
  count: number;
  /** The bonus has frozen one of the other team's questions. */
  earned: boolean;
  frozenQuestionId?: string;
  /** The threshold was reached when the other team had no unplayed question left, so nothing could be frozen. */
  lost: boolean;
  /** The frozen question has been played, whatever its result: the bonus is used up and the scoreboard stops showing it. */
  played: boolean;
}

/**
 * Each team has one question per tier in every category. The bonus needs the other team to have one left to freeze,
 * so a threshold that takes all of their questions can never pay out.
 */
export function freezeCanTrigger(threshold: number, categoryCount: number): boolean {
  return threshold < categoryCount * tiers.length;
}

function ownerOf(game: Session, questionId: string): TeamId | undefined {
  return game.tiles.find(tile => tile.question.id === questionId)?.owner;
}

export function opponentAnswerCount(game: Session, team: TeamId): number {
  return (game.history ?? []).filter(record => record.outcome === team && ownerOf(game, record.questionId) === opposite(team)).length;
}

/** Old saves and matches with the bonus off have no threshold: they count, but never earn or lose anything. */
export function freezeStatus(game: Session, team: TeamId): FreezeStatus {
  const count = opponentAnswerCount(game, team);
  const frozenQuestionId = (game.history ?? []).find(record => record.outcome === team && record.frozeQuestionId)?.frozeQuestionId;
  const earned = !!frozenQuestionId;
  const played = earned && !!game.tiles.find(tile => tile.question.id === frozenQuestionId)?.completed;
  return { count, earned, frozenQuestionId, lost: !earned && !!game.freezeThreshold && count >= game.freezeThreshold, played };
}

/**
 * What a team's card shows: the threat against that team, as the other team's progress toward freezing one of its
 * questions. Full once one is frozen. Nothing when the bonus is off, once the frozen question has been played, or
 * when the freeze was earned with nothing left to freeze. Which question is frozen stays secret (user decision).
 */
export function freezeMeter(game: Session, threatened: TeamId): { filled: number; total: number } | undefined {
  const total = game.freezeThreshold;
  if (!total) return;
  const freezer = freezeStatus(game, opposite(threatened));
  if (freezer.played || freezer.lost) return;
  return { filled: freezer.earned ? total : freezer.count, total };
}

/** Stores the earning record's choice in both places a record lives. */
function withRecord(game: Session, record: ScoreRecord): Session {
  return { ...game, lastRecord: record,
    history: game.history?.map(entry => entry.questionId === record.questionId ? record : entry) };
}

/**
 * Runs after `record` was added to `history` or corrected there. When that record brought its team
 * exactly to the threshold, one unplayed question of the other team is frozen. `keepQuestionId`
 * is the question a correction froze before: it stays frozen while still unplayed, so a correction
 * that changes nothing never moves the ❄️.
 */
export function applyFreezeBonus(game: Session, record: ScoreRecord, random: () => number = Math.random,
  keepQuestionId?: string): Session {
  const team = record.outcome;
  if (!game.freezeThreshold || team === 'neither') return game;
  const otherTeam = opposite(team);
  if (ownerOf(game, record.questionId) !== otherTeam) return game;
  // Exactly the threshold: past it, the bonus was already earned (or lost) by an earlier answer.
  if (opponentAnswerCount(game, team) !== game.freezeThreshold) return game;
  if (game.tiles.some(tile => tile.owner === otherTeam && tile.frozen)) return game;
  const candidates = game.tiles.filter(tile => tile.owner === otherTeam && !tile.completed);
  if (!candidates.length) return game;
  const chosen = candidates.find(tile => tile.question.id === keepQuestionId)
    ?? candidates[Math.floor(random() * candidates.length)];
  const frozeQuestionId = chosen.question.id;
  return withRecord({ ...game,
    tiles: game.tiles.map(tile => tile.question.id === frozeQuestionId ? { ...tile, frozen: true } : tile) },
    { ...record, frozeQuestionId });
}

/** A correction first unfreezes the question its original result froze, then `applyFreezeBonus` decides again. */
export function unfreezeQuestion(game: Session, questionId: string | undefined): Session {
  if (!questionId) return game;
  return { ...game, tiles: game.tiles.map(tile => {
    if (tile.question.id !== questionId) return tile;
    const { frozen: _unfrozen, ...unfrozen } = tile;
    return unfrozen;
  }) };
}
