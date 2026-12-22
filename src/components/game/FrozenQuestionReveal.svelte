<script lang="ts">
  import type { Team, TeamId, Tile } from '../../types/game';

  /**
   * Which question is frozen stays secret until its answer is revealed (user decision);
   * then this banner makes the freeze impossible to miss. Renders nothing for other questions.
   */
  let { tile, teams }: { tile: Tile; teams: Record<TeamId, Team> } = $props();
</script>

{#if tile.frozen}
  <div class="frozen-reveal" role="alert">
    <span class="frozen-reveal-icon" aria-hidden="true">❄️</span>
    <strong class="frozen-reveal-title">سؤال مجمّد!</strong>
    <p class="frozen-reveal-text">لا نقاط لـ«{teams[tile.owner].name}» من هذا السؤال.</p>
  </div>
{/if}
