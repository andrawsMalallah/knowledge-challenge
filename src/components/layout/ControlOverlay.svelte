<script lang="ts">
  import type { ControlState } from '../../app/appState.svelte';

  /** Covers a tab that does not own the game; only the owning tab may edit it. */
  let { controlState, takingControl, onTakeControl }: {
    controlState: ControlState; takingControl: boolean; onTakeControl: () => void;
  } = $props();

  const explanation = $derived(
    controlState === 'unsupported' ? 'هذا المتصفح لا يدعم تنسيق التبويبات الآمن؛ لا يمكن تعديل اللعبة.'
      : controlState === 'checking' ? 'جارٍ التحقق من التبويب المتحكم…'
        : 'هذا التبويب للقراءة فقط حتى يتم التحقق من ملكية التحكم.'
  );
</script>

<div class="control-overlay" role="alertdialog" tabindex="-1" aria-modal="true" aria-label="التحكم باللعبة">
  <div class="card control-notice">
    <h2>اللعبة مفتوحة في تبويب آخر</h2>
    <p>{explanation}</p>
    {#if controlState === 'read-only'}
      <button type="button" disabled={takingControl} onclick={onTakeControl}>{takingControl ? 'جارٍ التحقق…' : 'استلام التحكم / إعادة المحاولة'}</button>
    {/if}
  </div>
</div>
