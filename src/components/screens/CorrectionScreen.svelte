<script lang="ts">
  import ActionButton from '../ActionButton.svelte';
  import AnswerReveal from '../AnswerReveal.svelte';
  import OutcomeChoices, { teamOutcomeOptions } from '../OutcomeChoices.svelte';
  import type { Outcome, Session } from '../../types/game';

  let { game, busy, onSelectOutcome, onFinish }: {
    game: Session; busy: boolean; onSelectOutcome: (outcome: Outcome) => void; onFinish: (save: boolean) => void;
  } = $props();
  const correctedQuestion = $derived(game.tiles.find(tile=>tile.question.id===game.lastRecord?.questionId)?.question);
</script>

<section class="card question">
  <span class="eyebrow">تصحيح آخر نتيجة</span>
  <h1>تعديل نتيجة السؤال الأخير</h1>
  <p class="muted">{correctedQuestion?.question}</p>
  <AnswerReveal answer={correctedQuestion?.answer ?? ''}/>
  <OutcomeChoices options={teamOutcomeOptions(game.teams)} selected={game.correction?.selected} onSelect={onSelectOutcome} disabled={busy}/>
  <div class="actions">
    <ActionButton label="تأكيد التصحيح" disabled={busy || !game.correction?.selected} onclick={()=>onFinish(true)}/>
    <ActionButton label="إلغاء التصحيح" secondary disabled={busy} onclick={()=>onFinish(false)}/>
  </div>
</section>
