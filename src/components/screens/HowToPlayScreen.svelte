<script lang="ts">
  import { HOW_TO_PLAY_SECTIONS } from '../../config/howToPlay';
  import { scrollBehavior } from '../../services/scrolling';
  import ActionButton from '../ui/ActionButton.svelte';

  /** The in-game rules guide. Content lives in config/howToPlay.ts; this only lays it out. */
  let { onBack }: { onBack: () => void } = $props();

  /** Contents links scroll in place instead of changing the URL hash, which the admin route listens to. */
  function jumpTo(id: string): void {
    const heading = document.getElementById(`how-${id}-title`);
    heading?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    heading?.focus({ preventScroll: true });
  }
</script>

<section class="card how-to-play" aria-labelledby="how-to-play-title">
  <div class="how-to-play-header">
    <h1 id="how-to-play-title">كيف تلعب؟</h1>
    <ActionButton label="رجوع" secondary onclick={onBack}/>
  </div>
  <p class="how-to-play-lead">دليل سريع لقواعد التحدي. اقرأه قبل أول مباراة، أو ارجع إليه في أي وقت.</p>

  <nav class="how-to-play-contents" aria-label="محتويات الدليل">
    <ol>
      {#each HOW_TO_PLAY_SECTIONS as section}
        <li><button type="button" class="how-to-play-contents-link" onclick={() => jumpTo(section.id)}>{section.title}</button></li>
      {/each}
    </ol>
  </nav>

  {#each HOW_TO_PLAY_SECTIONS as section, index}
    <section class="how-to-play-section" aria-labelledby={`how-${section.id}-title`}>
      <h2 id={`how-${section.id}-title`} tabindex="-1"><span class="how-to-play-step" aria-hidden="true">{index + 1}</span>{section.title}</h2>
      {#each section.paragraphs as paragraph}<p>{paragraph}</p>{/each}
      {#if section.powers}
        <ul class="how-to-play-powers">
          {#each section.powers as power}
            <li class="how-to-play-power"><strong>{power.label}</strong><span>{power.rule}</span></li>
          {/each}
        </ul>
      {/if}
      {#if section.items}
        <ul class="how-to-play-items">{#each section.items as item}<li>{item}</li>{/each}</ul>
      {/if}
    </section>
  {/each}

  <div class="actions"><ActionButton label="رجوع" onclick={onBack}/></div>
</section>
