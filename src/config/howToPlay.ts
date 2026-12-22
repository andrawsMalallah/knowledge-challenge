/**
 * The in-game "كيف تلعب؟" guide: a short version of the README's player guide.
 * Every number and every power comes from the game's own constants, so the page
 * can never disagree with the rules (tests/how-to-play.test.ts checks this).
 * Voice: the host is addressed in the singular ("اضغط"), the teams in the plural ("اختاروا").
 */
import {
  DEFAULT_FREEZE_THRESHOLD, FREEZE_THRESHOLD_OPTIONS, GIFT_OWNER_REWARD, GIFT_PROVISIONAL_POINTS,
  POWERS_PER_TEAM, STEAL_RECOVERY_BONUS
} from './gameConfig';
import { ALL_POWERS, POWER_DESCRIPTIONS, POWER_LABELS } from '../engine/lifelines';
import { tiers } from '../engine/rules';
import { PRIMARY_MS, STEAL_MS } from '../engine/timer';
import { formatNumber } from '../services/formatting';
import type { Power } from '../types/game';

export interface HowToPlayPower { id: Power; label: string; rule: string; }

export interface HowToPlaySection {
  /** Anchor for the table of contents; also the section's stable test name. */
  id: string;
  title: string;
  paragraphs: string[];
  /** A short bulleted list under the paragraphs. */
  items?: string[];
  /** Only the powers section: one card per power. */
  powers?: HowToPlayPower[];
}

const primarySeconds = formatNumber(PRIMARY_MS / 1000);
const stealSeconds = formatNumber(STEAL_MS / 1000);
const pointValues = tiers.map(formatNumber).join(' و');
const freezeOptions = FREEZE_THRESHOLD_OPTIONS.map(formatNumber).join(' أو ');
const [smallest, middle, largest] = tiers.map(formatNumber);

export const HOW_TO_PLAY_SECTIONS: readonly HowToPlaySection[] = [
  {
    id: 'idea',
    title: 'الفكرة',
    paragraphs: [
      'فريقان يتنافسان على جهاز واحد، ومقدّم واحد يدير اللعبة: يقرأ السؤال، ويكشف الإجابة، ويحدد من أجاب صحيحًا.',
      'الفريق صاحب أعلى نقاط بعد انتهاء اللوحة هو الفائز.'
    ]
  },
  {
    id: 'setup',
    title: 'تجهيز المباراة',
    paragraphs: ['يمر الإعداد بثلاث صفحات بالترتيب، ويمكنك الرجوع لأي صفحة سابقة دون فقدان ما اخترته.'],
    items: [
      'الإعدادات: اسم كل فريق ولونه، والمؤقت، وعدد التصنيفات، وحد الجولة الفاصلة، ومكافأة التجميد.',
      'التصنيفات: يختار كل فريق نصف التصنيفات؛ فريق يختار نصيبه كاملًا ثم الفريق الآخر.',
      `القوى الخاصة: يختار كل فريق ${formatNumber(POWERS_PER_TEAM)} قوى من ${formatNumber(ALL_POWERS.length)}، ويمكن للفريقين اختيار القوة نفسها.`
    ]
  },
  {
    id: 'board',
    title: 'اللوحة والأدوار',
    paragraphs: [
      `لكل فريق في كل تصنيف ثلاثة أسئلة خاصة به: ${pointValues} نقطة، وكلما زادت النقاط زادت الصعوبة.`,
      'يتناوب الفريقان: في دوره يختار الفريق سؤالًا من أسئلته هو فقط. تنتهي المباراة عند لعب كل أسئلة اللوحة.'
    ]
  },
  {
    id: 'question',
    title: 'السؤال والمؤقت',
    paragraphs: [
      `اضغط «عرض السؤال» واقرأه بصوت عالٍ. للفريق صاحب السؤال ${primarySeconds} ثانية للإجابة، فإن لم يُجب تنتقل الفرصة للفريق الآخر ${stealSeconds} ثانية.`,
      'اضغط على المؤقت لإيقافه مؤقتًا ثم اضغط عليه مرة أخرى لمتابعته، أو اضغط على «إظهار الإجابة» في أي لحظة، ثم اختر من أجاب صحيحًا وأكّد النتيجة.'
    ]
  },
  {
    id: 'points',
    title: 'النقاط',
    paragraphs: ['من يجيب صحيحًا يحصل على نقاط السؤال، ولا تُخصم نقاط على الإجابة الخاطئة إلا مع قوة «مخاطرة النقاط». قد تنزل النقاط تحت الصفر إذا انقلبت قوة على صاحبها.'],
    items: [
      `سؤال ${middle} لفريقكم وأجبتم صحيحًا: +${middle} لكم.`,
      `أجاب الفريق الآخر في فرصته على سؤال ${smallest} لكم: +${smallest} له.`,
      `لم يُجب أحد على سؤال ${largest}: لا يتغير شيء.`
    ]
  },
  {
    id: 'powers',
    title: 'القوى الخاصة',
    paragraphs: [
      'كل قوة تُستخدم مرة واحدة في المباراة، وقوة واحدة فقط على كل سؤال. يمكن إلغاء القوة حتى عرض السؤال؛ بعد العرض تُحتسب مستخدمة.'
    ],
    powers: ALL_POWERS.map(id => ({ id, label: POWER_LABELS[id], rule: POWER_DESCRIPTIONS[id] })),
    items: [
      `الهدية المسمومة: يحصل الخصم على ${formatNumber(GIFT_PROVISIONAL_POINTS)} نقطة فورًا مهما حدث، وتربحون ${formatNumber(GIFT_OWNER_REWARD)} إن أجبتم صحيحًا.`,
      `خطف السؤال: إن أخطأ الفريق الخاطف وأجاب صاحب السؤال صحيحًا، يحصل صاحب السؤال على قيمته مع ${formatNumber(STEAL_RECOVERY_BONUS)} نقطة إضافية.`
    ]
  },
  {
    id: 'freeze',
    title: 'مكافأة التجميد',
    paragraphs: [
      `أجيبوا صحيحًا على أسئلة الفريق الآخر (في فرصة الـ${stealSeconds} ثانية أو بخطف ناجح) ${freezeOptions} مرات حسب الإعداد (${formatNumber(DEFAULT_FREEZE_THRESHOLD)} افتراضيًا)، فيُجمَّد سرًّا سؤال عشوائي من أسئلته.`,
      `مع تصنيفين لكل فريق ${formatNumber(2 * tiers.length)} أسئلة فقط، فلا يتاح اختيار ${formatNumber(Math.max(...FREEZE_THRESHOLD_OPTIONS))}.`,
      'تحت نقاط كل فريق خانات ❄️ تمتلئ مع كل إجابة صحيحة للفريق الآخر على أسئلته، وحين تمتلئ كلها يُجمَّد أحد أسئلته.',
      'لا يُعرف السؤال المجمّد إلا عند إظهار إجابته، ولا يحصل صاحبه على أي نقاط منه، لكن الخسارة تبقى. تُكسب المكافأة مرة واحدة لكل فريق.'
    ]
  },
  {
    id: 'correction',
    title: 'تصحيح خطأ',
    paragraphs: [
      'أكّدت نتيجة خاطئة؟ اضغط «تراجع عن آخر نتيجة» على اللوحة، واختر النتيجة الصحيحة، وتُعاد الحسابات كأن الاختيار كان صحيحًا من البداية.',
      'يمكن تصحيح آخر سؤال فقط، وقبل عرض السؤال التالي.'
    ]
  },
  {
    id: 'tiebreaker',
    title: 'الجولة الفاصلة',
    paragraphs: [
      'إذا تعادلت النقاط بعد انتهاء اللوحة تبدأ جولة فاصلة مثل ركلات الترجيح: لكل فريق عدد محاولات محدد، ويجيب صاحب المحاولة فقط.',
      'تُحسم الجولة عندما يستحيل اللحاق بالمتصدر. القوى لا تُستخدم فيها، ونقاط المباراة لا تتغير.',
      'يُختار الفريق البادئ عشوائيًا، وإذا بقي التساوي بعد جميع المحاولات تنتهي المباراة بالتعادل.'
    ]
  },
  {
    id: 'end',
    title: 'نهاية المباراة',
    paragraphs: ['تظهر النتيجة النهائية بعد آخر سؤال أو بعد حسم الجولة الفاصلة.'],
    items: [
      '«الرئيسية» تحفظ المباراة، ويمكنك متابعتها لاحقًا من الشاشة الرئيسية.',
      '«إنهاء بالتعادل» في الجولة الفاصلة يعلن التعادل ويبقي المباراة محفوظة لمتابعة الجولة لاحقًا.',
      '«إنهاء اللعبة» يحذف المباراة نهائيًا بعد التأكيد.'
    ]
  }
];
