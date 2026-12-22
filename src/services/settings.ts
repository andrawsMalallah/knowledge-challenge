/** Small non-authoritative UI preferences. Game progress remains in IndexedDB. */
import {
  CATEGORY_COUNT_OPTIONS, DEFAULT_FREEZE_THRESHOLD, DEFAULT_TEAM_NAMES, FREEZE_THRESHOLD_OPTIONS, POWERS_PER_TEAM,
  type CategoryCount, type FreezeThreshold
} from '../config/gameConfig';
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
  categoryCount: CategoryCount;
  categoryIds: string[];
  /** The power draft in progress; missing in preferences saved before the draft existed. */
  powerPicks?: PowerPicks;
  /** Freeze bonus threshold, or 'off' to play without it. */
  freezeThreshold: FreezeThreshold | 'off';
}
const STORAGE_KEY = 'arabic-trivia:setup:v1';
const COLOR = /^#[0-9a-fA-F]{6}$/;
const CATEGORY_ID = /^[a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)?$/;

/** Preferences saved before the bonus existed, or damaged ones, get the default rather than losing everything else. */
function readFreezeThreshold(value: unknown): FreezeThreshold | 'off' {
  if (value === 'off') return 'off';
  return FREEZE_THRESHOLD_OPTIONS.find(option => option === value) ?? DEFAULT_FREEZE_THRESHOLD;
}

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
        !(CATEGORY_COUNT_OPTIONS as readonly number[]).includes(stored.categoryCount as number) || !Array.isArray(stored.categoryIds) ||
        stored.categoryIds.length > 8 || stored.categoryIds.some(id => typeof id !== 'string' || !CATEGORY_ID.test(id)) ||
        new Set(stored.categoryIds).size !== stored.categoryIds.length) return;
    // Select supported fields so retired preferences are dropped on the next save.
    return { teamAColor:stored.teamAColor, teamBColor:stored.teamBColor, timerEnabled:stored.timerEnabled,
      tieLimit:stored.tieLimit, categoryCount:stored.categoryCount, categoryIds:stored.categoryIds,
      powerPicks: readPowerPicks(stored.powerPicks), freezeThreshold: readFreezeThreshold(stored.freezeThreshold),
      // Refreshes restore preferences; migrate only the former default names.
      teamAName: stored.teamAName === 'الفريق الأول' ? DEFAULT_TEAM_NAMES.A : stored.teamAName,
      teamBName: stored.teamBName === 'الفريق الثاني' ? DEFAULT_TEAM_NAMES.B : stored.teamBName } as unknown as SetupPreferences;
  } catch { return; }
}

/** A blocked/full localStorage must not stop game play or IndexedDB saves. */
export function saveSetupPreferences(value: SetupPreferences): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch { /* optional preference only */ }
}
