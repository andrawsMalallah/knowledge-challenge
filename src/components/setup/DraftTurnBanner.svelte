<script lang="ts">
  import { LIGHT_TEAM_COLOR } from '../../config/gameConfig';

  type DraftPage = 'categories' | 'powers';

  /** Whose turn it is on the categories or powers page; it stays in view while the host scrolls. The step bar above shows which page this is. */
  let { page, complete, teamName, teamColor, progressLabel }: {
    page: DraftPage; complete: boolean; teamName: string | undefined; teamColor: string | undefined; progressLabel: string;
  } = $props();

  const ACTION_TEXT: Record<DraftPage, string> = {
    categories: 'اختاروا تصنيفاتكم', powers: 'اختاروا قواكم الخاصة'
  };
  /** Each page has its own "done" line: finishing the categories leads to the powers, finishing the powers to the match. */
  const DONE_TEXT: Record<DraftPage, string> = {
    categories: 'اكتمل اختيار التصنيفات — التالي: اختيار القوى',
    powers: 'اكتمل الاختيار — جاهزون لبدء التحدي'
  };
</script>

<div class="draft-banner" class:draft-banner-done={complete} style:--team-color={complete ? undefined : teamColor} aria-live="polite">
  {#if complete || !teamName}
    <p class="draft-banner-message">{DONE_TEXT[page]}</p>
  {:else}
    <p class="draft-banner-message">
      <span class="draft-team-chip" class:light-team={teamColor === LIGHT_TEAM_COLOR}>دور {teamName}</span>
      <span>{ACTION_TEXT[page]}</span>
    </p>
  {/if}
  <span class="draft-banner-progress">{progressLabel}</span>
</div>
