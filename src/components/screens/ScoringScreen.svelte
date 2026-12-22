<script lang="ts">
  import ActionButton from '../ui/ActionButton.svelte';
  import AnswerReveal from '../game/AnswerReveal.svelte';
  import OutcomeChoices, { teamOutcomeOptions } from '../game/OutcomeChoices.svelte';
  import FrozenQuestionReveal from '../game/FrozenQuestionReveal.svelte';
  import QuestionCard from '../game/QuestionCard.svelte';
  import QuestionTeams from '../game/QuestionTeams.svelte';
  import { POWER_LABELS } from '../../engine/lifelines';
  import { allowedOutcomes } from '../../engine/rules';
  import type { Outcome, Session, Tile } from '../../types/game';

  let { game, active, busy, selectedOutcome, onSelectOutcome, onConfirm }: {
    game: Session; active: Tile; busy: boolean; selectedOutcome: Outcome | undefined;
    onSelectOutcome: (outcome: Outcome) => void; onConfirm: () => void;
  } = $props();
</script>

<!-- A frozen question is revealed only here, after "إظهار الإجابة": the card frosts over under the freeze banner. -->
<!-- No eyebrow line here (user decision): the answer box speaks for itself. -->
<QuestionCard extraClass={active.frozen ? 'question-frozen' : undefined}>
  {#snippet beforeEyebrow()}
    <QuestionTeams teams={game.teams} owner={active.owner}/>
  {/snippet}
  <FrozenQuestionReveal tile={active} teams={game.teams}/>
  <!-- Only the answer here (user decision): the question was already read on the previous screen. -->
  <AnswerReveal answer={active.question.answer}/>
  {#if game.activePower}<div class="power-notice">{POWER_LABELS[game.activePower]}</div>{/if}
  <h2>من أجاب بشكل صحيح؟</h2>
  <OutcomeChoices options={teamOutcomeOptions(game.teams, allowedOutcomes(game.activePower, game.activePowerTeam))} selected={selectedOutcome} onSelect={onSelectOutcome}/>
  <div class="confirm-score-action"><ActionButton label="تأكيد النتيجة" onclick={onConfirm} disabled={!selectedOutcome || busy}/></div>
</QuestionCard>
