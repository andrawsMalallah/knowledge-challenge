<script lang="ts">
  import ActionButton from '../ActionButton.svelte';
  import CategoryPicker from '../CategoryPicker.svelte';
  import NumberRadioSetting from '../NumberRadioSetting.svelte';
  import PreferenceToggle from '../PreferenceToggle.svelte';
  import type { CategoryCatalog } from '../../types/catalog';
  import type { TeamId } from '../../types/game';
  import { formatNumber } from '../../services/formatting';

  // Team settings are bound so App keeps the single source of truth for saved preferences.
  let {
    teamAName = $bindable(), teamBName = $bindable(), teamAColor = $bindable(), teamBColor = $bindable(),
    tieLimit = $bindable(), timerEnabled = $bindable(),
    palette, draftTurn, categoryCount, selectedCategoryIds, playableCategoryCount, categoriesLoading, catalog,
    usedQuestionIds, tiebreakerCount, busy,
    onSetCategoryCount, onRandomize, onClearSelection, onToggleCategory, onStart, onHome,
  }: {
    teamAName: string; teamBName: string; teamAColor: string; teamBColor: string; tieLimit: number; timerEnabled: boolean;
    palette: readonly string[]; draftTurn: TeamId; categoryCount: 4 | 6 | 8; selectedCategoryIds: string[];
    playableCategoryCount: number; categoriesLoading: boolean; catalog: CategoryCatalog | undefined;
    usedQuestionIds: string[]; tiebreakerCount: number; busy: boolean;
    onSetCategoryCount: (count: 4 | 6 | 8) => void; onRandomize: () => void; onClearSelection: () => void;
    onToggleCategory: (id: string) => void; onStart: () => void; onHome: () => void;
  } = $props();
</script>

<section class="card">
  <h1>إعداد اللعبة</h1>
  <div class="form-grid">
    <label>اسم الفريق الأول<input bind:value={teamAName} maxlength="35"/></label>
    <label>اسم الفريق الثاني<input bind:value={teamBName} maxlength="35"/></label>
  </div>
  <NumberRadioSetting title="حد الجولة الفاصلة" description="اختر عدد المحاولات لكل فريق في الجولة الفاصلة. إجابة صحيحة تساوي نقطة فاصلة، والتساوي بعد جميع المحاولات يعني التعادل." options={[1,2,3,4,5]} bind:value={tieLimit}/>
  <PreferenceToggle title="مؤقت الإجابة" description="دقيقة واحدة (60 ثانية) للإجابة، ثم 15 ثانية لفرصة الفريق الآخر. عند الإيقاف تُلعب الأسئلة دون مؤقت." bind:checked={timerEnabled}/>
  <div class="team-color-setup">
    <fieldset>
      <legend>لون الفريق الأول</legend>
      <div class="color-swatches">
        {#each palette as color}
          <button type="button" class:color-selected={teamAColor===color} class:light-team={color==='#FACC15'} style:--swatch={color} disabled={teamBColor===color} onclick={()=>teamAColor=color} aria-label={`لون الفريق الأول ${color}`} aria-pressed={teamAColor===color}></button>
        {/each}
      </div>
    </fieldset>
    <fieldset>
      <legend>لون الفريق الثاني</legend>
      <div class="color-swatches">
        {#each palette as color}
          <button type="button" class:color-selected={teamBColor===color} class:light-team={color==='#FACC15'} style:--swatch={color} disabled={teamAColor===color} onclick={()=>teamBColor=color} aria-label={`لون الفريق الثاني ${color}`} aria-pressed={teamBColor===color}></button>
        {/each}
      </div>
    </fieldset>
  </div>
  <p class="muted">دور اختيار التصنيف: {draftTurn === 'A' ? teamAName : teamBName}</p>
  <p class="muted">اختر تصنيفاتكم المفضلة، ثم ابدأوا التحدي.</p>
  <div class="category-picker">
    <h2>عدد التصنيفات</h2>
    <div class="choices category-count-options">
      {#each [4,6,8] as count}
        <button class:selected={categoryCount===count} aria-pressed={categoryCount===count} onclick={()=>onSetCategoryCount(count as 4|6|8)}>{formatNumber(count)}</button>
      {/each}
    </div>
    <div class="category-selection-toolbar">
      <h2 aria-live="polite">اختر {formatNumber(categoryCount)} تصنيفات ({formatNumber(selectedCategoryIds.length)} محددة)</h2>
      <div class="category-selection-actions">
        <ActionButton label="اختيار عشوائي" secondary onclick={onRandomize} disabled={busy || categoriesLoading || playableCategoryCount < categoryCount}/>
        <ActionButton label="إلغاء تحديد الكل" secondary onclick={onClearSelection} disabled={busy || categoriesLoading || selectedCategoryIds.length === 0}/>
      </div>
    </div>
    {#if !categoriesLoading && playableCategoryCount < categoryCount}<p class="muted" role="status">لا توجد تصنيفات فرعية كافية لاختيار {formatNumber(categoryCount)} تصنيفات.</p>{/if}
    {#if categoriesLoading}
      <p>تحميل التصنيفات…</p>
    {:else if catalog}
      <CategoryPicker {catalog} selectedIds={selectedCategoryIds} {usedQuestionIds} {tiebreakerCount} limit={categoryCount} onToggle={onToggleCategory}/>
    {/if}
  </div>
  {#if !categoriesLoading && tiebreakerCount < tieLimit * 2}<p class="muted" role="status">لا يمكن إنشاء لعبة بعد: يلزم {formatNumber(tieLimit * 2)} سؤالًا فاصلًا على الأقل لعدد المحاولات المحدد.</p>{/if}
  <div class="actions">
    <ActionButton label="إنشاء اللعبة" onclick={onStart} disabled={busy || categoriesLoading || selectedCategoryIds.length!==categoryCount || tiebreakerCount < tieLimit * 2}/>
    <ActionButton label="الرئيسية" onclick={onHome} secondary/>
  </div>
</section>
