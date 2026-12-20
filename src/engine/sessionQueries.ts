/** Read-only questions about a session that several screens ask. They never change state. */
import type { Session, TeamId, TieBreakerState } from '../types/game';

export function categoryName(game: Session, categoryId: string): string | undefined {
  return game.categories.find(category => category.id === categoryId)?.name;
}

/** With Steal active, the stealing team answers first and the tile owner gets the 15-second chance. */
export function firstResponder(game: Session, tileOwner: TeamId): TeamId {
  return game.activePower === 'steal' ? game.activePowerTeam ?? tileOwner : tileOwner;
}

/** Tiebreaker preparation: opening the next question expires the right to correct the previous one. */
export function canCorrectTieFromReady(tie: TieBreakerState): boolean {
  return !tie.pending && tie.correctionEligible !== false && tie.confirmed.length > 0;
}

/** Final result: an early draw was ended by the host, so it has no shootout result to correct. */
export function canCorrectTieFromResult(tie: TieBreakerState | undefined): boolean {
  return !!tie && !!tie.confirmed.length && tie.correctionEligible !== false && !tie.earlyDraw;
}

/** A saved match that can still be played: anything but a final result, except a draw called mid-tiebreaker, which can be resumed. */
export function isPlayableMatch(game: Session): boolean {
  return game.phase !== 'result' || !!game.tie?.earlyDraw;
}

/** Whether the other team gets its 15-second chance after the main time runs out. */
export function allowsReboundPhase(game: Session, screen: string): boolean {
  // Shootout attempts belong to one team only.
  if (screen === 'tie-question') return game.tie?.format !== 'shootout';
  // Lock out means the other team never gets a chance at this question.
  return game.activePower !== 'lockout';
}
