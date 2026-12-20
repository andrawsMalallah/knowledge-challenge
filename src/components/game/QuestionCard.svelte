<script lang="ts">
  import type { Snippet } from 'svelte';

  /**
   * The card shell shared by every question-flow screen: optional content above the
   * eyebrow (team badges on question screens), the eyebrow line if any, then the screen body.
   */
  let { eyebrow, extraClass, beforeEyebrow, children }: {
    eyebrow?: string; extraClass?: string; beforeEyebrow?: Snippet; children: Snippet;
  } = $props();
</script>

<section class={extraClass ? `card question ${extraClass}` : 'card question'}>
  {@render beforeEyebrow?.()}
  {#if eyebrow}<span class="eyebrow">{eyebrow}</span>{/if}
  {@render children()}
</section>
