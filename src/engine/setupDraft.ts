/**
 * The pre-match drafts. Categories and powers are both picked in blocks: one team
 * takes its whole share, then the other team takes its share (the host found
 * one-at-a-time turns confusing). Turns are derived from the pick counts instead
 * of being stored, so removing a pick can never leave the turn on the wrong team.
 */
import { POWERS_PER_TEAM, TEAM_IDS } from '../config/gameConfig';
import type { Power, TeamId } from '../types/game';
import { shuffle } from './assignment';
import { ALL_POWERS } from './lifelines';
import { opposite } from './rules';

export type PowerPicks = Record<TeamId, Power[]>;

export function emptyPicks(): PowerPicks {
  return { A: [], B: [] };
}

export function isDraftComplete(picks: PowerPicks): boolean {
  return picks.A.length === POWERS_PER_TEAM && picks.B.length === POWERS_PER_TEAM;
}

/** The starter picks until its block is full, then the other team. Undefined once both blocks are full. */
export function nextBlockPicker(counts: Record<TeamId, number>, starter: TeamId, perTeam: number): TeamId | undefined {
  if (counts[starter] < perTeam) return starter;
  const other = opposite(starter);
  return counts[other] < perTeam ? other : undefined;
}

export function nextPowerPicker(picks: PowerPicks, starter: TeamId): TeamId | undefined {
  return nextBlockPicker({ A: picks.A.length, B: picks.B.length }, starter, POWERS_PER_TEAM);
}

/** Gives the power to the team whose turn it is; ignored if that team already has it or the draft is complete. */
export function pickPower(picks: PowerPicks, starter: TeamId, power: Power): PowerPicks {
  const team = nextPowerPicker(picks, starter);
  if (!team || picks[team].includes(power)) return picks;
  return { ...picks, [team]: [...picks[team], power] };
}

export function removePick(picks: PowerPicks, team: TeamId, power: Power): PowerPicks {
  return { ...picks, [team]: picks[team].filter(picked => picked !== power) };
}

/** Each team's set is drawn on its own, so both teams may end up with some of the same powers. */
export function randomPowerPicks(random: () => number = Math.random): PowerPicks {
  return {
    A: shuffle(ALL_POWERS, random).slice(0, POWERS_PER_TEAM),
    B: shuffle(ALL_POWERS, random).slice(0, POWERS_PER_TEAM)
  };
}

/** Category ids each team picked; the match plays all of them, ownership only drives the turn order. */
export type CategoryPicks = Record<TeamId, string[]>;

export function emptyCategoryPicks(): CategoryPicks {
  return { A: [], B: [] };
}

/** Removes the category from whichever team picked it, or adds it for the team on turn if its block has room. */
export function toggleCategoryPick(picks: CategoryPicks, starter: TeamId, perTeam: number, id: string): CategoryPicks {
  const owner = TEAM_IDS.find(team => picks[team].includes(id));
  if (owner) return { ...picks, [owner]: picks[owner].filter(picked => picked !== id) };
  const team = nextBlockPicker({ A: picks.A.length, B: picks.B.length }, starter, perTeam);
  return team ? { ...picks, [team]: [...picks[team], id] } : picks;
}

/** Fills the starter's block first, then the other team's; used by random selection and restored preferences. */
export function splitIntoBlocks(ids: readonly string[], starter: TeamId, perTeam: number): CategoryPicks {
  return { [starter]: ids.slice(0, perTeam), [opposite(starter)]: ids.slice(perTeam, perTeam * 2) } as CategoryPicks;
}

/** Setup is split into three pages, filled in this order: match settings, then categories, then powers. */
export const SETUP_PAGES = ['settings', 'categories', 'powers'] as const;
export type SetupPage = typeof SETUP_PAGES[number];

/** Powers are drafted only after the categories, so their page stays closed until every category is chosen. */
export function canOpenSetupPage(page: SetupPage, categoriesComplete: boolean): boolean {
  return page !== 'powers' || categoriesComplete;
}

/** The step bar may only jump back: moving forward goes through each page's "next" button and its checks. */
export function isEarlierSetupPage(page: SetupPage, current: SetupPage): boolean {
  return SETUP_PAGES.indexOf(page) < SETUP_PAGES.indexOf(current);
}
