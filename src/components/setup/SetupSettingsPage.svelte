<script lang="ts">
  import { CATEGORY_COUNT_OPTIONS, FREEZE_THRESHOLD_OPTIONS, LIGHT_TEAM_COLOR, type CategoryCount, type FreezeThreshold } from '../../config/gameConfig';
  import { formatNumber } from '../../services/formatting';
  import { freezeCanTrigger } from '../../engine/freezeBonus';
  import ActionButton from '../ui/ActionButton.svelte';
  import NumberRadioSetting from '../ui/NumberRadioSetting.svelte';
  import PreferenceToggle from '../ui/PreferenceToggle.svelte';

  /** Page ①: the two teams and the match settings. Values are bound so the controller stays the single source of truth. */
  let {
    teamAName = $bindable(), teamBName = $bindable(), teamAColor = $bindable(), teamBColor = $bindable(),
    tieLimit = $bindable(), timerEnabled = $bindable(), freezeThreshold = $bindable(),
    palette, categoryCount, categoriesLoading, tiebreakerCount, busy, onSetCategoryCount, onNext, onHome
  }: {
    teamAName: string; teamBName: string; teamAColor: string; teamBColor: string; tieLimit: number; timerEnabled: boolean;
    freezeThreshold: FreezeThreshold | 'off';
    palette: readonly string[]; categoryCount: CategoryCount; categoriesLoading: boolean; tiebreakerCount: number; busy: boolean;
    onSetCategoryCount: (count: CategoryCount) => void; onNext: () => void; onHome: () => void;
  } = $props();

  const FREEZE_OPTIONS: readonly (FreezeThreshold | 'off')[] = [...FREEZE_THRESHOLD_OPTIONS, 'off'];
  // The tiebreaker count is only known once loading finishes, so the warning waits for it.
  const tiebreakersTooFew = $derived(!categoriesLoading && tiebreakerCount < tieLimit * 2);
</script>

{#snippet teamCard(title: string, nameId: string, selectedColor: string, otherTeamColor: string, onPick: (color: string) => void, name: string, onRename: (name: string) => void)}
  <section class="setup-team-card" style:--team-color={selectedColor} aria-labelledby={`${nameId}-title`}>
    <h2 id={`${nameId}-title`}>{title}</h2>
    <!-- The hidden team title keeps the two name boxes distinct for screen readers. -->
    <label for={nameId}>اسم الفريق<span class="visually-hidden"> ({title})</span></label>
    <input id={nameId} value={name} oninput={event => onRename(event.currentTarget.value)} maxlength="35"/>
    <fieldset>
      <legend>اللون</legend>
      <div class="color-swatches">
        {#each palette as color}
          <!-- The other team's color is disabled so both teams always differ. -->
          <button type="button" class:color-selected={selectedColor === color} class:light-team={color === LIGHT_TEAM_COLOR} style:--swatch={color}
            disabled={otherTeamColor === color} onclick={() => onPick(color)} aria-label={`لون ${title} ${color}`} aria-pressed={selectedColor === color}></button>
        {/each}
      </div>
    </fieldset>
  </section>
{/snippet}

<div class="setup-team-cards">
  {@render teamCard('الفريق الأول', 'team-a-name', teamAColor, teamBColor, color => teamAColor = color, teamAName, name => teamAName = name)}
  {@render teamCard('الفريق الثاني', 'team-b-name', teamBColor, teamAColor, color => teamBColor = color, teamBName, name => teamBName = name)}
</div>

<section class="match-settings-card" aria-labelledby="match-settings-title">
  <h2 id="match-settings-title">إعدادات المباراة</h2>
  <PreferenceToggle title="مؤقت الإجابة" description="60 ثانية للإجابة، ثم 15 للخصم." bind:checked={timerEnabled}/>
  <section class="number-setting" aria-labelledby="category-count-title">
    <h2 id="category-count-title">عدد التصنيفات</h2>
    <div class="choices category-count-options" role="group" aria-labelledby="category-count-title">
      {#each CATEGORY_COUNT_OPTIONS as count}
        <button class:selected={categoryCount === count} aria-pressed={categoryCount === count} onclick={() => onSetCategoryCount(count)}>{formatNumber(count)}</button>
      {/each}
    </div>
  </section>
  <NumberRadioSetting title="حد الجولة الفاصلة" description="محاولات كل فريق عند التعادل." options={[1,2,3,4,5]} bind:value={tieLimit}/>
  <NumberRadioSetting title="مكافأة التجميد" description="كم إجابة على أسئلة الخصم تُجمّد له سؤالًا."
    options={FREEZE_OPTIONS} bind:value={freezeThreshold} offOption="off" optionLabel={option => option === 'off' ? 'إيقاف' : String(option)}
    isDisabled={option => option !== 'off' && !freezeCanTrigger(option, categoryCount)}/>
</section>

{#if tiebreakersTooFew}<p class="muted" role="status">لا يمكن إنشاء لعبة بعد: يلزم {formatNumber(tieLimit * 2)} سؤالًا فاصلًا على الأقل لعدد المحاولات المحدد.</p>{/if}
<div class="setup-page-actions">
  <ActionButton label="التالي: اختيار التصنيفات" onclick={onNext} disabled={busy || categoriesLoading || tiebreakersTooFew}/>
  <ActionButton label="الرئيسية" onclick={onHome} secondary/>
</div>
