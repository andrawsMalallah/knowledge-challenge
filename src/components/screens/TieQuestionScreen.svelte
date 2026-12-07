<script lang="ts">
  import ActionButton from '../ActionButton.svelte';
  import QuestionMedia from '../QuestionMedia.svelte';
  import QuestionTeams from '../QuestionTeams.svelte';
  import TimerRing from '../TimerRing.svelte';
  import { tieQuestion, tieStarter } from '../../engine/tiebreaker';
  import { formatNumber } from '../../services/formatting';
  import type { Session, TieBreakerState } from '../../types/game';

  let { game, tie, busy, onToggleTimer, onMediaOpenChange, onReveal, onBackToPreparation, onEndAsDraw, onUndo }: {
    game: Session; tie: TieBreakerState; busy: boolean; onToggleTimer: () => void; onMediaOpenChange: (open: boolean) => void;
    onReveal: () => void; onBackToPreparation: () => void; onEndAsDraw: () => void; onUndo: () => void;
  } = $props();
  const currentQuestion = $derived(tieQuestion(tie));
</script>

<section class="card question">
  <span class="eyebrow">السؤال الفاصل {formatNumber(tie.confirmed.length+1)} من {formatNumber(tie.questions.length)}</span>
  <h1>{currentQuestion?.question}</h1>
  {#if currentQuestion?.image}<QuestionMedia path={currentQuestion.image} alt={currentQuestion.imageAlt} onOpenChange={onMediaOpenChange}/>{/if}
  <QuestionTeams teams={game.teams} owner={tieStarter(tie)} ownerLabel="صاحب المحاولة" timer={game.timerEnabled?game.timer:undefined} showAnswerTurn/>
  {#if game.timerEnabled && game.timer}<TimerRing timer={game.timer} onToggle={onToggleTimer} disabled={busy} primaryLabel={game.activePower==='steal'?'وقت الفريق الخاطف':'وقت الإجابة الأساسي'}/>{/if}
  <div class="actions">
    <ActionButton label="إظهار الإجابة" disabled={busy} onclick={onReveal}/>
    <ActionButton label="العودة للاستعداد" secondary onclick={onBackToPreparation}/>
    <ActionButton label="إنهاء بالتعادل" secondary onclick={onEndAsDraw}/>
    {#if game.lastRecord}<ActionButton label="تصحيح آخر سؤال عادي" secondary onclick={onUndo}/>{/if}
  </div>
</section>
