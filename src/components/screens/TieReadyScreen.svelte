<script lang="ts">
  import ActionButton from '../ui/ActionButton.svelte';
  import QuestionCard from '../game/QuestionCard.svelte';
  import ShootoutScoreboard from '../game/ShootoutScoreboard.svelte';
  import { canCorrectTieFromReady } from '../../engine/sessionQueries';
  import { tieStarter } from '../../engine/tiebreaker';
  import { formatNumber } from '../../services/formatting';
  import type { Session, TieBreakerState } from '../../types/game';

  let { game, tie, onOpenNext, onTieUndo, onEndAsDraw, onHome, onUndo }: {
    game: Session; tie: TieBreakerState; onOpenNext: () => void; onTieUndo: () => void; onEndAsDraw: () => void;
    onHome: () => void; onUndo: () => void;
  } = $props();

  const attemptingTeam = $derived(game.teams[tieStarter(tie)]);
</script>

<QuestionCard eyebrow="الجولة الفاصلة">
  <h1>السؤال {formatNumber(tie.confirmed.length + 1)} من {formatNumber(tie.questions.length)}</h1>
  <ShootoutScoreboard {game}/>
  <p class="tie-next-team">المحاولة التالية: <strong style:color={attemptingTeam.color}>{attemptingTeam.name}</strong></p>
  <div class="actions">
    <ActionButton label={tie.pending ? 'متابعة السؤال' : 'السؤال التالي'} onclick={onOpenNext}/>
    {#if canCorrectTieFromReady(tie)}<ActionButton label="تراجع عن آخر نتيجة فاصلة" secondary onclick={onTieUndo}/>{/if}
    {#if game.lastRecord}<ActionButton label="تراجع عن آخر نتيجة" secondary onclick={onUndo}/>{/if}
    <ActionButton label="إنهاء بالتعادل" secondary onclick={onEndAsDraw}/>
    <ActionButton label="الرئيسية" secondary onclick={onHome}/>
  </div>
</QuestionCard>
