<script lang="ts">
  import { TEAM_IDS } from '../../config/gameConfig';
  import { opposite } from '../../engine/rules';
  import type { Outcome, Session, TeamId, TieBreakerState } from '../../types/game';

  let { game }: { game: Session } = $props();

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

{#if game.tie?.format === 'shootout' && (game.phase.startsWith('tie-') || game.tie.status === 'finished')}
  <section class="shootout-scoreboard" aria-label="نتيجة الجولة الفاصلة" aria-live="polite">
    {#each TEAM_IDS as team}
      {@const results = attemptResults(game.tie, team)}
      <div class="shootout-team" style:--team-color={game.teams[team].color}>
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
    border-top: 4px solid var(--team-color);
    border-radius: 12px;
    padding: 14px;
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
    border: 1px solid #94a3b8;
    border-radius: 50%;
    color: var(--color-text-soft);
  }

  .shootout-attempts .scored {
    color: #86efac;
    border-color: #86efac;
  }

  .shootout-attempts .missed {
    color: #fca5a5;
    border-color: #fca5a5;
  }
</style>
