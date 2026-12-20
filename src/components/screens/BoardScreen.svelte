<script lang="ts">
  import { LIGHT_TEAM_COLOR, TEAM_IDS } from '../../config/gameConfig';
  import ActionButton from '../ui/ActionButton.svelte';
  import ChevronIcon from '../ui/ChevronIcon.svelte';
  import { freezeStatus } from '../../engine/freezeBonus';
  import { ALL_POWERS, available, POWER_LABELS, teamPowers } from '../../engine/lifelines';
  import { tiers } from '../../engine/rules';
  import { formatNumber } from '../../services/formatting';
  import type { Category, Power, Session, TeamId, Tier } from '../../types/game';

  let { game, busy, onResumeQuestion, onUsePower, onChooseTile, onUndo, onHome, onEndGame }: {
    game: Session; busy: boolean; onResumeQuestion: () => void; onUsePower: (power: Power, actor: TeamId) => void;
    onChooseTile: (questionId: string) => void; onUndo: () => void; onHome: () => void; onEndGame: () => void;
  } = $props();

  const turnTeam = $derived(game.teams[game.turn]);
  /** Mirrors the powers panel's native open state so its arrow can point the right way; starts open. */
  let powersOpen = $state(true);
  /** The turn team's drafted powers, minus Steal, which is chosen after a tile is selected. Kept in draft-card order. */
  const boardPowers = $derived(ALL_POWERS.filter(power => power !== 'steal' && teamPowers(turnTeam).includes(power)));

  /** The scoreboard line under each team; none when the match was created with the bonus off, or once the
   * frozen question has been played and the bonus is used up. Which question is frozen stays secret (user decision). */
  function freezeProgress(teamId: TeamId): string | undefined {
    if (!game.freezeThreshold) return;
    const status = freezeStatus(game, teamId);
    if (status.played) return;
    if (status.earned) return '❄️ تم التجميد';
    if (status.lost) return '❄️ لا أسئلة متبقية';
    return `❄️ ${formatNumber(status.count)} من ${formatNumber(game.freezeThreshold)}`;
  }

  function tileFor(category: Category, points: Tier, owner: TeamId) {
    return game.tiles.find(candidate => candidate.question.categoryId === category.id
      && candidate.question.points === points && candidate.owner === owner);
  }

  function isPowerDisabled(power: Power): boolean {
    const activeForTurnTeam = game.activePower === power && game.activePowerTeam === game.turn;
    return !available(game, power, game.turn) && !activeForTurnTeam;
  }

  function powerSuffix(power: Power): string {
    if (game.teams[game.turn].used.includes(power)) return '✓ مستخدمة';
    return game.activePower === power ? '— إلغاء' : '';
  }
</script>

{#if game.activeId}
  <div class="pending-question"><ActionButton label="متابعة السؤال" onclick={onResumeQuestion}/></div>
{/if}
<!-- The turn team's card is lit; there is no "whose turn" label (user decision: the other team's disabled
     tiles already show it). Under each name: its freeze progress. Powers are not listed here (user decision):
     the powers panel below shows the turn team's. -->
<div class="scoreboard">
  {#each TEAM_IDS as teamId}
    {@const team = game.teams[teamId]}
    {@const progress = freezeProgress(teamId)}
    <div style:--team-color={team.color} class="team" class:team-turn={game.turn === teamId}
      aria-current={game.turn === teamId ? 'true' : undefined}>
      <span class="team-name">{team.name}</span>
      <strong class="team-score"><bdi>{formatNumber(team.score)}</bdi></strong>
      {#if progress}<small class="freeze-progress">{progress}</small>{/if}
    </div>
  {/each}
</div>
<details class="card powers" bind:open={powersOpen}>
  <summary><ChevronIcon expanded={powersOpen}/>القوى الخاصة · <span style:color={turnTeam.color}>{turnTeam.name}</span></summary>
  <div class="power-grid">
    {#each boardPowers as power}
      <button class:power-active={game.activePower === power} class="power-button" disabled={isPowerDisabled(power)}
        aria-pressed={game.activePower === power && game.activePowerTeam === game.turn}
        onclick={() => onUsePower(power, game.turn)}>{POWER_LABELS[power]} {powerSuffix(power)}</button>
    {:else}
      <p class="muted">لا قوى متاحة على اللوحة لهذا الفريق.</p>
    {/each}
  </div>
  {#if game.activePower === 'gift'}<p class="power-notice">تم منح الفريق الآخر 200 نقطة مؤقتًا. اختر سؤالًا بقيمة 600 فقط.</p>{/if}
</details>
<div class="board">
  {#each game.categories as category}
    <section class="category card">
      <!-- Only a category with a picture gets the tall banner; the rest get a compact title bar. -->
      <div class="category-banner" class:category-banner-image={!!category.image}
        style:background-image={category.image ? `linear-gradient(#12131666,#121316e6),url('${category.image}')` : undefined}>
        <h2>{category.name}</h2>
      </div>
      <div class="tile-labels"><span>{game.teams.A.name}</span><span>{game.teams.B.name}</span></div>
      <div class="tiles">
        {#each tiers as points}
          {#each TEAM_IDS as owner}
            {@const tile = tileFor(category, points, owner)}
            {@const ownerColor = game.teams[owner].color}
            <button class:completed={tile?.completed} class:current={game.turn === owner} class="tile"
              class:light-team={ownerColor === LIGHT_TEAM_COLOR} style:--tile-color={ownerColor}
              disabled={busy || !!game.activeId || !tile || tile.completed || owner !== game.turn || (game.activePower === 'gift' && points !== 600)}
              onclick={() => tile && onChooseTile(tile.question.id)}>{tile?.completed ? '✓' : formatNumber(points)}</button>
          {/each}
        {/each}
      </div>
    </section>
  {/each}
</div>
{#if game.lastRecord && game.activePower}<p class="hint">ألغِ القوة المختارة أولًا لتتمكن من التراجع عن آخر نتيجة.</p>{/if}
<div class="actions">
  {#if game.lastRecord}<ActionButton label="تراجع عن آخر نتيجة" secondary onclick={onUndo} disabled={busy || !!game.activePower}/>{/if}
  <ActionButton label="الرئيسية" secondary onclick={onHome}/>
  <ActionButton label="إنهاء اللعبة" danger onclick={onEndGame}/>
</div>
