<script lang="ts">
  import ActionButton from '../ActionButton.svelte';
  import AnswerReveal from '../AnswerReveal.svelte';
  import OutcomeChoices, { attemptOutcomeOptions, teamOutcomeOptions } from '../OutcomeChoices.svelte';
  import QuestionMedia from '../QuestionMedia.svelte';
  import { tieQuestion, tieStarter } from '../../engine/tiebreaker';
  import type { Outcome, Session, TieBreakerState } from '../../types/game';

  let { game, tie, busy, selectedOutcome, onSelectOutcome, onMediaOpenChange, onConfirm, onEndAsDraw }: {
    game: Session; tie: TieBreakerState; busy: boolean; selectedOutcome: Outcome | undefined;
    onSelectOutcome: (outcome: Outcome) => void; onMediaOpenChange: (open: boolean) => void; onConfirm: () => void; onEndAsDraw: () => void;
  } = $props();
  const currentQuestion = $derived(tieQuestion(tie));
  const isShootout = $derived(tie.format==='shootout');
</script>

<section class="card question">
  <span class="eyebrow">حسم السؤال الفاصل</span>
  <h1>{currentQuestion?.question}</h1>
  {#if currentQuestion?.image}<QuestionMedia path={currentQuestion.image} alt={currentQuestion.imageAlt} onOpenChange={onMediaOpenChange}/>{/if}
  <AnswerReveal answer={currentQuestion?.answer ?? ''}/>
  <p class="muted">{isShootout?'يجيب صاحب المحاولة فقط. ':''}لا تتغير النقاط الأصلية.</p>
  <OutcomeChoices options={isShootout?attemptOutcomeOptions(tieStarter(tie)):teamOutcomeOptions(game.teams)} selected={selectedOutcome} onSelect={onSelectOutcome}/>
  <div class="actions">
    <ActionButton label="تأكيد النتيجة" disabled={!selectedOutcome||busy} onclick={onConfirm}/>
    <ActionButton label="إنهاء بالتعادل" secondary onclick={onEndAsDraw}/>
  </div>
</section>
