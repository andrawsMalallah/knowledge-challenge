<script lang="ts">
  import ActionButton from '../ui/ActionButton.svelte';
  import QuestionCard from '../game/QuestionCard.svelte';
  import { formatNumber } from '../../services/formatting';
  import type { Session, TieBreakerState } from '../../types/game';

  let { game, tie, onBegin, onEndAsDraw, onUndo, onHome }: {
    game: Session; tie: TieBreakerState; onBegin: () => void; onEndAsDraw: () => void; onUndo: () => void; onHome: () => void;
  } = $props();

  /** Arabic counts the noun differently for one, two and three or more. */
  const attemptsLabel = $derived(game.tieLimit === 1 ? 'محاولة واحدة' : game.tieLimit === 2 ? 'محاولتان'
    : `${formatNumber(game.tieLimit)} محاولات`);
</script>

<QuestionCard eyebrow="الجولة الفاصلة">
  <h1>تعادل الفريقان</h1>
  <!-- Saves from before the shootout format keep their original first-correct-answer rule. -->
  <p>{#if tie.format==='shootout'}{attemptsLabel} لكل فريق{:else}أول إجابة صحيحة تحسم الجولة المحفوظة القديمة{/if}، والنقاط لا تتغير.</p>
  <div class="actions">
    <ActionButton label="بدء الجولة الفاصلة" onclick={onBegin}/>
    {#if game.lastRecord}<ActionButton label="تراجع عن آخر نتيجة" secondary onclick={onUndo}/>{/if}
    <ActionButton label="إنهاء بالتعادل" secondary onclick={onEndAsDraw}/>
    <ActionButton label="الرئيسية" secondary onclick={onHome}/>
  </div>
</QuestionCard>
