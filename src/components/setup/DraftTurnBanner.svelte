<script lang="ts">
  import { scrollBehavior } from '../../services/scrolling';

  type DraftPage = 'categories' | 'powers';

  /** Whose turn it is on the categories or powers page; it stays in view while the host scrolls. The step bar above shows which page this is.
   * Kept minimal on purpose (user decision): a team-colour dot, the team name and its "x من y" count, nothing else.
   * Once the picks are done, a down arrow takes the host straight to the page's next button. */
  let { page, complete, teamName, teamColor, progressLabel, jumpTarget }: {
    page: DraftPage; complete: boolean; teamName: string | undefined; teamColor: string | undefined;
    progressLabel: string | undefined; jumpTarget: HTMLElement | undefined;
  } = $props();

  /** Short on purpose: the page's own "next" button already says where to go. */
  const DONE_TEXT: Record<DraftPage, string> = {
    categories: 'اكتمل اختيار التصنيفات',
    powers: 'اكتمل اختيار القوى'
  };
  const NEXT_BUTTON_NAME: Record<DraftPage, string> = {
    categories: 'الانتقال إلى زر التالي',
    powers: 'الانتقال إلى زر إنشاء اللعبة'
  };

  /** Scrolls all the way to the bottom of the page (user request), where the next button is, and moves focus to that
   * button so keyboard users land there too. Focus goes first: moving focus after a smooth scroll has started can cancel it. */
  function jumpToPageActions(): void {
    jumpTarget?.querySelector('button')?.focus({ preventScroll: true });
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: scrollBehavior() });
  }
</script>

<div class="draft-banner" class:draft-banner-done={complete} style:--team-color={complete ? undefined : teamColor} aria-live="polite">
  <p class="draft-banner-message">
    <span class="draft-banner-dot" aria-hidden="true"></span>
    {#if complete || !teamName}
      <span>{DONE_TEXT[page]}</span>
    {:else}
      <!-- The name stays in bright text so dark team colours remain readable; the dot and edge carry the colour. -->
      <span class="draft-banner-team">{teamName}</span>
    {/if}
  </p>
  {#if complete || !teamName}
    <button type="button" class="draft-banner-jump" aria-label={NEXT_BUTTON_NAME[page]} title={NEXT_BUTTON_NAME[page]}
      onclick={jumpToPageActions}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path d="M12 5v14M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </button>
  {:else if progressLabel}
    <span class="draft-banner-progress">{progressLabel}</span>
  {/if}
</div>
