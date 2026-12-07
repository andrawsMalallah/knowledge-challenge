<script lang="ts">
  import ActionButton from '../ActionButton.svelte';
  import QuestionMedia from '../QuestionMedia.svelte';
  import QuestionTeams from '../QuestionTeams.svelte';
  import TimerRing from '../TimerRing.svelte';
  import { POWER_LABELS } from '../../engine/lifelines';
  import { formatNumber } from '../../services/formatting';
  import type { Session, Tile } from '../../types/game';

  let { game, active, busy, onToggleTimer, onMediaOpenChange, onReveal, onHome }: {
    game: Session; active: Tile; busy: boolean; onToggleTimer: () => void; onMediaOpenChange: (open: boolean) => void;
    onReveal: () => void; onHome: () => void;
  } = $props();
  const categoryName = $derived(game.categories.find(category=>category.id===active.question.categoryId)?.name);
  // With Steal active, the stealing team answers first and the owner gets the 15 second chance.
  const firstResponder = $derived(game.activePower==='steal'?game.activePowerTeam??active.owner:active.owner);
</script>

<section class="card question">
  <QuestionTeams teams={game.teams} owner={active.owner} {firstResponder} timer={game.timerEnabled?game.timer:undefined} showAnswerTurn/>
  <span class="eyebrow">{categoryName} · {formatNumber(active.question.points)}</span>
  <h1>{active.question.question}</h1>
  {#if active.question.image}<QuestionMedia path={active.question.image} alt={active.question.imageAlt} onOpenChange={onMediaOpenChange}/>{/if}
  {#if game.activePower}<div class="power-notice">{POWER_LABELS[game.activePower]} · {game.teams[game.activePowerTeam!].name}</div>{/if}
  {#if game.timerEnabled && game.timer}<TimerRing timer={game.timer} onToggle={onToggleTimer} disabled={busy} primaryLabel={game.activePower==='steal'?'وقت الفريق الخاطف':'وقت الإجابة الأساسي'}/>{/if}
  <div class="actions">
    <ActionButton label="إظهار الإجابة" onclick={onReveal} disabled={busy}/>
    <ActionButton label="الرئيسية" secondary onclick={onHome}/>
  </div>
</section>
