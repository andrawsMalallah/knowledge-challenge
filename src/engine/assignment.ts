import type { Category, Question, TeamId, Tile, TieQuestion } from '../types/game';
import type { CategoryCount } from '../config/gameConfig';
import { allowedDifficulty, tiers } from './rules';
import { validOptionalExplanation } from './questionContent';
import { validImagePath } from '../services/imageValidation';

const imagePath = (value: unknown): boolean => value === undefined || (
  typeof value === 'string' && validImagePath(value)
);
const nonEmpty = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

/** Validate untrusted JSON at runtime, rather than relying on TypeScript casts. */
export function validateQuestions(categories: Category[], questions: Question[], ties: TieQuestion[]): string[] {
  const issues: string[] = [];
  const questionIds = new Set<string>();
  const categoryIds = new Set(categories.map(category => category.id));
  for (const candidate of [...questions, ...ties]) {
    if (!candidate || typeof candidate !== 'object') {
      issues.push('سجل سؤال غير صالح');
      continue;
    }
    const question = candidate as Question | TieQuestion;
    const label = String(question.id);
    if (!nonEmpty(question.id) || questionIds.has(question.id)) issues.push(`معرّف سؤال مكرر أو مفقود: ${label}`);
    if (nonEmpty(question.id)) questionIds.add(question.id);
    if (!nonEmpty(question.question) || !nonEmpty(question.answer)) issues.push(`سؤال غير مكتمل: ${label}`);
    if (!imagePath(question.image)) issues.push(`مسار صورة غير صالح: ${label}`);
    if (!validOptionalExplanation(question.explanation)) issues.push(`شرح الإجابة غير صالح: ${label}`);
    // Only regular questions have points; tiebreakers must be hard (level 4 or 5).
    if ('points' in question) {
      if (!categoryIds.has(question.categoryId)) issues.push(`تصنيف غير معروف: ${label}`);
      if (!allowedDifficulty[question.points]?.includes(question.difficultyLevel)) issues.push(`مستوى غير مناسب: ${label}`);
    } else if (question.difficultyLevel !== 4 && question.difficultyLevel !== 5) {
      issues.push(`سؤال فاصل غير صعب: ${label}`);
    }
  }
  return issues;
}

/** Fisher-Yates: unlike sort(() => random() - .5), each ordering is unbiased for a uniform RNG. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const roll = random();
    if (!Number.isFinite(roll) || roll < 0 || roll >= 1) throw new Error('مصدر الاختيار العشوائي غير صالح');
    const swapIndex = Math.floor(roll * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

/** Select from the same eligible subcategories as setup, without favoring small parent groups. */
export function selectRandomCategoryIds(categories: readonly Category[], count: CategoryCount, random: () => number = Math.random): string[] {
  const categoryIds = [...new Set(categories.filter(category => category.isPlayable !== false).map(category => category.id))];
  if (categoryIds.length < count) throw new Error('لا توجد تصنيفات فرعية كافية للعدد المطلوب.');
  return shuffle(categoryIds, random).slice(0, count);
}

export function assignBalanced(categories: Category[], questions: Question[], random: () => number = Math.random): Tile[] {
  return assignBalancedAvoiding(categories, questions, new Set(), random).tiles;
}

/** Group questions by difficulty level, keeping first-seen order. */
function groupByDifficulty(questions: Question[], onEach?: (question: Question) => void): Map<number, Question[]> {
  const groups = new Map<number, Question[]>();
  // Append in place to avoid repeatedly copying large difficulty pools.
  for (const question of questions) {
    const group = groups.get(question.difficultyLevel);
    if (group) group.push(question);
    else groups.set(question.difficultyLevel, [question]);
    onEach?.(question);
  }
  return groups;
}

/** Groups with at least two questions can supply a same-difficulty pair for both teams. */
const pairableGroups = (groups: Map<number, Question[]>) => [...groups.values()].filter(group => group.length >= 2);

/**
 * Pick, for every category and tier, two questions of the same difficulty (one per team),
 * preferring questions not used before. A pool with no unused pair starts a new cycle:
 * its IDs are returned in `resetIds` so the caller can clear them from the history.
 */
export function assignBalancedAvoiding(
  categories: Category[], questions: Question[], usedIds: ReadonlySet<string>, random: () => number = Math.random
): { tiles: Tile[]; resetIds: string[] } {
  const issues = validateQuestions(categories, questions, []);
  if (issues.length) throw new Error(issues.join('؛ '));
  const tiles: Tile[] = [];
  const resetIds = new Set<string>();
  for (const category of categories) for (const points of tiers) {
    const eligible = questions.filter(question => question.categoryId === category.id && question.points === points
      && allowedDifficulty[points].includes(question.difficultyLevel));
    let matchedGroups = pairableGroups(groupByDifficulty(eligible.filter(question => !usedIds.has(question.id))));
    if (!matchedGroups.length) {
      matchedGroups = pairableGroups(groupByDifficulty(eligible, question => resetIds.add(question.id)));
    }
    if (!matchedGroups.length) throw new Error(`التصنيف ${category.name} يفتقر إلى سؤالين متوازنين لفئة ${points}`);
    const groupIndex = Math.floor(random() * matchedGroups.length);
    if (groupIndex < 0 || groupIndex >= matchedGroups.length) throw new Error('مصدر الاختيار العشوائي غير صالح');
    const pair = shuffle(matchedGroups[groupIndex], random).slice(0, 2);
    const owners: TeamId[] = random() < 0.5 ? ['A', 'B'] : ['B', 'A'];
    pair.forEach((question, index) => tiles.push({ question, owner: owners[index], completed: false }));
  }
  if (new Set(tiles.map(tile => tile.question.id)).size !== tiles.length) throw new Error('تكرار معرّفات الأسئلة');
  return { tiles, resetIds: [...resetIds] };
}

/** Pick `maximum` distinct tiebreakers, preferring unused ones; an exhausted pool starts a new cycle. */
export function selectTiebreakersAvoiding(
  pool: TieQuestion[], maximum: number, usedIds: ReadonlySet<string>, random: () => number = Math.random
): { questions: TieQuestion[]; resetIds: string[] } {
  if (!Number.isInteger(maximum) || maximum < 1 || maximum > 10) throw new Error('عدد أسئلة الجولة الفاصلة يجب أن يكون بين 1 و10');
  const issues = validateQuestions([], [], pool);
  if (issues.length) throw new Error(issues.join('؛ '));
  if (pool.length < maximum) throw new Error('مخزون الجولة الفاصلة غير كافٍ');
  const unused = pool.filter(question => !usedIds.has(question.id));
  const resetIds = unused.length < maximum ? pool.map(question => question.id) : [];
  return { questions: shuffle(unused.length >= maximum ? unused : pool, random).slice(0, maximum), resetIds };
}
