<script lang="ts">
  import { TEAM_IDS } from '../../config/gameConfig';
  import type { CategoryCount } from '../../app/setupController.svelte';
  import type { CategoryPicks } from '../../engine/setupDraft';
  import { formatNumber } from '../../services/formatting';
  import type { CategoryCatalog } from '../../types/catalog';
  import type { TeamId } from '../../types/game';
  import CategoryPicker from '../category/CategoryPicker.svelte';
  import ActionButton from '../ui/ActionButton.svelte';
  import DraftTurnBanner from './DraftTurnBanner.svelte';
  import PickTrays, { type PickedItem } from './PickTrays.svelte';

  /** Page ②: each team picks its block of categories. Random and clear here touch the categories only. */
  let {
    teams, draftTurn, categoryPicks, categoryCount, selectedCategoryIds, playableCategoryCount, categoriesLoading, catalog,
    usedQuestionIds, tiebreakerCount, busy, onToggleCategory, onRandomize, onClear, onNext, onBack, onHome
  }: {
    teams: Record<TeamId, { name: string; color: string }>; draftTurn: TeamId | undefined; categoryPicks: CategoryPicks;
    categoryCount: CategoryCount; selectedCategoryIds: string[]; playableCategoryCount: number; categoriesLoading: boolean;
    catalog: CategoryCatalog | undefined; usedQuestionIds: string[]; tiebreakerCount: number; busy: boolean;
    onToggleCategory: (id: string) => void; onRandomize: () => void; onClear: () => void; onNext: () => void; onBack: () => void; onHome: () => void;
  } = $props();

  const complete = $derived(selectedCategoryIds.length === categoryCount);
  /** Each team's picked categories with their names, for the same trays the powers page uses. */
  const categoryNames = $derived(new Map((catalog?.nodes ?? []).map(node => [node.id, node.name])));
  const trayPicks = $derived(Object.fromEntries(TEAM_IDS.map(team =>
    [team, categoryPicks[team].map(id => ({ id, label: categoryNames.get(id) ?? id }))])) as Record<TeamId, PickedItem[]>);
  /** Picks are made in blocks, so the banner counts the current team's own block, not the overall total. */
  const progressLabel = $derived(draftTurn
    ? `${formatNumber(categoryPicks[draftTurn].length)} من ${formatNumber(categoryCount / 2)}`
    : undefined);
  /** The banner's down arrow jumps here once the picks are done. */
  let pageActions = $state<HTMLElement>();
</script>

<DraftTurnBanner page="categories" {complete} teamName={draftTurn ? teams[draftTurn].name : undefined}
  teamColor={draftTurn ? teams[draftTurn].color : undefined} {progressLabel} jumpTarget={pageActions}/>
<!-- Same toolbar and short labels as the powers page; each page's buttons act on that page only. -->
<div class="setup-pick-actions">
  <ActionButton label="اختيار عشوائي" secondary onclick={onRandomize} disabled={busy || categoriesLoading || playableCategoryCount < categoryCount}/>
  <ActionButton label="إلغاء الاختيار" secondary onclick={onClear} disabled={busy || categoriesLoading || selectedCategoryIds.length === 0}/>
</div>
<div class="category-picker">
  <h2 class="category-selection-title" aria-live="polite">اختر {formatNumber(categoryCount)} تصنيفات ({formatNumber(selectedCategoryIds.length)} محددة)</h2>
  {#if !categoriesLoading && playableCategoryCount < categoryCount}<p class="muted" role="status">لا توجد تصنيفات فرعية كافية لاختيار {formatNumber(categoryCount)} تصنيفات.</p>{/if}
  <PickTrays {teams} turn={draftTurn} picks={trayPicks} slotsPerTeam={categoryCount / 2} disabled={busy}
    onRemove={(_team, id) => onToggleCategory(id)}/>
  {#if categoriesLoading}
    <p>تحميل التصنيفات…</p>
  {:else if catalog}
    <CategoryPicker {catalog} selectedIds={selectedCategoryIds} {usedQuestionIds} {tiebreakerCount} limit={categoryCount} onToggle={onToggleCategory}/>
  {/if}
</div>
<div class="setup-page-actions" bind:this={pageActions}>
  <ActionButton label="التالي: اختيار القوى" onclick={onNext} disabled={busy || categoriesLoading || !complete}/>
  <ActionButton label="رجوع للإعدادات" onclick={onBack} secondary/>
  <ActionButton label="الرئيسية" onclick={onHome} secondary/>
</div>
