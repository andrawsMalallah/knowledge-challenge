<script lang="ts">
  import ActionButton from '../ui/ActionButton.svelte';
  import AnswerReveal from '../game/AnswerReveal.svelte';
  import OutcomeChoices, { teamOutcomeOptions } from '../game/OutcomeChoices.svelte';
  import QuestionCard from '../game/QuestionCard.svelte';
  import { allowedOutcomes } from '../../engine/rules';
  import type { Outcome, Session } from '../../types/game';

  let { game, busy, onSelectOutcome, onFinish }: {
    game: Session; busy: boolean; onSelectOutcome: (outcome: Outcome) => void; onFinish: (save: boolean) => void;
  } = $props();

  const correctedQuestion = $derived(game.tiles.find(tile => tile.question.id === game.lastRecord?.questionId)?.question);
</script>

<QuestionCard eyebrow="تصحيح آخر نتيجة">
  <h1>تعديل نتيجة السؤال الأخير</h1>
  <p class="muted">{correctedQuestion?.question}</p>
  <AnswerReveal answer={correctedQuestion?.answer ?? ''}/>
  <OutcomeChoices options={teamOutcomeOptions(game.teams, allowedOutcomes(game.lastRecord?.power, game.lastRecord?.powerTeam))} selected={game.correction?.selected} onSelect={onSelectOutcome} disabled={busy}/>
  <div class="actions">
    <ActionButton label="تأكيد التصحيح" disabled={busy || !game.correction?.selected} onclick={() => onFinish(true)}/>
    <ActionButton label="إلغاء التصحيح" secondary disabled={busy} onclick={() => onFinish(false)}/>
  </div>
</QuestionCard>
