<script lang="ts">
  /** The open/close arrow of the collapsible category groups: down when closed, up when open. */
  let { expanded }: { expanded: boolean } = $props();
</script>
<svg aria-hidden="true" class="chevron-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
  <path d={expanded ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'}/>
</svg>
