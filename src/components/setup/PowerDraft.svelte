<script lang="ts">
  import { POWERS_PER_TEAM, TEAM_IDS } from '../../config/gameConfig';
  import { ALL_POWERS, POWER_DESCRIPTIONS, POWER_LABELS } from '../../engine/lifelines';
  import type { PowerPicks } from '../../engine/setupDraft';
  import { formatNumber } from '../../services/formatting';
  import type { Power, TeamId } from '../../types/game';
  import PickTrays from './PickTrays.svelte';

  /** A clicked card always goes to the team whose turn it is; a team's own chips remove its picks. */
  let { picks, teams, turn, disabled = false, onPick, onRemove }: {
    picks: PowerPicks; teams: Record<TeamId, { name: string; color: string }>; turn: TeamId | undefined;
    disabled?: boolean; onPick: (power: Power) => void; onRemove: (team: TeamId, power: Power) => void;
  } = $props();

  const owners = (power: Power): TeamId[] => TEAM_IDS.filter(team => picks[team].includes(power));
  const cardDisabled = (power: Power): boolean => disabled || !turn || picks[turn].includes(power);
  const trayPicks = $derived({
    A: picks.A.map(power => ({ id: power, label: POWER_LABELS[power] })),
    B: picks.B.map(power => ({ id: power, label: POWER_LABELS[power] }))
  });
</script>

<section class="power-draft" aria-labelledby="power-draft-title">
  <div class="power-draft-heading">
    <h2 id="power-draft-title">القوى الخاصة</h2>
    <p class="muted">كل فريق يختار {formatNumber(POWERS_PER_TEAM)} قوى من {formatNumber(ALL_POWERS.length)}: يختار فريق قواه كلها أولًا، ثم الفريق الآخر. يمكن للفريقين اختيار القوة نفسها.</p>
  </div>

  <PickTrays {teams} {turn} picks={trayPicks} slotsPerTeam={POWERS_PER_TEAM} {disabled}
    onRemove={(team, id) => onRemove(team, id as Power)}/>

  <div class="power-cards" style:--turn-color={turn ? teams[turn].color : undefined}>
    {#each ALL_POWERS as power}
      {@const takenBy = owners(power)}
      <button type="button" class="power-card" disabled={cardDisabled(power)} aria-pressed={!!turn && picks[turn].includes(power)} onclick={() => onPick(power)}>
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
