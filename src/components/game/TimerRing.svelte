<script lang="ts">
  import type { TimerState } from '../../engine/timer';
  import { PRIMARY_MS, STEAL_MS, timerLabel } from '../../engine/timer';
  import { TIMER_WARNING_MS } from '../../config/gameConfig';
  /** The countdown ring. Its pause/resume button lives in the question's bottom bar (TimerToggleButton). */
  let { timer, primaryLabel = 'وقت الإجابة الأساسي' }: { timer: TimerState; primaryLabel?: string } = $props();
  const progress = $derived(timer.remainingMs / (timer.phase === 'primary' ? PRIMARY_MS : STEAL_MS));
</script>
<div class="timer-ring" class:steal={timer.phase==='steal'} class:paused={timer.paused} class:warning={timer.remainingMs<=TIMER_WARNING_MS}>
  <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="timer-track" cx="60" cy="60" r="54"/><circle class="timer-progress" cx="60" cy="60" r="54" pathLength="1" stroke-dasharray="1" stroke-dashoffset={1-progress}/></svg>
  <bdi>{timerLabel(timer.remainingMs)}</bdi>
</div>
<!-- The phase line is hidden on screen (user decision) but still announced to screen readers. -->
<p class="visually-hidden" role="status">{timer.phase==='primary'?primaryLabel:timer.phase==='steal'?'فرصة الفريق الآخر — 15 ثانية':'انتهى وقت الإجابة'}{timer.paused?' · متوقف مؤقتًا':''}</p>
