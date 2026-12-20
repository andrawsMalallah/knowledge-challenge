<script lang="ts" module>
  /** One picked item: its id (used to remove it) and the name shown on its chip. */
  export type PickedItem = { id: string; label: string };
</script>

<script lang="ts">
  import { LIGHT_TEAM_COLOR, TEAM_IDS } from '../../config/gameConfig';
  import { formatNumber } from '../../services/formatting';
  import type { TeamId } from '../../types/game';

  /** Each team's picks so far, in its own tray: filled chips in the team colour (tap to remove) and empty dashed slots.
   * Shared by the categories and powers pages so both drafts look the same (user decision). */
  let { teams, turn, picks, slotsPerTeam, disabled = false, onRemove }: {
    teams: Record<TeamId, { name: string; color: string }>; turn: TeamId | undefined;
    picks: Record<TeamId, PickedItem[]>; slotsPerTeam: number; disabled?: boolean;
    onRemove: (team: TeamId, id: string) => void;
  } = $props();
</script>

<div class="pick-trays">
  {#each TEAM_IDS as team}
    {@const teamInfo = teams[team]}
    <div class="pick-tray" class:pick-tray-active={turn === team} style:--team-color={teamInfo.color}>
      <div class="pick-tray-header">
        <strong>{teamInfo.name}</strong>
        <span class="pick-tray-count">{formatNumber(picks[team].length)} من {formatNumber(slotsPerTeam)}</span>
      </div>
      <div class="pick-tray-slots">
        {#each picks[team] as item (item.id)}
          <button type="button" class="pick-chip" class:light-team={teamInfo.color === LIGHT_TEAM_COLOR} {disabled}
            aria-label={`إزالة ${item.label} من ${teamInfo.name}`} onclick={() => onRemove(team, item.id)}>
            <bdi dir="auto">{item.label}</bdi><span aria-hidden="true">✕</span>
          </button>
        {/each}
        {#each Array(Math.max(0, slotsPerTeam - picks[team].length)) as _emptySlot}
          <span class="pick-slot-empty" aria-hidden="true"></span>
        {/each}
      </div>
    </div>
  {/each}
</div>
