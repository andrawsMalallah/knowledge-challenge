<script lang="ts">
  import ActionButton from '../ui/ActionButton.svelte';
  import QuestionCard from '../game/QuestionCard.svelte';
  import { formatNumber } from '../../services/formatting';
  import type { Session, TieBreakerState } from '../../types/game';

  let { game, tie, onBegin, onEndAsDraw, onUndo, onHome }: {
    game: Session; tie: TieBreakerState; onBegin: () => void; onEndAsDraw: () => void; onUndo: () => void; onHome: () => void;
  } = $props();
</script>

<QuestionCard eyebrow="الجولة الفاصلة">
  <h1>تعادل الفريقان</h1>
  <!-- Saves from before the shootout format keep their original first-correct-answer rule. -->
  <p>{#if tie.format==='shootout'}لكل فريق {formatNumber(game.tieLimit)} محاولات بالتناوب. يجيب صاحب المحاولة فقط خلال 60 ثانية عند تفعيل المؤقت. تحسم الجولة عندما يستحيل اللحاق بالمتصدر، والتساوي بعد جميع المحاولات يعني التعادل. يتم اختيار الفريق الأول عشوائيًا عند البدء.{:else}أول إجابة صحيحة تحسم الجولة المحفوظة القديمة.{/if} لا تتغير النقاط الأصلية.</p>
  <div class="actions">
    <ActionButton label="بدء الجولة الفاصلة" onclick={onBegin}/>
    {#if game.lastRecord}<ActionButton label="تراجع عن آخر نتيجة" secondary onclick={onUndo}/>{/if}
    <ActionButton label="إنهاء بالتعادل" secondary onclick={onEndAsDraw}/>
    <ActionButton label="الرئيسية" secondary onclick={onHome}/>
  </div>
</QuestionCard>
