import type { Power, ScoreRecord, Session, TieBreakerState } from '../types/game';
import { CATEGORY_COUNT_OPTIONS, FREEZE_THRESHOLD_OPTIONS, POWERS_PER_TEAM } from '../config/gameConfig';
import { ALL_POWERS, teamPowers } from '../engine/lifelines';
import { allowedOutcomes } from '../engine/rules';
import { validOptionalExplanation } from '../engine/questionContent';
import { validImagePath } from './imageValidation';
import { shootoutResult } from '../engine/tiebreaker';
import { PRIMARY_MS, STEAL_MS } from '../engine/timer';

/**
 * Validates untrusted session data (storage, backups) before it can replace a checkpoint.
 * Checks run in a fixed order and the first failure names the broken part, so the
 * order below is part of the behavior: do not reorder checks.
 */

const PHASES = ['board', 'prequestion', 'question', 'scoring', 'correction', 'tiebreaker', 'result',
  'tie-intro', 'tie-ready', 'tie-question', 'tie-scoring', 'tie-correction'];
const TIE_STATUSES = ['intro', 'ready', 'question', 'scoring', 'correction', 'finished'];
const TIMER_PHASES = ['primary', 'steal', 'finished'];
/** Largest reveal delay older saves may carry (the delay itself is retired). */
const MAX_LEGACY_REVEAL_LOCK_MS = 5000;
/** A correction contains a snapshot that may itself be validated; deeper nesting is never written. */
const MAX_CORRECTION_DEPTH = 2;

function invalid(message: string): never {
  throw new Error(`بيانات اللعبة غير صالحة: ${message}`);
}

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const isNonEmptyText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const isTeamId = (value: unknown): value is 'A' | 'B' => value === 'A' || value === 'B';
const isOutcome = (value: unknown): boolean => isTeamId(value) || value === 'neither';
const isPower = (value: unknown): value is Power => ALL_POWERS.includes(value as Power);
/** A drafted set is optional (older saves have none) but, when present, is exactly one full draft. */
const isValidDraft = (value: unknown): boolean => value === undefined || (Array.isArray(value) &&
  value.length === POWERS_PER_TEAM && value.every(isPower) && new Set(value).size === value.length);
const isValidImage = (value: unknown): boolean => value === undefined || (typeof value === 'string' && validImagePath(value));

function isValidTimer(value: unknown): boolean {
  if (!isObject(value) || !TIMER_PHASES.includes(String(value.phase))) return false;
  if (typeof value.paused !== 'boolean' || !Number.isFinite(value.remainingMs) || !Number.isFinite(value.revealLockMs)) return false;
  const remainingMs = value.remainingMs as number;
  const revealLockMs = value.revealLockMs as number;
  if (remainingMs < 0 || remainingMs > PRIMARY_MS || revealLockMs < 0 || revealLockMs > MAX_LEGACY_REVEAL_LOCK_MS) return false;
  if (value.phase === 'steal' && (remainingMs > STEAL_MS || revealLockMs !== 0)) return false;
  if (value.phase === 'finished' && (remainingMs !== 0 || revealLockMs !== 0 || value.paused !== true)) return false;
  return true;
}

export function validateSession(value: unknown, depth = 0): asserts value is Session {
  if (depth > MAX_CORRECTION_DEPTH) invalid('تصحيح متداخل');
  if (!isObject(value)) invalid('التعريف الرئيسي');
  const session = value as unknown as Session;
  validateHeaderAndTeams(session);
  const questionIds = validateCategoriesAndTiles(session);
  validateActiveQuestion(session, questionIds);
  validateScoreRecords(session, questionIds);
  if (session.correction !== undefined && (!isObject(session.correction) || !isObject(session.correction.original) ||
      (session.correction.selected !== undefined && !isOutcome(session.correction.selected)))) invalid('التصحيح');
  // The pre-correction snapshot must itself be a valid session.
  if (session.correction) validateSession({ ...session, ...session.correction.original, correction: undefined }, depth + 1);
  if (!session.tie) invalid('بنك الجولة الفاصلة مفقود');
  validateTiebreaker(session, session.tie, questionIds, depth);
}

function validateHeaderAndTeams(session: Session): void {
  if (session.version !== 1 || !isTeamId(session.turn) || typeof session.timerEnabled !== 'boolean' ||
      !Number.isInteger(session.tieLimit) || (session.tieLimit as number) < 1 || (session.tieLimit as number) > 5 ||
      !PHASES.includes(String(session.phase))) invalid('التعريف الرئيسي');
  if (!isObject(session.teams)) invalid('الفرق');
  if (session.boardScrollY !== undefined && (!Number.isFinite(session.boardScrollY) || session.boardScrollY < 0)) invalid('موضع اللوحة');
  for (const id of ['A', 'B'] as const) {
    const team = session.teams[id];
    if (!isObject(team) || team.id !== id || !isNonEmptyText(team.name) || !/^#[0-9a-fA-F]{6}$/.test(String(team.color)) ||
        !Number.isSafeInteger(team.score) || !Array.isArray(team.used) || team.used.some(power => !isPower(power)) ||
        new Set(team.used).size !== team.used.length || !isValidDraft(team.powers) ||
        team.used.some(power => !teamPowers(team).includes(power))) invalid(`الفريق ${id}`);
  }
  if (session.teams.A.color.toLowerCase() === session.teams.B.color.toLowerCase()) invalid('ألوان الفرق');
  // Missing means the bonus is off (and every save made before it existed).
  if (session.freezeThreshold !== undefined && !FREEZE_THRESHOLD_OPTIONS.includes(session.freezeThreshold)) invalid('مكافأة التجميد');
}

/** Returns the IDs of all regular questions, used by later checks. */
function validateCategoriesAndTiles(session: Session): Set<string> {
  if (!Array.isArray(session.categories) || !(CATEGORY_COUNT_OPTIONS as readonly number[]).includes(session.categories.length) ||
      session.categories.some(category => !isObject(category) || !isNonEmptyText(category.id) || !isNonEmptyText(category.name) || !isValidImage(category.image)) ||
      new Set(session.categories.map(category => category.id)).size !== session.categories.length) invalid('التصنيفات');
  if (!Array.isArray(session.tiles) || session.tiles.length !== session.categories.length * 6) invalid('عدد الأسئلة');
  const questionIds = new Set<string>();
  /** "category:owner:points" — each slot on the board appears exactly once. */
  const boardSlots = new Set<string>();
  const categoryIds = new Set(session.categories.map(category => category.id));
  for (const tile of session.tiles) {
    if (!isObject(tile) || !isTeamId(tile.owner) || typeof tile.completed !== 'boolean' || !isObject(tile.question)) invalid('سؤال غير صالح');
    const question = tile.question;
    if (!isNonEmptyText(question.id) || questionIds.has(question.id) || !categoryIds.has(question.categoryId) ||
        ![200, 400, 600].includes(question.points) || ![1, 2, 3, 4, 5].includes(question.difficultyLevel) ||
        !isNonEmptyText(question.question) || !isNonEmptyText(question.answer) || !isValidImage(question.image) ||
        !validOptionalExplanation(question.explanation)) invalid('محتوى السؤال');
    if ((question.points === 200 && ![1, 2].includes(Number(question.difficultyLevel))) ||
        (question.points === 400 && ![2, 3].includes(Number(question.difficultyLevel))) ||
        (question.points === 600 && ![3, 4].includes(Number(question.difficultyLevel)))) invalid('صعوبة السؤال');
    const slot = `${question.categoryId}:${tile.owner}:${question.points}`;
    // Only completed tiles carry an outcome.
    if (boardSlots.has(slot) || (!tile.completed && tile.outcome !== undefined) || (tile.completed && !isOutcome(tile.outcome))) invalid('توزيع الأسئلة');
    if (tile.frozen !== undefined && tile.frozen !== true) invalid('سؤال مجمّد');
    questionIds.add(question.id);
    boardSlots.add(slot);
  }
  // Each team can earn the freeze bonus once, so each team has at most one frozen question.
  for (const owner of ['A', 'B'] as const) {
    if (session.tiles.filter(tile => tile.owner === owner && tile.frozen).length > 1) invalid('سؤال مجمّد');
  }
  return questionIds;
}

function validateActiveQuestion(session: Session, questionIds: Set<string>): void {
  const activeTile = () => session.tiles.find(tile => tile.question.id === session.activeId);
  if (session.activeId !== undefined && (!questionIds.has(session.activeId) || activeTile()?.completed)) invalid('السؤال النشط');
  // The draft is the rule (see lifelines.available), so a selected power must be one its team drafted.
  if (session.activePower !== undefined && (!isPower(session.activePower) || !isTeamId(session.activePowerTeam) ||
      !teamPowers(session.teams[session.activePowerTeam]).includes(session.activePower))) invalid('القوة الخاصة');
  if (session.activePower === undefined && session.activePowerTeam !== undefined) invalid('صاحب القوة');
  if (session.activePower === 'gift' && session.activeId && activeTile()?.question.points !== 600) invalid('قيمة سؤال الهدية');
  if (['prequestion', 'question', 'scoring'].includes(session.phase) && !session.activeId) invalid('السؤال النشط مفقود');
  if (session.phase === 'result' && !isOutcome(session.result)) invalid('نتيجة نهائية مفقودة');
  if (session.phase.startsWith('tie-') && !session.tie) invalid('الجولة الفاصلة مفقودة');
  if (session.phase === 'correction' && (!session.correction || !session.lastRecord)) invalid('تصحيح مفقود');
  if (session.phase === 'question' && session.timerEnabled && !session.timer) invalid('مؤقت مفقود');
  if (session.timer !== undefined && !isValidTimer(session.timer)) invalid('المؤقت');
  if (session.result !== undefined && !isOutcome(session.result)) invalid('النتيجة');
}

function validateScoreRecords(session: Session, questionIds: Set<string>): void {
  if (session.history !== undefined && (!Array.isArray(session.history) || session.history.length > session.tiles.length ||
      new Set(session.history.map(record => record?.questionId)).size !== session.history.length)) invalid('سجل الأسئلة');
  const records: ScoreRecord[] = [...(session.history ?? []), ...(session.lastRecord ? [session.lastRecord] : [])];
  for (const record of records) {
    const scores = (side: unknown) => side as Record<string, unknown>;
    if (!isObject(record) || !questionIds.has(record.questionId) || !isOutcome(record.outcome) || !isTeamId(record.turnBefore) ||
        !isObject(record.before) || !isObject(record.after) ||
        !['A', 'B'].every(id => Number.isSafeInteger(scores(record.before)[id]) && Number.isSafeInteger(scores(record.after)[id])) ||
        typeof record.corrected !== 'boolean' || (record.power !== undefined && (!isPower(record.power) || !isTeamId(record.powerTeam))) ||
        !allowedOutcomes(record.power, record.powerTeam).includes(record.outcome)) invalid('سجل النقاط');
    // The freeze a record earned lands on a frozen question of the other team, never of the team that earned it.
    if (record.frozeQuestionId !== undefined) {
      const frozenTile = session.tiles.find(tile => tile.question.id === record.frozeQuestionId);
      if (!isTeamId(record.outcome) || !frozenTile?.frozen || frozenTile.owner === record.outcome) invalid('سجل النقاط');
    }
  }
  // Checked after the records, so a record naming the wrong question reports that first.
  // A question is only ever frozen by a result that earned the bonus, in a match that has the bonus on.
  const frozenByRecord = new Set(records.map(record => record.frozeQuestionId));
  if (session.tiles.some(tile => tile.frozen && (session.freezeThreshold === undefined || !frozenByRecord.has(tile.question.id)))) {
    invalid('سؤال مجمّد');
  }
}

function validateTiebreaker(session: Session, tie: TieBreakerState, questionIds: Set<string>, depth: number): void {
  const isShootout = tie.format === 'shootout';
  // Shootouts need two questions per attempt (one per team); old sudden-death saves need one.
  if (!isObject(tie) || (tie.format !== undefined && !isShootout) || !Array.isArray(tie.questions) ||
      tie.questions.length !== session.tieLimit * (isShootout ? 2 : 1) ||
      !Array.isArray(tie.confirmed) || tie.confirmed.length > tie.questions.length || !isTeamId(tie.first) ||
      typeof tie.earlyDraw !== 'boolean' || !TIE_STATUSES.includes(String(tie.status)) ||
      tie.questions.some(question => !isObject(question) || !isNonEmptyText(question.id) || questionIds.has(question.id) ||
        'points' in question || ![4, 5].includes(question.difficultyLevel) || !isNonEmptyText(question.question) ||
        !isNonEmptyText(question.answer) || !isValidImage(question.image) || !validOptionalExplanation(question.explanation)) ||
      new Set(tie.questions.map(question => question.id)).size !== tie.questions.length ||
      tie.confirmed.some(outcome => !isOutcome(outcome))) invalid('الجولة الفاصلة');
  if (tie.pending !== undefined && (!isObject(tie.pending) || tie.pending.index !== tie.confirmed.length ||
      (tie.pending.timer !== undefined && !isValidTimer(tie.pending.timer)) ||
      (tie.pending.revealed !== undefined && typeof tie.pending.revealed !== 'boolean'))) invalid('السؤال الفاصل المعلق');
  if (isShootout) {
    // Attempt i belongs to the first team when i is even; only that team can be credited.
    if (tie.confirmed.some((answer, index) => answer !== 'neither' && answer !== (index % 2 === 0 ? tie.first : tie.first === 'A' ? 'B' : 'A'))) {
      invalid('إجابة الفريق الآخر');
    }
    // No attempt may be confirmed after the shootout was already decided.
    for (let index = 1; index < tie.confirmed.length; index++) {
      if (shootoutResult({ ...tie, confirmed: tie.confirmed.slice(0, index) }) !== undefined) invalid('استمرار الجولة بعد الفوز');
    }
    if (session.phase === 'result' && !tie.earlyDraw && tie.status === 'finished' && session.result !== shootoutResult(tie)) invalid('نتيجة الجولة الفاصلة');
    if (session.phase === 'tie-question' && session.timer?.phase === 'steal') invalid('فرصة الفريق الآخر');
  } else if (tie.confirmed.slice(0, -1).some(answer => answer !== 'neither')) invalid('استمرار الجولة بعد الفوز');
  if (['tie-question', 'tie-scoring'].includes(session.phase) && (!tie.pending || tie.pending.index >= tie.questions.length)) invalid('سؤال فاصل مفقود');
  if (tie.correction !== undefined && (!isObject(tie.correction) || !isObject(tie.correction.original) ||
      (tie.correction.selected !== undefined && !isOutcome(tie.correction.selected)))) invalid('تصحيح الجولة الفاصلة');
  if (tie.correction) {
    // Validate the session as it was before the tiebreaker correction was opened.
    const original = tie.correction.original;
    validateSession({
      ...session,
      phase: original.status === 'finished' ? 'result' : 'tie-ready',
      result: original.status === 'finished' ? shootoutResult(original) : undefined,
      tie: original,
      correction: undefined
    }, depth + 1);
  }
}
