import type { Power, Session, Team, TeamId, Tier } from '../types/game';
import { eligibility, opposite, scoreDelta } from './rules';
import { GIFT_PROVISIONAL_POINTS } from '../config/gameConfig';

/** Every power, in the order the setup draft and the board show them. */
export const ALL_POWERS: readonly Power[] = ['risk', 'gift', 'steal', 'lockout', 'two-answers'];
/** What a team has in a save made before the draft existed: the original three. */
export const LEGACY_POWERS: readonly Power[] = ['risk', 'gift', 'steal'];

export const POWER_LABELS: Record<Power, string> = {
  risk: 'مخاطرة النقاط', gift: 'الهدية المسمومة', steal: 'خطف السؤال',
  lockout: 'إغلاق السؤال', 'two-answers': 'إجابتان'
};

/** A few words for the setup draft cards (user decision: the full rules live in the how-to-play guide). */
export const POWER_SUMMARIES: Record<Power, string> = {
  risk: 'الصح يضاعف، والخطأ يخصم.',
  gift: 'على 600: للخصم 200، ولكم 1200 إن أصبتم.',
  steal: 'أجيبوا أولًا عن سؤال الخصم.',
  lockout: 'لا فرصة للخصم.',
  'two-answers': 'إجابتان، تكفي واحدة.'
};

/** The rules as the how-to-play guide words them. */
export const POWER_DESCRIPTIONS: Record<Power, string> = {
  risk: 'ضاعف نقاط السؤال عند الإجابة الصحيحة، واخسر قيمته عند الخطأ.',
  gift: 'على سؤال 600: يحصل الخصم على 200 فورًا، وتربح 1200 إن أجبت صحيحًا.',
  steal: 'في دور الخصم: أجب أولًا عن السؤال الذي اختاره.',
  lockout: 'لا فرصة للفريق الآخر: فريقك وحده يمكنه الفوز بنقاط السؤال.',
  'two-answers': 'قدّم إجابتين، وتُحتسب صحيحة إذا كانت إحداهما صحيحة.'
};

export function teamPowers(team: Team): readonly Power[] {
  return team.powers ?? LEGACY_POWERS;
}

export function available(game: Session, power: Power, actor: TeamId): boolean {
  if (game.phase !== 'board' && game.phase !== 'prequestion') return false;
  // The draft is the rule, not just what the UI shows: an undrafted power is never usable.
  if (!teamPowers(game.teams[actor]).includes(power)) return false;
  if (game.teams[actor].used.includes(power)) return false;
  const selected = !!game.activeId;
  const hasOwn600 = game.tiles.some(tile => tile.owner === actor && tile.question.points === 600 && !tile.completed);
  if (power === 'steal') {
    return game.phase === 'prequestion' && selected && actor === opposite(game.turn) &&
      (!game.activePower || (game.activePower === 'steal' && game.activePowerTeam === actor));
  }
  return eligibility(power, actor, game.turn, hasOwn600, selected,
    !!game.activePower && (game.activePower === 'steal' || game.activePowerTeam !== actor));
}

/** Provisional Gift +200 is a real persisted score while selected, refunded on cancellation. */
export function togglePower(game: Session, power: Power, actor: TeamId): Session {
  if (game.activePower === power && game.activePowerTeam === actor) {
    if (!['board', 'prequestion'].includes(game.phase)) throw new Error('لا يمكن إلغاء قوة ملتزمة');
    return clearPower(game);
  }
  if (!available(game, power, actor)) throw new Error('هذه القوة غير متاحة الآن');
  const cleared = clearPower(game);
  const teams = power === 'gift' ? {
    ...cleared.teams,
    [opposite(actor)]: { ...cleared.teams[opposite(actor)], score: cleared.teams[opposite(actor)].score + GIFT_PROVISIONAL_POINTS }
  } : cleared.teams;
  return { ...cleared, teams, activePower: power, activePowerTeam: actor };
}

export function clearPower(game: Session): Session {
  if (game.activePower !== 'gift' || !game.activePowerTeam) {
    return { ...game, activePower: undefined, activePowerTeam: undefined };
  }
  const recipient = opposite(game.activePowerTeam);
  return { ...game, activePower: undefined, activePowerTeam: undefined,
    teams: { ...game.teams, [recipient]: { ...game.teams[recipient], score: game.teams[recipient].score - GIFT_PROVISIONAL_POINTS } }
  };
}

export function selectOwnTile(game: Session, id: string): Session {
  if (game.phase !== 'board' || game.activeId) throw new Error('لا يمكن اختيار سؤال الآن');
  const tile = game.tiles.find(candidate => candidate.question.id === id);
  if (!tile || tile.completed || tile.owner !== game.turn) throw new Error('هذا السؤال ليس متاحًا لفريقك');
  if (game.activePower === 'gift' && tile.question.points !== 600) throw new Error('الهدية المسمومة تتطلب سؤال 600');
  return { ...game, activeId: id, phase: 'prequestion' };
}

export function cancelSelection(game: Session): Session {
  if (game.phase !== 'prequestion') throw new Error('لا يوجد سؤال مختار');
  // Steal locks the selection until the opposing team explicitly cancels it.
  if (game.activePower === 'steal') throw new Error('يجب إلغاء خطف السؤال أولًا');
  return { ...clearPower(game), activeId: undefined, phase: 'board' };
}

export function commitPower(game: Session): Session {
  if (!game.activePower || !game.activePowerTeam) return game;
  const team = game.activePowerTeam;
  if (game.teams[team].used.includes(game.activePower)) throw new Error('استخدمت هذه القوة سابقًا');
  return { ...game, teams: { ...game.teams,
    [team]: { ...game.teams[team], used: [...game.teams[team].used, game.activePower] } } };
}

export function additionalDelta(game: Session, points: Tier, outcome: TeamId | 'neither'): Record<TeamId,number> {
  const original = scoreDelta(points, game.turn, outcome, game.activePower, game.activePowerTeam);
  if (game.activePower === 'gift' && game.activePowerTeam) original[opposite(game.activePowerTeam)] -= GIFT_PROVISIONAL_POINTS;
  // Freeze bonus: the owner of a frozen question can't gain points on it, but losses (a failed Risk) still apply,
  // and the other team scores normally.
  const scoredTile = game.tiles.find(tile => tile.question.id === game.activeId);
  if (scoredTile?.frozen && original[scoredTile.owner] > 0) original[scoredTile.owner] = 0;
  return original;
}
