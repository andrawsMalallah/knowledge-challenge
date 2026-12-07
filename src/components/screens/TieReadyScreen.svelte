<script lang="ts">
  import ActionButton from '../ActionButton.svelte';
  import ShootoutScoreboard from '../ShootoutScoreboard.svelte';
  import { tieStarter } from '../../engine/tiebreaker';
  import { formatNumber } from '../../services/formatting';
  import type { Session, TieBreakerState } from '../../types/game';

  let { game, tie, onOpenNext, onTieUndo, onEndAsDraw, onHome, onUndo }: {
    game: Session; tie: TieBreakerState; onOpenNext: () => void; onTieUndo: () => void; onEndAsDraw: () => void;
    onHome: () => void; onUndo: () => void;
  } = $props();
  const attemptingTeam = $derived(game.teams[tieStarter(tie)]);
  // Opening the next question expires the right to correct the previous one.
  const canCorrectTiebreaker = $derived(!tie.pending && tie.correctionEligible !== false && tie.confirmed.length>0);
</script>

<section class="card question">
  <span class="eyebrow">الجولة الفاصلة</span>
  <h1>السؤال {formatNumber(tie.confirmed.length+1)} من {formatNumber(tie.questions.length)}</h1>
  <ShootoutScoreboard {game}/>
  <p>الفريق الذي يبدأ: <strong style:color={attemptingTeam.color}>{attemptingTeam.name}</strong></p>
  <div class="actions">
    <ActionButton label={tie.pending?'متابعة السؤال':'السؤال التالي'} onclick={onOpenNext}/>
    {#if canCorrectTiebreaker}<ActionButton label="تصحيح آخر سؤال فاصل" secondary onclick={onTieUndo}/>{/if}
    <ActionButton label="إنهاء بالتعادل" secondary onclick={onEndAsDraw}/>
    <ActionButton label="الرئيسية" secondary onclick={onHome}/>
    {#if game.lastRecord}<ActionButton label="تصحيح آخر سؤال عادي" secondary onclick={onUndo}/>{/if}
  </div>
</section>
