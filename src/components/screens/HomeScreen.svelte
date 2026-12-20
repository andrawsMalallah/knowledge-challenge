<script lang="ts">
  import ActionButton from '../ui/ActionButton.svelte';
  let { savedSummary, deleteDisabled, onNewGame, onResume, onDeleteSaved }: {
    savedSummary: string; deleteDisabled: boolean; onNewGame: () => void; onResume: () => void; onDeleteSaved: () => void;
  } = $props();
</script>

{#if savedSummary}
  <section class="card saved-game-summary" aria-label="اللعبة المحفوظة">
    <h2>اللعبة المحفوظة</h2>
    <p>{savedSummary}</p>
    <div class="saved-game-delete"><ActionButton label="حذف اللعبة المحفوظة" secondary onclick={onDeleteSaved} disabled={deleteDisabled}/></div>
  </section>
{/if}
<section class="hero card">
  <span class="eyebrow">لعبة معلومات لفريقين</span>
  <h1>تحدي المعرفة</h1>
  <p>تحدّوا معلوماتكم في منافسة بين فريقين، واستخدموا القوى الخاصة لقلب النتيجة وحسم الفوز.</p>
  <div class="actions">
    <ActionButton label="لعبة جديدة" onclick={onNewGame}/>
    {#if savedSummary}<ActionButton label="متابعة اللعبة المحفوظة" secondary onclick={onResume}/>{/if}
  </div>
</section>
