<script lang="ts">
  import { isEarlierSetupPage, SETUP_PAGES, type SetupPage } from '../../engine/setupDraft';

  /** The only "where am I" indicator of setup. Earlier pages are buttons so the host can go back; later pages open only through each page's "next" button. */
  let { current, onGo }: { current: SetupPage; onGo: (page: SetupPage) => void } = $props();

  const PAGE_LABELS: Record<SetupPage, string> = { settings: 'الإعدادات', categories: 'التصنيفات', powers: 'القوى الخاصة' };
</script>

<nav class="setup-stepper" aria-label="خطوات إعداد اللعبة">
  <ol>
    {#each SETUP_PAGES as page, index}
      {@const complete = isEarlierSetupPage(page, current)}
      <li class="setup-step" class:setup-step-current={page === current} class:setup-step-complete={complete}
        aria-current={page === current ? 'step' : undefined} tabindex="-1">
        <button type="button" class="setup-step-button" disabled={!complete} onclick={() => onGo(page)}>
          <span class="setup-step-number" aria-hidden="true">{complete ? '✓' : index + 1}</span>
          <!-- Hidden copies of every label stack under the real one, so each step is as wide as the longest label.
               Equal steps make both joining lines the same length while the middle step stays centred. -->
          <span class="setup-step-label">
            <span>{PAGE_LABELS[page]}</span>
            {#each SETUP_PAGES as sizingPage}
              <span class="setup-step-label-sizer" aria-hidden="true">{PAGE_LABELS[sizingPage]}</span>
            {/each}
          </span>
        </button>
      </li>
    {/each}
  </ol>
</nav>
