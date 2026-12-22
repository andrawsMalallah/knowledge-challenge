<script lang="ts">
  import { untrack } from 'svelte';
  import CategoryBranch from './CategoryBranch.svelte';
  import CategoryLeaf from './CategoryLeaf.svelte';
  import ChevronIcon from '../ui/ChevronIcon.svelte';
  import type { CategoryNode } from '../../types/catalog';
  /** A main category (expandable group) or, for leaf nodes, a selectable subcategory. */
  let { node, childrenByParent, selectedIds, remainingQuestionsById, limit, onToggle, startExpanded = false }: {
    node: CategoryNode; childrenByParent: Map<string, CategoryNode[]>; selectedIds: string[];
    remainingQuestionsById: Map<string, number>; limit: number; onToggle: (id: string) => void;
    startExpanded?: boolean;
  } = $props();
  // Only the first state: after that the host opens and closes the category.
  let expanded=$state(untrack(()=>startExpanded));
  const children=$derived(childrenByParent.get(node.id) ?? []);
</script>
{#if node.kind==='group'}
  <section class="catalog-group">
    <button type="button" class="catalog-toggle" aria-label={`${expanded?'طي':'توسيع'} ${node.name}`}
      aria-expanded={expanded} aria-describedby={`count-${node.id}`} aria-controls={`catalog-${node.id}`} onclick={()=>expanded=!expanded}>
      <bdi dir="auto">{node.name}</bdi><bdi id={`count-${node.id}`} class="subcategory-count" dir="ltr">{children.length}</bdi><ChevronIcon {expanded}/>
    </button>
    <div id={`catalog-${node.id}`} hidden={!expanded}>
      {#if expanded}
        <div class="catalog-children" class:category-options={children.every(child=>child.kind!=='group')}>
          {#each children as child (child.id)}<CategoryBranch node={child} {childrenByParent} {selectedIds} {remainingQuestionsById} {limit} {onToggle}/>{/each}
        </div>
      {/if}
    </div>
  </section>
{:else}
  <CategoryLeaf {node} {selectedIds} {remainingQuestionsById} {limit} {onToggle}/>
{/if}

<style>
  .subcategory-count {
    flex: none;
    color: var(--color-text-soft);
    font-variant-numeric: tabular-nums;
  }
</style>
