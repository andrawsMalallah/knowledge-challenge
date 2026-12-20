<script lang="ts">
  import { TEAM_IDS } from '../../config/gameConfig';
  import ActionButton from '../ui/ActionButton.svelte';
  import QuestionCard from '../game/QuestionCard.svelte';
  import ShootoutScoreboard from '../game/ShootoutScoreboard.svelte';
  import { canCorrectTieFromResult } from '../../engine/sessionQueries';
  import { formatNumber } from '../../services/formatting';
  import type { Session } from '../../types/game';

  let { game, onNewGame, onResumeEarlyDraw, onTieUndo, onUndo, onHome }: {
    game: Session; onNewGame: () => void; onResumeEarlyDraw: () => void; onTieUndo: () => void; onUndo: () => void; onHome: () => void;
  } = $props();

  // A draw has no winner; the fallback only keeps the template type-safe.
  const winner = $derived(game.teams[game.result === 'neither' ? 'A' : game.result ?? 'A']);
</script>

<QuestionCard eyebrow="النتيجة النهائية" extraClass="final-result">
  <h1>{#if game.result === 'neither'}تعادل{:else}الفائز: <span style:color={winner.color}>{winner.name}</span>{/if}</h1>
  <div class="scoreboard result-scoreboard" aria-label="النتيجة النهائية للفريقين">
    {#each TEAM_IDS as teamId}
      {@const team = game.teams[teamId]}
      <div class="result-team-card" class:winner={game.result === team.id} style:--team-color={team.color}>
        <!-- Only the winner gets a badge (user decision). The other card keeps an invisible one so both cards'
             names and scores stay on the same line. -->
        {#if game.result === team.id}<span class="result-team-status">الفائز</span>
        {:else}<span class="result-team-status result-team-status-hidden" aria-hidden="true">الفائز</span>{/if}
        <span class="result-team-name">{team.name}</span>
        <strong class="result-team-score"><bdi>{formatNumber(team.score)}</bdi></strong>
        <span class="result-points-label">نقطة</span>
      </div>
    {/each}
  </div>
  <ShootoutScoreboard {game}/>
  <div class="actions result-actions">
    <!-- A draw called mid-tiebreaker can still be played out, so resuming it is the main action there. -->
    {#if game.tie?.earlyDraw}
      <ActionButton label="متابعة الجولة الفاصلة" onclick={onResumeEarlyDraw}/>
      <ActionButton label="لعبة جديدة" secondary onclick={onNewGame}/>
    {:else}
      <ActionButton label="لعبة جديدة" onclick={onNewGame}/>
    {/if}
    {#if canCorrectTieFromResult(game.tie)}<ActionButton label="تراجع عن آخر نتيجة فاصلة" secondary onclick={onTieUndo}/>{/if}
    {#if game.lastRecord}<ActionButton label="تراجع عن آخر نتيجة" secondary onclick={onUndo}/>{/if}
    <ActionButton label="الرئيسية" secondary onclick={onHome}/>
  </div>
</QuestionCard>
