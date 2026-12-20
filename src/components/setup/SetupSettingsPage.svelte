<script lang="ts">
  import { FREEZE_THRESHOLD_OPTIONS, LIGHT_TEAM_COLOR, type FreezeThreshold } from '../../config/gameConfig';
  import type { CategoryCount } from '../../app/setupController.svelte';
  import { formatNumber } from '../../services/formatting';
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

  const CATEGORY_COUNTS: readonly CategoryCount[] = [4, 6, 8];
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
  <section class="number-setting" aria-labelledby="category-count-title">
    <h2 id="category-count-title">عدد التصنيفات</h2>
    <p>يختار كل فريق نصف التصنيفات في الصفحة التالية.</p>
    <div class="choices category-count-options" role="group" aria-labelledby="category-count-title">
      {#each CATEGORY_COUNTS as count}
        <button class:selected={categoryCount === count} aria-pressed={categoryCount === count} onclick={() => onSetCategoryCount(count)}>{formatNumber(count)}</button>
      {/each}
    </div>
  </section>
  <PreferenceToggle title="مؤقت الإجابة" description="دقيقة واحدة (60 ثانية) للإجابة، ثم 15 ثانية لفرصة الفريق الآخر. عند الإيقاف تُلعب الأسئلة دون مؤقت." bind:checked={timerEnabled}/>
  <NumberRadioSetting title="حد الجولة الفاصلة" description="اختر عدد المحاولات لكل فريق في الجولة الفاصلة. إجابة صحيحة تساوي نقطة فاصلة، والتساوي بعد جميع المحاولات يعني التعادل." options={[1,2,3,4,5]} bind:value={tieLimit}/>
  <NumberRadioSetting title="مكافأة التجميد" description="عدد الإجابات الصحيحة على أسئلة الفريق الآخر (فرصة 15 ثانية أو خطف ناجح) التي تجمّد سؤالًا عشوائيًا له، مرة واحدة لكل فريق. لا يحصل صاحب السؤال المجمّد على نقاط منه."
    options={FREEZE_OPTIONS} bind:value={freezeThreshold} optionLabel={option => option === 'off' ? 'إيقاف' : String(option)}/>
</section>

{#if tiebreakersTooFew}<p class="muted" role="status">لا يمكن إنشاء لعبة بعد: يلزم {formatNumber(tieLimit * 2)} سؤالًا فاصلًا على الأقل لعدد المحاولات المحدد.</p>{/if}
<div class="setup-page-actions">
  <ActionButton label="التالي: اختيار التصنيفات" onclick={onNext} disabled={busy || categoriesLoading || tiebreakersTooFew}/>
  <ActionButton label="الرئيسية" onclick={onHome} secondary/>
</div>
