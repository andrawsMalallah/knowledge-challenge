import type { TimerState } from '../engine/timer';
import type { FreezeThreshold } from '../config/gameConfig';

export type TeamId = 'A' | 'B';
export type Outcome = TeamId | 'neither';
export type Tier = 200 | 400 | 600;
/** Persisted in saves and backups: never rename an id. */
export type Power = 'risk' | 'gift' | 'steal' | 'lockout' | 'two-answers';
export type Difficulty = 1 | 2 | 3 | 4 | 5;

/**
 * Question content is frozen into saves. Media fields stay optional because
 * older saved games and backups may still contain them; current content is text only.
 */
export interface Question {
  id: string;
  categoryId: string;
  points: Tier;
  difficultyLevel: Difficulty;
  question: string;
  answer: string;
  image?: string;
  imageAlt?: string;
  explanation?: string;
}
export interface TieQuestion {
  id: string;
  difficultyLevel: 4 | 5;
  question: string;
  answer: string;
  image?: string;
  imageAlt?: string;
  explanation?: string;
}
export interface Category {
  id: string;
  name: string;
  /** Banner image; only older saved games carry one. */
  image?: string;
  questionFile?: string;
  isPlayable?: boolean;
}
/** `powers` is the set drafted before the match; saves made before drafting existed have none (see `teamPowers`). */
export interface Team { id: TeamId; name: string; color: string; score: number; used: Power[]; powers?: Power[]; }
/** `frozen` marks the question the other team froze with its freeze bonus: its owner can't gain points on it. It stays set after the question is played. */
export interface Tile { question: Question; owner: TeamId; completed: boolean; outcome?: Outcome; frozen?: true; }
export interface ScoreRecord {
  questionId: string;
  outcome: Outcome;
  before: Record<TeamId, number>;
  after: Record<TeamId, number>;
  power?: Power;
  powerTeam?: TeamId;
  turnBefore: TeamId;
  corrected: boolean;
  /** Set on the result that earned its team the freeze bonus: the other team's question it froze. */
  frozeQuestionId?: string;
}
export interface CorrectionState { original: SessionSnapshot; selected?: Outcome; }
export interface SessionSnapshot {
  teams: Record<TeamId, Team>;
  tiles: Tile[];
  turn: TeamId;
  phase: Session['phase'];
  activeId?: string;
  activePower?: Power;
  activePowerTeam?: TeamId;
  timer?: TimerState;
  result?: Outcome;
  lastRecord?: ScoreRecord;
  tie?: TieBreakerState;
}
export interface TieBreakerState {
  /** Missing on older saves, which used the retired sudden-death format. */
  format?: 'shootout';
  correctionEligible?: boolean;
  questions: TieQuestion[];
  confirmed: Outcome[];
  first: TeamId;
  status: 'intro'|'ready'|'question'|'scoring'|'correction'|'finished';
  pending?: { index: number; timer?: TimerState; revealed?: boolean };
  earlyDraw: boolean;
  correction?: { original: TieBreakerState; selected?: Outcome };
}
export interface Session {
  version: 1;
  teams: Record<TeamId, Team>;
  categories: Category[];
  tiles: Tile[];
  turn: TeamId;
  timerEnabled: boolean;
  tieLimit: number;
  // 'tiebreaker' is a legacy phase still accepted when loading older saves.
  phase: 'board'|'prequestion'|'question'|'scoring'|'tiebreaker'|'result'|'correction'|'tie-intro'|'tie-ready'|'tie-question'|'tie-scoring'|'tie-correction';
  tie?: TieBreakerState;
  activeId?: string;
  activePower?: Power;
  activePowerTeam?: TeamId;
  result?: Outcome;
  timer?: TimerState;
  lastRecord?: ScoreRecord;
  correction?: CorrectionState;
  boardScrollY?: number;
  /** Every confirmed regular result, kept in saves and backups; not shown in the interface. */
  history?: ScoreRecord[];
  /** Correct answers on the other team's questions needed to earn the freeze bonus. Missing means off, including every match saved before the bonus existed. */
  freezeThreshold?: FreezeThreshold;
}
