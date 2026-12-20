<script lang="ts">
  /** `danger` marks actions that delete the match for good, so they never look like the gray navigation buttons beside them. */
  let { label, onclick, disabled=false, secondary=false, danger=false }:
    { label:string; onclick:()=>void; disabled?:boolean; secondary?:boolean; danger?:boolean } = $props();
</script>
<button class:secondary class:danger disabled={disabled} {onclick}>{label}</button>
