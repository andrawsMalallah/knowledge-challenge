<script lang="ts">
  import ActionButton from '../ActionButton.svelte';
  import ShootoutScoreboard from '../ShootoutScoreboard.svelte';
  import { formatNumber } from '../../services/formatting';
  import type { Session, TeamId } from '../../types/game';

  let { game, onNewGame, onResumeEarlyDraw, onTieUndo, onUndo, onHome }: {
    game: Session; onNewGame: () => void; onResumeEarlyDraw: () => void; onTieUndo: () => void; onUndo: () => void; onHome: () => void;
  } = $props();
  // A draw has no winner; the fallback only keeps the template type-safe.
  const winner = $derived(game.teams[game.result==='neither' ? 'A' : game.result ?? 'A']);
  const canCorrectTiebreaker = $derived(!!game.tie && !!game.tie.confirmed.length && game.tie.correctionEligible !== false && !game.tie.earlyDraw);
</script>

<section class="card question final-result">
  <span class="eyebrow">النتيجة النهائية</span>
  <h1>{#if game.result==='neither'}تعادل{:else}الفائز: <span style:color={winner.color}>{winner.name}</span>{/if}</h1>
  <div class="scoreboard result-scoreboard" aria-label="النتيجة النهائية للفريقين">
    {#each ['A','B'] as teamId}
      {@const team=game.teams[teamId as TeamId]}
      <div class="result-team-card" class:winner={game.result===team.id} style:--team-color={team.color}>
        <span class="result-team-status">{game.result===team.id?'الفائز':game.result==='neither'?'تعادل':'النتيجة'}</span>
        <span class="result-team-name">{team.name}</span>
        <strong class="result-team-score"><bdi>{formatNumber(team.score)}</bdi></strong>
        <span class="result-points-label">نقطة</span>
      </div>
    {/each}
  </div>
  <ShootoutScoreboard {game}/>
  <div class="actions result-actions">
    <ActionButton label="لعبة جديدة" onclick={onNewGame}/>
    {#if game.tie?.earlyDraw}<ActionButton label="متابعة الجولة الفاصلة" onclick={onResumeEarlyDraw}/>{/if}
    {#if canCorrectTiebreaker}<ActionButton label="تصحيح آخر سؤال فاصل" secondary onclick={onTieUndo}/>{/if}
    {#if game.lastRecord}<ActionButton label="تصحيح آخر سؤال عادي" secondary onclick={onUndo}/>{/if}
    <ActionButton label="الرئيسية" secondary onclick={onHome}/>
  </div>
</section>
