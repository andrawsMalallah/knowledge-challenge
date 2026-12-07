<script lang="ts">
  import ActionButton from '../ActionButton.svelte';
  import AnswerReveal from '../AnswerReveal.svelte';
  import OutcomeChoices, { teamOutcomeOptions } from '../OutcomeChoices.svelte';
  import QuestionMedia from '../QuestionMedia.svelte';
  import QuestionTeams from '../QuestionTeams.svelte';
  import { POWER_LABELS } from '../../engine/lifelines';
  import type { Outcome, Session, Tile } from '../../types/game';

  let { game, active, busy, selectedOutcome, onSelectOutcome, onMediaOpenChange, onConfirm }: {
    game: Session; active: Tile; busy: boolean; selectedOutcome: Outcome | undefined;
    onSelectOutcome: (outcome: Outcome) => void; onMediaOpenChange: (open: boolean) => void; onConfirm: () => void;
  } = $props();
  const powerExplanation = $derived(game.activePower==='risk'?' — مضاعفة النقاط عند النجاح، وخصم قيمة السؤال عند عدم النجاح':game.activePower==='gift'?' — 200 نقطة مُنحت مسبقًا، والمكافأة تعتمد على الإجابة':' — الفريق الخاطف أجاب أولًا');
</script>

<section class="card question">
  <QuestionTeams teams={game.teams} owner={active.owner}/>
  <span class="eyebrow">تأكيد الإجابة</span>
  <h1>{active.question.question}</h1>
  {#if active.question.image}<QuestionMedia path={active.question.image} alt={active.question.imageAlt} onOpenChange={onMediaOpenChange}/>{/if}
  <AnswerReveal answer={active.question.answer}/>
  {#if game.activePower}<div class="power-notice">{POWER_LABELS[game.activePower]}{powerExplanation}</div>{/if}
  <h2>من أجاب بشكل صحيح؟</h2>
  <OutcomeChoices options={teamOutcomeOptions(game.teams)} selected={selectedOutcome} onSelect={onSelectOutcome}/>
  <div class="confirm-score-action"><ActionButton label="تأكيد النتيجة" onclick={onConfirm} disabled={!selectedOutcome||busy}/></div>
</section>
