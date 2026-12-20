<script lang="ts">
  import ActionButton from '../ui/ActionButton.svelte';
  import LegacyQuestionImage from '../game/LegacyQuestionImage.svelte';
  import QuestionCard from '../game/QuestionCard.svelte';
  import QuestionTeams from '../game/QuestionTeams.svelte';
  import TimerRing from '../game/TimerRing.svelte';
  import TimerToggleButton from '../game/TimerToggleButton.svelte';
  import { POWER_LABELS } from '../../engine/lifelines';
  import { categoryName, firstResponder } from '../../engine/sessionQueries';
  import { formatNumber } from '../../services/formatting';
  import type { Session, Tile } from '../../types/game';

  let { game, active, busy, onToggleTimer, onMediaOpenChange, onReveal, onHome }: {
    game: Session; active: Tile; busy: boolean; onToggleTimer: () => void; onMediaOpenChange: (open: boolean) => void;
    onReveal: () => void; onHome: () => void;
  } = $props();
</script>

<QuestionCard eyebrow={`${categoryName(game, active.question.categoryId)} · ${formatNumber(active.question.points)}`}>
  {#snippet beforeEyebrow()}
    <QuestionTeams teams={game.teams} owner={active.owner} firstResponder={firstResponder(game, active.owner)}
      timer={game.timerEnabled ? game.timer : undefined} showAnswerTurn/>
  {/snippet}
  <h1>{active.question.question}</h1>
  <LegacyQuestionImage question={active.question} onOpenChange={onMediaOpenChange}/>
  {#if game.activePower}<div class="power-notice">{POWER_LABELS[game.activePower]} · {game.teams[game.activePowerTeam!].name}</div>{/if}
  {#if game.activePower === 'two-answers'}
    <p class="muted">يحق لـ«{game.teams[game.activePowerTeam!].name}» تقديم إجابتين، وتُحتسب صحيحة إذا كانت إحداهما صحيحة.</p>
  {:else if game.activePower === 'lockout'}
    <p class="muted">السؤال مغلق: لا فرصة للفريق الآخر في هذا السؤال.</p>
  {/if}
  {#if game.timerEnabled && game.timer}
    <TimerRing timer={game.timer}
      primaryLabel={game.activePower === 'steal' ? 'وقت الفريق الخاطف' : 'وقت الإجابة الأساسي'}/>
  {/if}
  <div class="actions question-actions">
    <ActionButton label="إظهار الإجابة" onclick={onReveal} disabled={busy}/>
    {#if game.timerEnabled && game.timer}<TimerToggleButton timer={game.timer} onToggle={onToggleTimer} disabled={busy}/>{/if}
    <ActionButton label="الرئيسية" secondary onclick={onHome}/>
  </div>
</QuestionCard>
