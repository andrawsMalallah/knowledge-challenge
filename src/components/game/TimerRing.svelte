<script lang="ts">
  import type { TimerState } from '../../engine/timer';
  import { PRIMARY_MS, STEAL_MS, timerLabel } from '../../engine/timer';
  import { TIMER_WARNING_MS } from '../../config/gameConfig';
  /** The countdown ring. Tapping the circle or the number pauses and resumes it (user decision: no separate
   *  pause button). While paused it just turns gray, with no extra mark. Once time is up there is nothing to
   *  pause, so it is plain again. */
  let { timer, primaryLabel = 'وقت الإجابة الأساسي', onToggle, disabled = false }: {
    timer: TimerState; primaryLabel?: string; onToggle: () => void; disabled?: boolean;
  } = $props();
  const progress = $derived(timer.remainingMs / (timer.phase === 'primary' ? PRIMARY_MS : STEAL_MS));
  const toggleLabel = $derived(timer.paused ? 'متابعة الوقت' : 'إيقاف الوقت مؤقتًا');
</script>
{#snippet ringFace()}
  <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="timer-track" cx="60" cy="60" r="54"/><circle class="timer-progress" cx="60" cy="60" r="54" pathLength="1" stroke-dasharray="1" stroke-dashoffset={1-progress}/></svg>
  <bdi>{timerLabel(timer.remainingMs)}</bdi>
{/snippet}
{#if timer.phase === 'finished'}
  <div class="timer-ring paused">{@render ringFace()}</div>
{:else}
  <button type="button" class="timer-ring timer-ring-button" class:steal={timer.phase==='steal'} class:paused={timer.paused}
    class:warning={timer.remainingMs<=TIMER_WARNING_MS} aria-label={toggleLabel} title={toggleLabel} {disabled} onclick={onToggle}>
    {@render ringFace()}
  </button>
{/if}
<!-- The phase line is hidden on screen (user decision) but still announced to screen readers. -->
<p class="visually-hidden" role="status">{timer.phase==='primary'?primaryLabel:timer.phase==='steal'?'فرصة الفريق الآخر — 15 ثانية':'انتهى وقت الإجابة'}{timer.paused?' · متوقف مؤقتًا':''}</p>
