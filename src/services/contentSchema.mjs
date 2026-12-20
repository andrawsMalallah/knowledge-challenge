/** Shared by the browser loader and build validator: one source of content rules. */
const SLUG = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
export const NORMAL_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\/[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const MAX_CATEGORIES = 500;
const MAX_SUBCATEGORIES_PER_CATEGORY = 1000;
const MAX_QUESTIONS_PER_FILE = 1000;
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

// Structural validation accepts Arabic and Latin; selective naming is reviewed editorially.
function contentText(value) {
  return typeof value === 'string' && value.trim().length > 0 && /[\p{L}\p{N}]/u.test(value) &&
    [...value].every(character => !/\p{L}/u.test(character) || /[\p{Script=Arabic}\p{Script=Latin}]/u.test(character) || character === '\u0640');
}

function exactKeys(value, allowed) {
  return Object.keys(value).every(key => allowed.includes(key));
}

const isSlug = value => typeof value === 'string' && SLUG.test(value);

export function parseCategoryTree(value) {
  if (!isObject(value) || !exactKeys(value, ['categories']) || !Array.isArray(value.categories)
    || value.categories.length > MAX_CATEGORIES) throw Error('فهرس التصنيفات غير صالح');
  const categoryIds = new Set();
  return value.categories.map(category => {
    // 'tiebreakers' is reserved for the tiebreaker pool.
    if (!isObject(category) || !exactKeys(category, ['id', 'name', 'subcategories']) || !isSlug(category.id)
      || category.id === 'tiebreakers' || categoryIds.has(category.id) || !contentText(category.name)
      || !Array.isArray(category.subcategories) || category.subcategories.length > MAX_SUBCATEGORIES_PER_CATEGORY) {
      throw Error('بيانات التصنيف الرئيسي غير صالحة');
    }
    categoryIds.add(category.id);
    const subcategoryIds = new Set();
    return {
      id: category.id,
      name: category.name,
      subcategories: category.subcategories.map(subcategory => {
        const hasCount = isObject(subcategory) && 'questionCount' in subcategory;
        if (!isObject(subcategory) || !exactKeys(subcategory, ['id', 'name', 'questionCount']) || !isSlug(subcategory.id)
          || subcategoryIds.has(subcategory.id) || !contentText(subcategory.name)
          || (hasCount && (!Number.isSafeInteger(subcategory.questionCount) || subcategory.questionCount < 0))) {
          throw Error('بيانات التصنيف الفرعي غير صالحة');
        }
        subcategoryIds.add(subcategory.id);
        return { id: subcategory.id, name: subcategory.name, questionCount: hasCount ? subcategory.questionCount : undefined };
      })
    };
  });
}

export function questionFile(category, subcategory) {
  if (!isSlug(category) || !isSlug(subcategory)) throw Error('معرّف التصنيف غير صالح');
  return `/data/questions/normal/${category}/${subcategory}/questions.json`;
}

export const TIE_FILE = '/data/questions/tiebreaker/questions.json';

/**
 * Duplicate-prompt key shared by the build compiler and the admin upload check,
 * so both reject exactly the same duplicates. Ignores Arabic diacritics, tatweel
 * and whitespace differences.
 */
export function normalizePrompt(text) {
  // Tashkeel marks U+064B–U+065F, superscript alef U+0670 and tatweel U+0640 (escaped: Arabic
  // characters in a regex class display right-to-left and are easy to misread).
  return text.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/\s+/g, ' ').trim();
}

/** Parse one compiled question file; `category === 'tiebreakers'` with a null subcategory is the tiebreaker pool. */
export function parseQuestionFile(value, category, subcategory) {
  const tie = category === 'tiebreakers' && subcategory === null;
  if (!tie && (!isSlug(category) || !isSlug(subcategory))) throw Error('معرّف التصنيف غير صالح');
  if (!isObject(value) || !exactKeys(value, ['category', 'subcategory', 'totalQuestions', 'questions'])
    || value.category !== category || value.subcategory !== subcategory
    || !Number.isSafeInteger(value.totalQuestions) || value.totalQuestions < 0 || value.totalQuestions > MAX_QUESTIONS_PER_FILE
    || !Array.isArray(value.questions) || value.questions.length !== value.totalQuestions) {
    throw Error('بنية ملف الأسئلة أو العدد أو التصنيف غير مطابق');
  }
  const questionIds = new Set();
  return value.questions.map(row => {
    if (!isObject(row) || !exactKeys(row, ['id', 'points', 'difficultyLevel', 'question', 'answer', 'format', 'image_path', 'audio_path', 'image_alt'])
      || !Number.isSafeInteger(row.id) || row.id < 1 || questionIds.has(row.id)) throw Error('معرّف سؤال مكرر أو غير صالح');
    questionIds.add(row.id);
    if (!contentText(row.question) || !contentText(row.answer)) throw Error('يجب أن يتكون السؤال والإجابة من نص عربي أو لاتيني صالح');
    const allowedLevels = tie ? [4, 5] : [1, 2, 3, 4, 5];
    const allowedPoints = tie ? [0] : [200, 400, 600];
    if (!Number.isInteger(row.difficultyLevel) || !allowedLevels.includes(row.difficultyLevel) || !allowedPoints.includes(row.points)) {
      throw Error('نقاط السؤال أو مستوى الصعوبة غير صالح');
    }
    // Media is not supported yet: every question must be plain text.
    if (row.format !== 'text' || row.image_path !== null || row.audio_path !== null || (row.image_alt !== undefined && row.image_alt !== null)) {
      throw Error(tie ? 'الأسئلة الفاصلة نصية فقط دائمًا' : 'الأسئلة النصية فقط مدعومة حاليًا؛ يجب أن تكون مسارات الوسائط فارغة');
    }
    // Namespaced internal identities preserve the existing session/backup engine while disk IDs stay numeric.
    return {
      id: tie ? `tiebreakers/${row.id}` : `normal/${category}/${subcategory}/${row.id}`,
      ...(tie ? {} : { categoryId: `${category}/${subcategory}`, points: row.points }),
      difficultyLevel: row.difficultyLevel,
      question: row.question,
      answer: row.answer
    };
  });
}
