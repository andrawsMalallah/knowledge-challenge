<script module lang="ts">
  import type { Outcome, Team, TeamId } from '../../types/game';

  export interface OutcomeOption { id: Outcome; text: string; }

  /** Regular questions: either team may answer, or no one. */
  export function teamOutcomeOptions(teams: Record<TeamId, Team>): OutcomeOption[] {
    return [{ id: 'A', text: teams.A.name }, { id: 'B', text: teams.B.name }, { id: 'neither', text: 'لا أحد' }];
  }

  /** Shootout attempts: only the attempting team can be credited. */
  export function attemptOutcomeOptions(attemptingTeam: TeamId): OutcomeOption[] {
    return [{ id: attemptingTeam, text: 'إجابة صحيحة' }, { id: 'neither', text: 'إجابة خاطئة' }];
  }
</script>

<script lang="ts">
  let { options, selected, onSelect, disabled = false }: {
    options: OutcomeOption[]; selected: Outcome | undefined; onSelect: (outcome: Outcome) => void; disabled?: boolean;
  } = $props();
</script>

<div class="choices">
  {#each options as option}
    <button class:selected={selected===option.id} aria-pressed={selected===option.id} {disabled} onclick={()=>onSelect(option.id)}>{option.text}</button>
  {/each}
</div>
