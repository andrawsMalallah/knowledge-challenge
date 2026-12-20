<script lang="ts">
  import { LIGHT_TEAM_COLOR, POWERS_PER_TEAM, TEAM_IDS } from '../../config/gameConfig';
  import { ALL_POWERS, POWER_DESCRIPTIONS, POWER_LABELS } from '../../engine/lifelines';
  import type { PowerPicks } from '../../engine/setupDraft';
  import { formatNumber } from '../../services/formatting';
  import type { Power, TeamId } from '../../types/game';

  /** A clicked card always goes to the team whose turn it is; a team's own chips remove its picks. */
  let { picks, teams, turn, locked, disabled = false, onPick, onRemove }: {
    picks: PowerPicks; teams: Record<TeamId, { name: string; color: string }>; turn: TeamId | undefined;
    locked: boolean; disabled?: boolean; onPick: (power: Power) => void; onRemove: (team: TeamId, power: Power) => void;
  } = $props();

  const owners = (power: Power): TeamId[] => TEAM_IDS.filter(team => picks[team].includes(power));
  const cardDisabled = (power: Power): boolean => disabled || locked || !turn || picks[turn].includes(power);
</script>

<section class="power-draft" aria-labelledby="power-draft-title">
  <div class="power-draft-heading">
    <h2 id="power-draft-title">القوى الخاصة</h2>
    <p class="muted">كل فريق يختار {formatNumber(POWERS_PER_TEAM)} قوى من {formatNumber(ALL_POWERS.length)}: يختار فريق قواه كلها أولًا، ثم الفريق الآخر. يمكن للفريقين اختيار القوة نفسها.</p>
  </div>
  {#if locked}<p class="power-draft-locked" role="status">أكملوا اختيار التصنيفات أولًا، ثم يبدأ اختيار القوى.</p>{/if}

  <div class="power-trays">
    {#each TEAM_IDS as team}
      {@const teamInfo = teams[team]}
      <div class="power-tray" class:power-tray-active={turn === team && !locked} style:--team-color={teamInfo.color}>
        <div class="power-tray-header">
          <strong>{teamInfo.name}</strong>
          <span class="power-tray-count">{formatNumber(picks[team].length)} من {formatNumber(POWERS_PER_TEAM)}</span>
        </div>
        <div class="power-tray-slots">
          {#each picks[team] as power}
            <button type="button" class="power-chip" class:light-team={teamInfo.color === LIGHT_TEAM_COLOR} {disabled}
              aria-label={`إزالة ${POWER_LABELS[power]} من ${teamInfo.name}`} onclick={() => onRemove(team, power)}>
              {POWER_LABELS[power]}<span aria-hidden="true">✕</span>
            </button>
          {/each}
          {#each Array(Math.max(0, POWERS_PER_TEAM - picks[team].length)) as _emptySlot}
            <span class="power-slot-empty" aria-hidden="true"></span>
          {/each}
        </div>
      </div>
    {/each}
  </div>

  <div class="power-cards" style:--turn-color={turn ? teams[turn].color : undefined}>
    {#each ALL_POWERS as power}
      {@const takenBy = owners(power)}
      <button type="button" class="power-card" disabled={cardDisabled(power)} onclick={() => onPick(power)}>
        <strong class="power-card-title">{POWER_LABELS[power]}</strong>
        <span class="power-card-rule">{POWER_DESCRIPTIONS[power]}</span>
        <span class="power-card-owners">
          {#each takenBy as team}
            <span class="power-owner-dot" style:--team-color={teams[team].color} aria-hidden="true"></span>
          {/each}
          {#if takenBy.length}<span class="visually-hidden">اختارها: {takenBy.map(team => teams[team].name).join('، ')}</span>{/if}
        </span>
      </button>
    {/each}
  </div>
</section>
