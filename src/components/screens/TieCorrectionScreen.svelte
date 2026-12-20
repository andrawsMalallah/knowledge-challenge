<script lang="ts">
  import ActionButton from '../ui/ActionButton.svelte';
  import AnswerReveal from '../game/AnswerReveal.svelte';
  import OutcomeChoices, { attemptOutcomeOptions, teamOutcomeOptions } from '../game/OutcomeChoices.svelte';
  import QuestionCard from '../game/QuestionCard.svelte';
  import QuestionTeams from '../game/QuestionTeams.svelte';
  import { opposite } from '../../engine/rules';
  import type { Outcome, Session, TieBreakerState } from '../../types/game';

  let { game, tie, busy, onSelectOutcome, onConfirm, onCancel }: {
    game: Session; tie: TieBreakerState; busy: boolean; onSelectOutcome: (outcome: Outcome) => void; onConfirm: () => void; onCancel: () => void;
  } = $props();

  const correctedQuestion = $derived(tie.questions[tie.confirmed.length - 1]);
  // Attempts alternate from the first team, so an odd count means the first team made the last attempt.
  const attemptingTeam = $derived(tie.confirmed.length % 2 === 1 ? tie.first : opposite(tie.first));
</script>

<QuestionCard eyebrow="تصحيح آخر نتيجة فاصلة">
  <h1>{correctedQuestion?.question}</h1>
  <AnswerReveal answer={correctedQuestion?.answer ?? ''}/>
  <QuestionTeams teams={game.teams} owner={attemptingTeam} ownerLabel="صاحب المحاولة"/>
  <OutcomeChoices options={tie.format === 'shootout' ? attemptOutcomeOptions(attemptingTeam) : teamOutcomeOptions(game.teams)}
    selected={tie.correction?.selected} onSelect={onSelectOutcome}/>
  <div class="actions">
    <ActionButton label="تأكيد التصحيح" disabled={!tie.correction?.selected || busy} onclick={onConfirm}/>
    <ActionButton label="إلغاء التصحيح" secondary onclick={onCancel}/>
  </div>
</QuestionCard>
