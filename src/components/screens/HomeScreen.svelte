<script lang="ts">
  import { formatNumber } from '../../services/formatting';
  import ActionButton from '../ui/ActionButton.svelte';

  /** With a saved match, continuing it is the main action; otherwise starting a new one is (user decision 4). */
  let { savedSummary, savedProgress, deleteDisabled, onNewGame, onResume, onDeleteSaved, onHowToPlay }: {
    savedSummary: string; savedProgress: { completed: number; total: number } | undefined; deleteDisabled: boolean;
    onNewGame: () => void; onResume: () => void; onDeleteSaved: () => void; onHowToPlay: () => void;
  } = $props();

  const progressPercent = $derived(savedProgress?.total ? Math.round(savedProgress.completed / savedProgress.total * 100) : 0);
</script>

<section class="hero card" aria-labelledby="home-title">
  <span class="hero-badge">لعبة معلومات لفريقين</span>
  <h1 id="home-title" class="hero-title">تحدي المعرفة</h1>
  <p class="hero-lead">تحدّوا معلوماتكم في منافسة بين فريقين، واستخدموا القوى الخاصة لقلب النتيجة وحسم الفوز.</p>

  {#if savedSummary}
    <section class="saved-match" aria-labelledby="saved-match-title">
      <div class="saved-match-text">
        <h2 id="saved-match-title">مباراة محفوظة</h2>
        <p class="saved-match-teams">{savedSummary}</p>
      </div>
      {#if savedProgress}
        <div class="saved-match-progress">
          <span class="progress-track" aria-hidden="true"><span class="progress-fill" style:width={`${progressPercent}%`}></span></span>
          <span class="saved-match-count">{formatNumber(savedProgress.completed)} من {formatNumber(savedProgress.total)} سؤالًا</span>
        </div>
      {/if}
    </section>
  {/if}

  <div class="actions home-actions">
    {#if savedSummary}
      <ActionButton label="متابعة اللعبة المحفوظة" onclick={onResume}/>
      <ActionButton label="لعبة جديدة" secondary onclick={onNewGame}/>
    {:else}
      <ActionButton label="لعبة جديدة" onclick={onNewGame}/>
    {/if}
    <ActionButton label="كيف تلعب؟" secondary onclick={onHowToPlay}/>
  </div>
  {#if savedSummary}
    <button type="button" class="text-button text-button-danger saved-match-delete" disabled={deleteDisabled} onclick={onDeleteSaved}>حذف اللعبة المحفوظة</button>
  {/if}
</section>
