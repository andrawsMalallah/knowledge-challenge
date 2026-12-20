<script lang="ts">
  import { LIGHT_TEAM_COLOR } from '../../config/gameConfig';
  import type { DraftStep } from '../../app/setupController.svelte';

  /** Setup's single "whose turn is it" signal: it stays in view while the host scrolls the category list. */
  let { step, teamName, teamColor, progressLabel }: {
    step: DraftStep; teamName: string | undefined; teamColor: string | undefined; progressLabel: string;
  } = $props();

  const STEPS: readonly { id: Exclude<DraftStep, 'done'>; label: string }[] = [
    { id: 'categories', label: 'التصنيفات' },
    { id: 'powers', label: 'القوى الخاصة' }
  ];
  const ACTION_TEXT: Record<Exclude<DraftStep, 'done'>, string> = {
    categories: 'اختاروا تصنيفاتكم', powers: 'اختاروا قواكم الخاصة'
  };

  function stepState(id: Exclude<DraftStep, 'done'>): 'current' | 'complete' | 'upcoming' {
    if (step === 'done' || (step === 'powers' && id === 'categories')) return 'complete';
    return step === id ? 'current' : 'upcoming';
  }
</script>

<div class="draft-banner" class:draft-banner-done={step === 'done'} style:--team-color={step === 'done' ? undefined : teamColor}
  aria-live="polite">
  <ol class="draft-steps">
    {#each STEPS as draftStep, index}
      {@const state = stepState(draftStep.id)}
      <li class={`draft-step draft-step-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
        <span class="draft-step-number" aria-hidden="true">{state === 'complete' ? '✓' : index + 1}</span>{draftStep.label}
      </li>
    {/each}
  </ol>
  {#if step === 'done' || !teamName}
    <p class="draft-banner-message">اكتمل الاختيار — جاهزون لبدء التحدي</p>
  {:else}
    <p class="draft-banner-message">
      <span class="draft-team-chip" class:light-team={teamColor === LIGHT_TEAM_COLOR}>دور {teamName}</span>
      <span>{ACTION_TEXT[step]}</span>
    </p>
  {/if}
  <span class="draft-banner-progress">{progressLabel}</span>
</div>
