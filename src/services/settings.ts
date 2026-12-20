/** Small non-authoritative UI preferences. Game progress remains in IndexedDB. */
import { DEFAULT_TEAM_NAMES, POWERS_PER_TEAM } from '../config/gameConfig';
import { ALL_POWERS } from '../engine/lifelines';
import type { PowerPicks } from '../engine/setupDraft';
import type { Power } from '../types/game';

export interface SetupPreferences {
  teamAName: string;
  teamBName: string;
  teamAColor: string;
  teamBColor: string;
  timerEnabled: boolean;
  tieLimit: number;
  categoryCount: 4 | 6 | 8;
  categoryIds: string[];
  /** The power draft in progress; missing in preferences saved before the draft existed. */
  powerPicks?: PowerPicks;
}
const STORAGE_KEY = 'arabic-trivia:setup:v1';
const COLOR = /^#[0-9a-fA-F]{6}$/;
const CATEGORY_ID = /^[a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)?$/;

/** A damaged draft only drops the draft, never the team names and categories saved beside it. */
function readPowerPicks(value: unknown): PowerPicks | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return;
  const picks = value as Record<string, unknown>;
  const isValidList = (list: unknown): list is Power[] => Array.isArray(list) && list.length <= POWERS_PER_TEAM &&
    list.every(power => ALL_POWERS.includes(power as Power)) && new Set(list).size === list.length;
  if (!isValidList(picks.A) || !isValidList(picks.B)) return;
  return { A: picks.A, B: picks.B };
}

export function loadSetupPreferences(): SetupPreferences | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return;
    const stored = value as Record<string, unknown>;
    if (typeof stored.teamAName !== 'string' || typeof stored.teamBName !== 'string' ||
        stored.teamAName.length > 35 || stored.teamBName.length > 35 ||
        typeof stored.teamAColor !== 'string' || !COLOR.test(stored.teamAColor) ||
        typeof stored.teamBColor !== 'string' || !COLOR.test(stored.teamBColor) ||
        stored.teamAColor === stored.teamBColor || typeof stored.timerEnabled !== 'boolean' ||
        !Number.isInteger(stored.tieLimit) || (stored.tieLimit as number) < 1 || (stored.tieLimit as number) > 5 ||
        ![4, 6, 8].includes(stored.categoryCount as number) || !Array.isArray(stored.categoryIds) ||
        stored.categoryIds.length > 8 || stored.categoryIds.some(id => typeof id !== 'string' || !CATEGORY_ID.test(id)) ||
        new Set(stored.categoryIds).size !== stored.categoryIds.length) return;
    // Select supported fields so retired preferences are dropped on the next save.
    return { teamAColor:stored.teamAColor, teamBColor:stored.teamBColor, timerEnabled:stored.timerEnabled,
      tieLimit:stored.tieLimit, categoryCount:stored.categoryCount, categoryIds:stored.categoryIds,
      powerPicks: readPowerPicks(stored.powerPicks),
      // Refreshes restore preferences; migrate only the former default names.
      teamAName: stored.teamAName === 'الفريق الأول' ? DEFAULT_TEAM_NAMES.A : stored.teamAName,
      teamBName: stored.teamBName === 'الفريق الثاني' ? DEFAULT_TEAM_NAMES.B : stored.teamBName } as unknown as SetupPreferences;
  } catch { return; }
}

/** A blocked/full localStorage must not stop game play or IndexedDB saves. */
export function saveSetupPreferences(value: SetupPreferences): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch { /* optional preference only */ }
}
