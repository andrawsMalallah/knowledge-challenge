<script lang="ts">
  import type { CategoryNode } from '../../types/catalog';
  let { node, selectedIds, remainingQuestionsById, limit, onToggle }: {
    node: CategoryNode; selectedIds: string[]; remainingQuestionsById: Map<string, number>; limit: number; onToggle: (id: string) => void;
  } = $props();
  const categoryId=$derived(node.id);
  const selected=$derived(selectedIds.includes(categoryId));
  const playable=$derived(node.kind==='topic' && node.isPlayable);
  const remaining=$derived(remainingQuestionsById.get(categoryId));
</script>
<button type="button" class="category-leaf" class:selected class:planned={!playable}
  aria-label={playable && remaining!==undefined ? `${node.name}، ${remaining} سؤالًا متبقيًا` : node.name}
  aria-pressed={selected} disabled={!playable || (!selected && selectedIds.length>=limit)}
  onclick={()=>onToggle(categoryId)}>
  <span class="category-leaf-label"><bdi dir="auto">{node.name}</bdi>{#if !playable}<small>غير متاح</small>{/if}</span>
  <!-- A picked row shows its check where the remaining count was. -->
  {#if selected}<span aria-hidden="true">✓</span>{:else if remaining!==undefined}<bdi class="question-count" dir="ltr" aria-hidden="true">{remaining}</bdi>{/if}
</button>

<style>
  .category-leaf-label {
    min-width: 0;
  }

  .question-count {
    flex: none;
    color: var(--color-text-soft);
    font-variant-numeric: tabular-nums;
  }
</style>
