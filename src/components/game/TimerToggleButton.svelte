<script lang="ts">
  import type { TimerState } from '../../engine/timer';
  /** Pause/resume for the question timer, in the question's bottom bar. Icon only (user decision): a small square
      that turns green while paused, so it never looks like the gold "إظهار الإجابة" beside it. Hidden once time is up. */
  let { timer, onToggle, disabled = false }: { timer: TimerState; onToggle: () => void; disabled?: boolean } = $props();
  const label = $derived(timer.paused ? 'متابعة الوقت' : 'إيقاف الوقت مؤقتًا');
</script>
{#if timer.phase !== 'finished'}
  <button type="button" class="secondary timer-toggle" class:timer-toggle-paused={timer.paused}
    aria-label={label} title={label} {disabled} onclick={onToggle}>
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      {#if timer.paused}
        <!-- Not mirrored for RTL: a play triangle points right on every media player, Arabic ones included. -->
        <path d="M8 5.5v13l11-6.5z"/>
      {:else}
        <rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>
      {/if}
    </svg>
  </button>
{/if}
