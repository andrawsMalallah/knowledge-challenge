<script lang="ts">
  import QuestionMedia from './QuestionMedia.svelte';

  /** Current questions are text only; older saved games may still carry an image. */
  let { question, onOpenChange }: {
    question: { image?: string; imageAlt?: string } | undefined; onOpenChange: (open: boolean) => void;
  } = $props();
</script>

{#if question?.image}<QuestionMedia path={question.image} alt={question.imageAlt} {onOpenChange}/>{/if}
