<script lang="ts">
  import ActionButton from '../ActionButton.svelte';
  import AnswerReveal from '../AnswerReveal.svelte';
  import OutcomeChoices, { attemptOutcomeOptions, teamOutcomeOptions } from '../OutcomeChoices.svelte';
  import QuestionTeams from '../QuestionTeams.svelte';
  import { opposite } from '../../engine/rules';
  import type { Outcome, Session, TieBreakerState } from '../../types/game';

  let { game, tie, busy, onSelectOutcome, onConfirm, onCancel }: {
    game: Session; tie: TieBreakerState; busy: boolean; onSelectOutcome: (outcome: Outcome) => void; onConfirm: () => void; onCancel: () => void;
  } = $props();
  const correctedQuestion = $derived(tie.questions[tie.confirmed.length-1]);
  // Attempts alternate from the first team, so an odd count means the first team made the last attempt.
  const attemptingTeam = $derived(tie.confirmed.length % 2 === 1 ? tie.first : opposite(tie.first));
</script>

<section class="card question">
  <span class="eyebrow">تصحيح آخر نتيجة فاصلة</span>
  <h1>{correctedQuestion?.question}</h1>
  <AnswerReveal answer={correctedQuestion?.answer ?? ''}/>
  <QuestionTeams teams={game.teams} owner={attemptingTeam} ownerLabel="صاحب المحاولة"/>
  <OutcomeChoices options={tie.format==='shootout'?attemptOutcomeOptions(attemptingTeam):teamOutcomeOptions(game.teams)} selected={tie.correction?.selected} onSelect={onSelectOutcome}/>
  <div class="actions">
    <ActionButton label="تأكيد التصحيح" disabled={!tie.correction?.selected||busy} onclick={onConfirm}/>
    <ActionButton label="إلغاء التصحيح" secondary onclick={onCancel}/>
  </div>
</section>
