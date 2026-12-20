<script lang="ts">
  import type { CategoryCount, SetupPage } from '../../app/setupController.svelte';
  import type { FreezeThreshold } from '../../config/gameConfig';
  import type { CategoryPicks, PowerPicks } from '../../engine/setupDraft';
  import type { CategoryCatalog } from '../../types/catalog';
  import type { Power, TeamId } from '../../types/game';
  import SetupCategoriesPage from '../setup/SetupCategoriesPage.svelte';
  import SetupPowersPage from '../setup/SetupPowersPage.svelte';
  import SetupSettingsPage from '../setup/SetupSettingsPage.svelte';
  import SetupStepper from '../setup/SetupStepper.svelte';

  /** A thin shell: the step bar plus the page on screen. Team settings are bound so the controller keeps the single source of truth for saved preferences. */
  let {
    teamAName = $bindable(), teamBName = $bindable(), teamAColor = $bindable(), teamBColor = $bindable(),
    tieLimit = $bindable(), timerEnabled = $bindable(), freezeThreshold = $bindable(),
    setupPage, palette, draftTurn, powerTurn, powerPicks, categoryPicks, categoryCount, selectedCategoryIds, playableCategoryCount,
    categoriesLoading, catalog, usedQuestionIds, tiebreakerCount, busy,
    onGoToPage, onSetCategoryCount, onRandomizeCategories, onClearCategories, onToggleCategory,
    onRandomizePowers, onClearPowers, onPickPower, onRemovePowerPick, onStart, onHome,
  }: {
    teamAName: string; teamBName: string; teamAColor: string; teamBColor: string; tieLimit: number; timerEnabled: boolean;
    freezeThreshold: FreezeThreshold | 'off';
    setupPage: SetupPage; palette: readonly string[]; draftTurn: TeamId | undefined; powerTurn: TeamId | undefined; powerPicks: PowerPicks;
    categoryPicks: CategoryPicks; categoryCount: CategoryCount; selectedCategoryIds: string[];
    playableCategoryCount: number; categoriesLoading: boolean; catalog: CategoryCatalog | undefined;
    usedQuestionIds: string[]; tiebreakerCount: number; busy: boolean;
    onGoToPage: (page: SetupPage) => void; onSetCategoryCount: (count: CategoryCount) => void;
    onRandomizeCategories: () => void; onClearCategories: () => void; onToggleCategory: (id: string) => void;
    onRandomizePowers: () => void; onClearPowers: () => void;
    onPickPower: (power: Power) => void; onRemovePowerPick: (team: TeamId, power: Power) => void;
    onStart: () => void; onHome: () => void;
  } = $props();

  const teams = $derived({ A: { name: teamAName, color: teamAColor }, B: { name: teamBName, color: teamBColor } });
</script>

<section class="card">
  <h1>إعداد اللعبة</h1>
  <SetupStepper current={setupPage} onGo={onGoToPage}/>
  {#if setupPage === 'settings'}
    <SetupSettingsPage bind:teamAName bind:teamBName bind:teamAColor bind:teamBColor bind:tieLimit bind:timerEnabled bind:freezeThreshold
      {palette} {categoryCount} {categoriesLoading} {tiebreakerCount} {busy} {onSetCategoryCount} {onHome}
      onNext={() => onGoToPage('categories')}/>
  {:else if setupPage === 'categories'}
    <SetupCategoriesPage {teams} {draftTurn} {categoryPicks} {categoryCount} {selectedCategoryIds} {playableCategoryCount}
      {categoriesLoading} {catalog} {usedQuestionIds} {tiebreakerCount} {busy} {onToggleCategory}
      onRandomize={onRandomizeCategories} onClear={onClearCategories}
      onNext={() => onGoToPage('powers')} onBack={() => onGoToPage('settings')} {onHome}/>
  {:else}
    <SetupPowersPage {teams} {powerTurn} {powerPicks} {categoriesLoading} {busy} {onPickPower} {onRemovePowerPick}
      tiebreakersTooFew={!categoriesLoading && tiebreakerCount < tieLimit * 2}
      onRandomize={onRandomizePowers} onClear={onClearPowers} {onStart} onBack={() => onGoToPage('categories')} {onHome}/>
  {/if}
</section>
