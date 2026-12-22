/**
 * Game-wide constants in one place. Changing a value here changes game behavior,
 * so treat these as part of the rules, not as styling knobs.
 * Timer durations live in `src/engine/timer.ts` (PRIMARY_MS, STEAL_MS) next to the countdown logic.
 */
import type { TeamId } from '../types/game';

/** Both teams, in display order. Typed so loops need no `as TeamId` casts. */
export const TEAM_IDS: readonly TeamId[] = ['A', 'B'];

/** Colors a team can pick on the setup screen. Saved preferences outside this list fall back to it. */
export const TEAM_PALETTE: readonly string[] = ['#2563EB', '#DC2626', '#16A34A', '#FACC15', '#9333EA'];
/** The yellow swatch needs dark text and checkmarks to stay readable. */
export const LIGHT_TEAM_COLOR = '#FACC15';

export const DEFAULT_TEAM_NAMES: Readonly<Record<TeamId, string>> = { A: 'فريق التحدي', B: 'فريق المعرفة' };
export const DEFAULT_TEAM_COLORS: Readonly<Record<TeamId, string>> = { A: TEAM_PALETTE[0], B: TEAM_PALETTE[1] };
export const DEFAULT_TIE_LIMIT = 5;
/** How many subcategories a match can use; always even, because each team drafts half. Two makes a quick game. */
export const CATEGORY_COUNT_OPTIONS = [2, 4, 6, 8, 10] as const;
export type CategoryCount = typeof CATEGORY_COUNT_OPTIONS[number];
export const DEFAULT_CATEGORY_COUNT: CategoryCount = 6;
/** Each team drafts this many of the available powers before the match. */
export const POWERS_PER_TEAM = 3;

/** Gift: the opponent receives this up front; it is refunded if the Gift is canceled before opening. */
export const GIFT_PROVISIONAL_POINTS = 200;
/** Gift: what the owner earns for a correct answer on the 600-point tile. */
export const GIFT_OWNER_REWARD = 1200;
/** Steal: extra points for the original team when the stealing team fails and the owner answers. */
export const STEAL_RECOVERY_BONUS = 200;

/** Freeze bonus: how many correct answers on the other team's questions earn it. The host picks one per match, or turns it off. */
export const FREEZE_THRESHOLD_OPTIONS = [3, 4, 5, 6] as const;
export type FreezeThreshold = typeof FREEZE_THRESHOLD_OPTIONS[number];
export const DEFAULT_FREEZE_THRESHOLD: FreezeThreshold = 3;

/** How often the running timer is advanced. */
export const TIMER_TICK_INTERVAL_MS = 200;
/** A running timer is saved at most this often (phase changes and pauses save immediately). */
export const TIMER_CHECKPOINT_INTERVAL_MS = 1000;
/** The timer ring turns to its warning color at or below this remaining time. */
export const TIMER_WARNING_MS = 10_000;
/** Board scroll position is saved once scrolling has been quiet for this long. */
export const BOARD_SCROLL_SAVE_DELAY_MS = 250;
/** Game preparation gives up waiting for the service worker after this long. */
export const SERVICE_WORKER_READY_TIMEOUT_MS = 15_000;
/** Download links keep their object URL alive this long so the browser can start the download. */
export const OBJECT_URL_REVOKE_DELAY_MS = 1000;
/** Largest question-history JSON file accepted on import. */
export const MAX_HISTORY_FILE_BYTES = 32 * 1024 * 1024;
