<script lang="ts">
  import { POWERS_PER_TEAM } from '../../config/gameConfig';
  import type { PowerPicks } from '../../engine/setupDraft';
  import { formatNumber } from '../../services/formatting';
  import type { Power, TeamId } from '../../types/game';
  import ActionButton from '../ui/ActionButton.svelte';
  import DraftTurnBanner from './DraftTurnBanner.svelte';
  import PowerDraft from './PowerDraft.svelte';

  /** Page ③: each team drafts its powers, then the game is created. Random and clear here touch the powers only. */
  let {
    teams, powerTurn, powerPicks, tiebreakersTooFew, categoriesLoading, busy, onPickPower, onRemovePowerPick, onRandomize, onClear, onStart, onBack, onHome
  }: {
    teams: Record<TeamId, { name: string; color: string }>; powerTurn: TeamId | undefined; powerPicks: PowerPicks;
    tiebreakersTooFew: boolean; categoriesLoading: boolean; busy: boolean;
    onPickPower: (power: Power) => void; onRemovePowerPick: (team: TeamId, power: Power) => void;
    onRandomize: () => void; onClear: () => void; onStart: () => void; onBack: () => void; onHome: () => void;
  } = $props();

  const totalPicks = $derived(powerPicks.A.length + powerPicks.B.length);
  const progressLabel = $derived(powerTurn
    ? `${formatNumber(powerPicks[powerTurn].length)} من ${formatNumber(POWERS_PER_TEAM)}`
    : undefined);
  /** The banner's down arrow jumps here once the picks are done. */
  let pageActions = $state<HTMLElement>();
</script>

<DraftTurnBanner page="powers" complete={!powerTurn} teamName={powerTurn ? teams[powerTurn].name : undefined}
  teamColor={powerTurn ? teams[powerTurn].color : undefined} {progressLabel} jumpTarget={pageActions}/>
<!-- Same toolbar and short labels as the categories page; each page's buttons act on that page only. -->
<div class="setup-pick-actions">
  <ActionButton label="اختيار عشوائي" secondary onclick={onRandomize} disabled={busy}/>
  <ActionButton label="إلغاء الاختيار" secondary onclick={onClear} disabled={busy || totalPicks === 0}/>
</div>
<PowerDraft picks={powerPicks} {teams} turn={powerTurn} disabled={busy} onPick={onPickPower} onRemove={onRemovePowerPick}/>
{#if tiebreakersTooFew}<p class="muted" role="status">لا يمكن إنشاء لعبة بعد: بنك الأسئلة الفاصلة غير كافٍ لعدد المحاولات المحدد.</p>{/if}
<div class="setup-page-actions" bind:this={pageActions}>
  <ActionButton label="إنشاء اللعبة" onclick={onStart} disabled={busy || categoriesLoading || !!powerTurn || tiebreakersTooFew}/>
  <ActionButton label="رجوع للتصنيفات" onclick={onBack} secondary/>
  <ActionButton label="الرئيسية" onclick={onHome} secondary/>
</div>
