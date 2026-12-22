<script lang="ts">
  import { LIGHT_TEAM_COLOR, TEAM_IDS } from '../../config/gameConfig';
  import ActionButton from '../ui/ActionButton.svelte';
  import { freezeMeter } from '../../engine/freezeBonus';
  import { ALL_POWERS, available, POWER_LABELS, teamPowers } from '../../engine/lifelines';
  import { tiers } from '../../engine/rules';
  import { formatNumber } from '../../services/formatting';
  import type { Category, Power, Session, TeamId, Tier } from '../../types/game';

  let { game, busy, onResumeQuestion, onUsePower, onChooseTile, onUndo, onHome, onEndGame }: {
    game: Session; busy: boolean; onResumeQuestion: () => void; onUsePower: (power: Power, actor: TeamId) => void;
    onChooseTile: (questionId: string) => void; onUndo: () => void; onHome: () => void; onEndGame: () => void;
  } = $props();

  const turnTeam = $derived(game.teams[game.turn]);
  /** The turn team's drafted powers, minus Steal, which is chosen after a tile is selected. Kept in draft-card order. */
  const boardPowers = $derived(ALL_POWERS.filter(power => power !== 'steal' && teamPowers(turnTeam).includes(power)));

  /** The slots are only colour and shape, so screen readers get the countdown in words. */
  function freezeDescription({ filled, total }: { filled: number; total: number }): string {
    return filled >= total ? 'مُجمَّد' : `${questionsLeftLabel(total - filled)} حتى التجميد`;
  }

  /** Arabic counts the noun differently for one, two and three or more (up to the highest threshold, 6). */
  function questionsLeftLabel(questionsLeft: number): string {
    if (questionsLeft === 1) return 'سؤال واحد';
    if (questionsLeft === 2) return 'سؤالان';
    return `${formatNumber(questionsLeft)} أسئلة`;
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

<!-- Pinned to the top while the board scrolls (user decision). -->
<div class="board-pinned">
  <!-- The turn team's card is lit; there is no "whose turn" label (user decision: the other team's disabled
       tiles already show it). Under each name: how close the other team is to freezing one of its questions. Powers are not listed here (user decision):
       the powers panel below shows the turn team's. -->
  <div class="scoreboard">
    {#each TEAM_IDS as teamId}
      {@const team = game.teams[teamId]}
      {@const meter = freezeMeter(game, teamId)}
      <div style:--team-color={team.color} class="team" class:team-turn={game.turn === teamId}
        aria-current={game.turn === teamId ? 'true' : undefined}>
        <span class="team-name">{team.name}</span>
        <strong class="team-score"><bdi>{formatNumber(team.score)}</bdi></strong>
        {#if meter}
          <div class="freeze-progress" role="img" aria-label={freezeDescription(meter)}>
            <span aria-hidden="true">❄️</span>
            {#each { length: meter.total } as _, slot}<span class="freeze-slot" class:filled={slot < meter.filled}></span>{/each}
          </div>
        {/if}
      </div>
    {/each}
  </div>
</div>
<!-- One panel holding the powers, the categories and the board's buttons, built like the settings page (user decision). -->
<div class="card board-panel">
<section class="powers board-section" aria-labelledby="board-powers-title">
  <h2 id="board-powers-title">القوى الخاصة · <span style:color={turnTeam.color}>{turnTeam.name}</span></h2>
  <div class="power-grid">
    {#each boardPowers as power}
      <button class:power-active={game.activePower === power} class="power-button" disabled={isPowerDisabled(power)}
        aria-pressed={game.activePower === power && game.activePowerTeam === game.turn}
        onclick={() => onUsePower(power, game.turn)}>{POWER_LABELS[power]} {powerSuffix(power)}</button>
    {:else}
      <p class="muted">لا قوى متاحة على اللوحة لهذا الفريق.</p>
    {/each}
  </div></section>
<div class="board">
  {#each game.categories as category}
    <section class="category board-section">
      <!-- Only a category with a picture gets the tall banner; the rest get a compact title bar. -->
      <div class="category-banner" class:category-banner-image={!!category.image}
        style:background-image={category.image ? `linear-gradient(color-mix(in srgb,var(--color-page) 40%,transparent),color-mix(in srgb,var(--color-page) 90%,transparent)),url('${category.image}')` : undefined}>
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
</div>
<!-- Last in the page on purpose: it floats at the bottom of the window while the board scrolls (user decision), and
     at the very end it settles below the board's buttons instead of covering them. -->
{#if game.activeId}
  <div class="pending-question"><ActionButton label="متابعة السؤال" onclick={onResumeQuestion}/></div>
{/if}
