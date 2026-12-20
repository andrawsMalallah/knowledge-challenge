<script module lang="ts">
  import { LIGHT_TEAM_COLOR } from '../../config/gameConfig';
  import type { Outcome, Team, TeamId } from '../../types/game';

  /** `teamColor` is set only on buttons named after a team, so the host can match them to the board at a glance. */
  export interface OutcomeOption { id: Outcome; text: string; teamColor?: string; }

  /** Regular questions: either team may answer, or no one. `allowed` narrows it, e.g. to the locked team under Lock out. */
  export function teamOutcomeOptions(teams: Record<TeamId, Team>, allowed?: readonly Outcome[]): OutcomeOption[] {
    const options: OutcomeOption[] = [
      { id: 'A', text: teams.A.name, teamColor: teams.A.color },
      { id: 'B', text: teams.B.name, teamColor: teams.B.color },
      { id: 'neither', text: 'لا أحد' }
    ];
    return allowed ? options.filter(option => allowed.includes(option.id)) : options;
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

<div class="choices outcome-choices">
  {#each options as option}
    {@const isSelected = selected === option.id}
    <button class:selected={isSelected} class:team-choice={!!option.teamColor} class:light-team={option.teamColor === LIGHT_TEAM_COLOR}
      style:--team-color={option.teamColor} aria-pressed={isSelected} {disabled} onclick={()=>onSelect(option.id)}>
      <!-- The check repeats aria-pressed visually: a ring alone is easy to miss on a full-color button. -->
      {#if isSelected && option.teamColor}<span class="choice-check" aria-hidden="true">✓</span>{/if}{option.text}
    </button>
  {/each}
</div>
