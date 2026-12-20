<script lang="ts">
  import { LIGHT_TEAM_COLOR, POWERS_PER_TEAM, TEAM_IDS } from '../../config/gameConfig';
  import ActionButton from '../ui/ActionButton.svelte';
  import CategoryPicker from '../category/CategoryPicker.svelte';
  import DraftTurnBanner from '../setup/DraftTurnBanner.svelte';
  import PowerDraft from '../setup/PowerDraft.svelte';
  import NumberRadioSetting from '../ui/NumberRadioSetting.svelte';
  import PreferenceToggle from '../ui/PreferenceToggle.svelte';
  import type { DraftStep } from '../../app/setupController.svelte';
  import type { CategoryPicks, PowerPicks } from '../../engine/setupDraft';
  import type { CategoryCatalog } from '../../types/catalog';
  import type { Power, TeamId } from '../../types/game';
  import { formatNumber } from '../../services/formatting';

  // Team settings are bound so App keeps the single source of truth for saved preferences.
  let {
    teamAName = $bindable(), teamBName = $bindable(), teamAColor = $bindable(), teamBColor = $bindable(),
    tieLimit = $bindable(), timerEnabled = $bindable(),
    palette, draftTurn, draftStep, powerTurn, powerPicks, categoryPicks, categoryCount, selectedCategoryIds, playableCategoryCount,
    categoriesLoading, catalog, usedQuestionIds, tiebreakerCount, busy,
    onSetCategoryCount, onRandomize, onClearSelection, onToggleCategory, onPickPower, onRemovePowerPick, onStart, onHome,
  }: {
    teamAName: string; teamBName: string; teamAColor: string; teamBColor: string; tieLimit: number; timerEnabled: boolean;
    palette: readonly string[]; draftTurn: TeamId | undefined; draftStep: DraftStep; powerTurn: TeamId | undefined; powerPicks: PowerPicks;
    categoryPicks: CategoryPicks;
    categoryCount: 4 | 6 | 8; selectedCategoryIds: string[];
    playableCategoryCount: number; categoriesLoading: boolean; catalog: CategoryCatalog | undefined;
    usedQuestionIds: string[]; tiebreakerCount: number; busy: boolean;
    onSetCategoryCount: (count: 4 | 6 | 8) => void; onRandomize: () => void; onClearSelection: () => void;
    onToggleCategory: (id: string) => void; onPickPower: (power: Power) => void; onRemovePowerPick: (team: TeamId, power: Power) => void;
    onStart: () => void; onHome: () => void;
  } = $props();

  const CATEGORY_COUNTS: readonly (4 | 6 | 8)[] = [4, 6, 8];

  const teams = $derived({ A: { name: teamAName, color: teamAColor }, B: { name: teamBName, color: teamBColor } });
  /** During the category step the category turn applies; afterwards the power turn does. */
  const bannerTeam = $derived(draftStep === 'categories' ? draftTurn : powerTurn);
  const totalPowerPicks = $derived(powerPicks.A.length + powerPicks.B.length);
  /** Colors each selected-category chip by the team that picked it. */
  const categoryColors = $derived(Object.fromEntries(
    TEAM_IDS.flatMap(team => categoryPicks[team].map(id => [id, teams[team].color]))));
  /** Picks are made in blocks, so the banner counts the current team's own block, not the overall total. */
  const progressLabel = $derived.by(() => {
    if (!bannerTeam) return `${formatNumber(selectedCategoryIds.length)} تصنيفات · ${formatNumber(totalPowerPicks)} قوى`;
    return draftStep === 'categories'
      ? `${formatNumber(categoryPicks[bannerTeam].length)} من ${formatNumber(categoryCount / 2)} تصنيفات`
      : `${formatNumber(powerPicks[bannerTeam].length)} من ${formatNumber(POWERS_PER_TEAM)} قوى`;
  });
</script>

<section class="card">
  <h1>إعداد اللعبة</h1>
  <div class="form-grid">
    <label>اسم الفريق الأول<input bind:value={teamAName} maxlength="35"/></label>
    <label>اسم الفريق الثاني<input bind:value={teamBName} maxlength="35"/></label>
  </div>
  <NumberRadioSetting title="حد الجولة الفاصلة" description="اختر عدد المحاولات لكل فريق في الجولة الفاصلة. إجابة صحيحة تساوي نقطة فاصلة، والتساوي بعد جميع المحاولات يعني التعادل." options={[1,2,3,4,5]} bind:value={tieLimit}/>
  <PreferenceToggle title="مؤقت الإجابة" description="دقيقة واحدة (60 ثانية) للإجابة، ثم 15 ثانية لفرصة الفريق الآخر. عند الإيقاف تُلعب الأسئلة دون مؤقت." bind:checked={timerEnabled}/>
  {#snippet colorPicker(legend: string, selectedColor: string, otherTeamColor: string, onPick: (color: string) => void)}
    <fieldset>
      <legend>{legend}</legend>
      <div class="color-swatches">
        {#each palette as color}
          <!-- The other team's color is disabled so both teams always differ. -->
          <button type="button" class:color-selected={selectedColor === color} class:light-team={color === LIGHT_TEAM_COLOR} style:--swatch={color}
            disabled={otherTeamColor === color} onclick={() => onPick(color)} aria-label={`${legend} ${color}`} aria-pressed={selectedColor === color}></button>
        {/each}
      </div>
    </fieldset>
  {/snippet}
  <div class="team-color-setup">
    {@render colorPicker('لون الفريق الأول', teamAColor, teamBColor, color => teamAColor = color)}
    {@render colorPicker('لون الفريق الثاني', teamBColor, teamAColor, color => teamBColor = color)}
  </div>
  <DraftTurnBanner step={draftStep} teamName={bannerTeam ? teams[bannerTeam].name : undefined}
    teamColor={bannerTeam ? teams[bannerTeam].color : undefined} {progressLabel}/>
  <div class="category-picker">
    <h2>عدد التصنيفات</h2>
    <div class="choices category-count-options">
      {#each CATEGORY_COUNTS as count}
        <button class:selected={categoryCount === count} aria-pressed={categoryCount === count} onclick={() => onSetCategoryCount(count)}>{formatNumber(count)}</button>
      {/each}
    </div>
    <div class="category-selection-toolbar">
      <h2 aria-live="polite">اختر {formatNumber(categoryCount)} تصنيفات ({formatNumber(selectedCategoryIds.length)} محددة)</h2>
      <div class="category-selection-actions">
        <ActionButton label="اختيار عشوائي للتصنيفات والقوى" secondary onclick={onRandomize} disabled={busy || categoriesLoading || playableCategoryCount < categoryCount}/>
        <ActionButton label="إلغاء تحديد الكل" secondary onclick={onClearSelection} disabled={busy || categoriesLoading || (selectedCategoryIds.length === 0 && totalPowerPicks === 0)}/>
      </div>
    </div>
    {#if !categoriesLoading && playableCategoryCount < categoryCount}<p class="muted" role="status">لا توجد تصنيفات فرعية كافية لاختيار {formatNumber(categoryCount)} تصنيفات.</p>{/if}
    {#if categoriesLoading}
      <p>تحميل التصنيفات…</p>
    {:else if catalog}
      <CategoryPicker {catalog} selectedIds={selectedCategoryIds} {categoryColors} {usedQuestionIds} {tiebreakerCount} limit={categoryCount} onToggle={onToggleCategory}/>
    {/if}
  </div>
  <PowerDraft picks={powerPicks} {teams} turn={powerTurn} locked={draftStep === 'categories'} disabled={busy}
    onPick={onPickPower} onRemove={onRemovePowerPick}/>
  {#if !categoriesLoading && tiebreakerCount < tieLimit * 2}<p class="muted" role="status">لا يمكن إنشاء لعبة بعد: يلزم {formatNumber(tieLimit * 2)} سؤالًا فاصلًا على الأقل لعدد المحاولات المحدد.</p>{/if}
  <div class="actions">
    <ActionButton label="إنشاء اللعبة" onclick={onStart} disabled={busy || categoriesLoading || draftStep !== 'done' || tiebreakerCount < tieLimit * 2}/>
    <ActionButton label="الرئيسية" onclick={onHome} secondary/>
  </div>
</section>
