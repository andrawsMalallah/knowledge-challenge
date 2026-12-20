<script lang="ts">
  import ActionButton from '../ui/ActionButton.svelte';
  import AnswerReveal from '../game/AnswerReveal.svelte';
  import LegacyQuestionImage from '../game/LegacyQuestionImage.svelte';
  import OutcomeChoices, { teamOutcomeOptions } from '../game/OutcomeChoices.svelte';
  import FrozenQuestionReveal from '../game/FrozenQuestionReveal.svelte';
  import QuestionCard from '../game/QuestionCard.svelte';
  import QuestionTeams from '../game/QuestionTeams.svelte';
  import { POWER_LABELS } from '../../engine/lifelines';
  import { allowedOutcomes } from '../../engine/rules';
  import type { Outcome, Power, Session, Tile } from '../../types/game';

  let { game, active, busy, selectedOutcome, onSelectOutcome, onMediaOpenChange, onConfirm }: {
    game: Session; active: Tile; busy: boolean; selectedOutcome: Outcome | undefined;
    onSelectOutcome: (outcome: Outcome) => void; onMediaOpenChange: (open: boolean) => void; onConfirm: () => void;
  } = $props();

  /** Reminds the host how the active power changes scoring before they confirm. */
  const POWER_SCORING_HINTS: Record<Power, string> = {
    risk: ' — مضاعفة النقاط عند النجاح، وخصم قيمة السؤال عند عدم النجاح',
    gift: ' — 200 نقطة مُنحت مسبقًا، والمكافأة تعتمد على الإجابة',
    steal: ' — الفريق الخاطف أجاب أولًا',
    lockout: ' — السؤال مغلق: لا يحصل الفريق الآخر على نقاط',
    'two-answers': ' — تُحتسب صحيحة إذا كانت إحدى الإجابتين صحيحة'
  };
</script>

<!-- A frozen question is revealed only here, after "إظهار الإجابة": the card frosts over and the banner says who froze it. -->
<QuestionCard eyebrow="تأكيد الإجابة" extraClass={active.frozen ? 'question-frozen' : undefined}>
  {#snippet beforeEyebrow()}
    <QuestionTeams teams={game.teams} owner={active.owner}/>
  {/snippet}
  <FrozenQuestionReveal tile={active} teams={game.teams}/>
  <h1>{active.question.question}</h1>
  <LegacyQuestionImage question={active.question} onOpenChange={onMediaOpenChange}/>
  <AnswerReveal answer={active.question.answer}/>
  {#if game.activePower}<div class="power-notice">{POWER_LABELS[game.activePower]}{POWER_SCORING_HINTS[game.activePower]}</div>{/if}
  <h2>من أجاب بشكل صحيح؟</h2>
  <OutcomeChoices options={teamOutcomeOptions(game.teams, allowedOutcomes(game.activePower, game.activePowerTeam))} selected={selectedOutcome} onSelect={onSelectOutcome}/>
  <div class="confirm-score-action"><ActionButton label="تأكيد النتيجة" onclick={onConfirm} disabled={!selectedOutcome || busy}/></div>
</QuestionCard>
