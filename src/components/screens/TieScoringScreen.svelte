<script lang="ts">
  import ActionButton from '../ui/ActionButton.svelte';
  import AnswerReveal from '../game/AnswerReveal.svelte';
  import OutcomeChoices, { attemptOutcomeOptions, teamOutcomeOptions } from '../game/OutcomeChoices.svelte';
  import QuestionCard from '../game/QuestionCard.svelte';
  import { tieQuestion, tieStarter } from '../../engine/tiebreaker';
  import type { Outcome, Session, TieBreakerState } from '../../types/game';

  let { game, tie, busy, selectedOutcome, onSelectOutcome, onConfirm, onEndAsDraw }: {
    game: Session; tie: TieBreakerState; busy: boolean; selectedOutcome: Outcome | undefined;
    onSelectOutcome: (outcome: Outcome) => void; onConfirm: () => void; onEndAsDraw: () => void;
  } = $props();

  const currentQuestion = $derived(tieQuestion(tie));
  const isShootout = $derived(tie.format === 'shootout');
</script>

<QuestionCard eyebrow="حسم السؤال الفاصل">
  <!-- Only the answer here, as on the regular answer screen (user decision). -->
  <AnswerReveal answer={currentQuestion?.answer ?? ''}/>
  <p class="muted">{isShootout ? 'يجيب صاحب المحاولة فقط. ' : ''}لا تتغير النقاط الأصلية.</p>
  <OutcomeChoices options={isShootout ? attemptOutcomeOptions(tieStarter(tie)) : teamOutcomeOptions(game.teams)}
    selected={selectedOutcome} onSelect={onSelectOutcome}/>
  <div class="actions">
    <ActionButton label="تأكيد النتيجة" disabled={!selectedOutcome || busy} onclick={onConfirm}/>
    <ActionButton label="إنهاء بالتعادل" secondary onclick={onEndAsDraw}/>
  </div>
</QuestionCard>
