<script lang="ts">
  import { TEAM_IDS } from '../../config/gameConfig';
  import { opposite } from '../../engine/rules';
  import { tieStarter } from '../../engine/tiebreaker';
  import type { Outcome, Session, TeamId, TieBreakerState } from '../../types/game';

  let { game }: { game: Session } = $props();

  /** The team whose attempt is next glows like the board's turn team, but only while the shootout is being played:
      not on the result screen after it ended or after a draw was called. */
  const turnTeam = $derived(game.tie && game.phase.startsWith('tie-') && game.tie.status !== 'finished' && !game.tie.earlyDraw
    ? tieStarter(game.tie) : undefined);

  /** Attempts alternate from the first team, so even indexes belong to `tie.first`. */
  function attemptResults(tie: TieBreakerState, team: TeamId): Outcome[] {
    return tie.confirmed.filter((_answer, index) => (index % 2 === 0 ? tie.first : opposite(tie.first)) === team);
  }

  function attemptLabel(result: Outcome | undefined, team: TeamId): string {
    if (result === team) return 'صحيحة';
    return result === 'neither' ? 'خاطئة' : 'لم تلعب';
  }

  function attemptSymbol(result: Outcome | undefined, team: TeamId): string {
    if (result === team) return '✓';
    return result === 'neither' ? '✕' : '○';
  }
</script>

<!-- Also on the result of a draw called mid-shootout, so the attempts played so far stay visible. -->
{#if game.tie?.format === 'shootout' && (game.phase.startsWith('tie-') || game.tie.status === 'finished' || game.tie.earlyDraw)}
  <section class="shootout-scoreboard" aria-label="نتيجة الجولة الفاصلة" aria-live="polite">
    {#each TEAM_IDS as team}
      {@const results = attemptResults(game.tie, team)}
      <div class="shootout-team" class:shootout-team-turn={turnTeam === team} style:--team-color={game.teams[team].color}
        aria-current={turnTeam === team ? 'true' : undefined}>
        <strong>{game.teams[team].name}: <bdi>{results.filter(answer => answer === team).length}</bdi></strong>
        <div class="shootout-attempts">
          {#each Array(game.tieLimit) as _attempt, index}
            <span class:scored={results[index] === team} class:missed={results[index] === 'neither'}
              aria-label={`المحاولة ${index + 1}: ${attemptLabel(results[index], team)}`}>{attemptSymbol(results[index], team)}</span>
          {/each}
        </div>
      </div>
    {/each}
  </section>
{/if}

<style>
  .shootout-scoreboard {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-block: 20px;
    text-align: start;
  }

  .shootout-team {
    min-width: 0;
    background: var(--color-surface);
    /* 3px top stripe, as on the board's score cards, so the shared turn-glow animation below lines up with it. */
    box-shadow: inset 0 3px 0 var(--team-color);
    border-radius: var(--radius-md);
    padding: 14px;
  }

  /* Same pulsing glow as the board's .team-turn; turn-glow is the global keyframes in global.css. */
  .shootout-team-turn {
    box-shadow: inset 0 3px 0 var(--team-color), 0 0 0 1px var(--team-color),
      0 0 32px -6px color-mix(in srgb, var(--team-color) 80%, #ffffff00);
    animation: turn-glow 2.6s ease-in-out infinite;
  }

  .shootout-attempts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
    direction: ltr;
  }

  .shootout-attempts span {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border: 1px solid var(--color-text-muted);
    border-radius: 50%;
    color: var(--color-text-soft);
  }

  .shootout-attempts .scored {
    color: var(--color-success);
    border-color: var(--color-success);
    background: color-mix(in srgb, var(--color-success) 15%, transparent);
  }

  .shootout-attempts .missed {
    color: var(--color-danger);
    border-color: var(--color-danger);
  }
</style>
