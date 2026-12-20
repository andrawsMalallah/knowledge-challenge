<script lang="ts">
  /** The gold open/close arrow shared by collapsible panels (category groups, the board's powers).
      It points down when open and toward the reading direction's start (left in RTL) when closed. */
  let { expanded }: { expanded: boolean } = $props();
</script>
<svg aria-hidden="true" class="chevron-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
  <path d={expanded ? 'm6 9 6 6 6-6' : 'm15 6-6 6 6 6'}/>
</svg>
