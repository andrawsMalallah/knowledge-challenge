<script lang="ts">
  import ActionButton from '../ui/ActionButton.svelte';
  import LegacyQuestionImage from '../game/LegacyQuestionImage.svelte';
  import QuestionCard from '../game/QuestionCard.svelte';
  import QuestionTeams from '../game/QuestionTeams.svelte';
  import TimerRing from '../game/TimerRing.svelte';
  import TimerToggleButton from '../game/TimerToggleButton.svelte';
  import { tieQuestion, tieStarter } from '../../engine/tiebreaker';
  import { formatNumber } from '../../services/formatting';
  import type { Session, TieBreakerState } from '../../types/game';

  let { game, tie, busy, onToggleTimer, onMediaOpenChange, onReveal, onBackToPreparation }: {
    game: Session; tie: TieBreakerState; busy: boolean; onToggleTimer: () => void; onMediaOpenChange: (open: boolean) => void;
    onReveal: () => void; onBackToPreparation: () => void;
  } = $props();

  const currentQuestion = $derived(tieQuestion(tie));
</script>

<QuestionCard eyebrow={`السؤال الفاصل ${formatNumber(tie.confirmed.length + 1)} من ${formatNumber(tie.questions.length)}`}>
  {#snippet beforeEyebrow()}
    <QuestionTeams teams={game.teams} owner={tieStarter(tie)} ownerLabel="صاحب المحاولة"
      timer={game.timerEnabled ? game.timer : undefined} showAnswerTurn/>
  {/snippet}
  <h1>{currentQuestion?.question}</h1>
  <LegacyQuestionImage question={currentQuestion} onOpenChange={onMediaOpenChange}/>
  {#if game.timerEnabled && game.timer}
    <TimerRing timer={game.timer}/>
  {/if}
  <div class="actions question-actions">
    <ActionButton label="إظهار الإجابة" disabled={busy} onclick={onReveal}/>
    {#if game.timerEnabled && game.timer}<TimerToggleButton timer={game.timer} onToggle={onToggleTimer} disabled={busy}/>{/if}
    <!-- Only the question's own controls (user decision): undo and "end as draw" live on the preparation screen. -->
    <ActionButton label="العودة للاستعداد" secondary onclick={onBackToPreparation}/>
  </div>
</QuestionCard>
