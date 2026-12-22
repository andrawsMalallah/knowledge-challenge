<script lang="ts">
  import type { CategoryCatalog, CategoryNode } from '../../types/catalog';
  import { searchCatalog, searchTerm } from '../../services/categoryCatalog';
  import CategoryBranch from './CategoryBranch.svelte';
  let { catalog, selectedIds, usedQuestionIds, tiebreakerCount, limit, onToggle }: {
    catalog: CategoryCatalog; selectedIds: string[]; usedQuestionIds: string[];
    tiebreakerCount: number; limit: number;
    onToggle: (id: string) => void;
  } = $props();

  /** What the host typed; `search` follows it after a short pause. */
  let query=$state('');
  /** Search waits for typing to pause. */
  const SEARCH_DEBOUNCE_MS=180;
  let search=$state('');
  $effect(()=>{
    const value=query;
    const debounce=setTimeout(()=>search=value,SEARCH_DEBOUNCE_MS);
    return ()=>clearTimeout(debounce);
  });
  const nodesById=$derived(new Map(catalog.nodes.map(node=>[node.id,node])));
  const childrenByParent=$derived.by(()=>{
    const children=new Map<string,CategoryNode[]>();
    for(const node of catalog.nodes)if(node.parentId)children.set(node.parentId,[...(children.get(node.parentId) ?? []),node]);
    return children;
  });
  const results=$derived(searchCatalog(catalog,search));
  /** The matches under their category, so results use the same boxes as the full list. */
  const matchesByParent=$derived.by(()=>{
    const matches=new Map<string,CategoryNode[]>();
    for(const {node} of results)if(node.parentId)matches.set(node.parentId,[...(matches.get(node.parentId) ?? []),node]);
    return matches;
  });
  /** Unused questions left per subcategory, shown next to each name. Used IDs look like normal/<category>/<subcategory>/<n>. */
  const remainingQuestionsById=$derived.by(()=>{
    const usedCounts=new Map<string,number>();
    for(const questionId of usedQuestionIds){
      const parts=questionId.split('/');
      if(parts.length!==4 || parts[0]!=='normal')continue;
      const categoryId=`${parts[1]}/${parts[2]}`;
      usedCounts.set(categoryId,(usedCounts.get(categoryId) ?? 0)+1);
    }
    return new Map(catalog.nodes.flatMap(node=>typeof node.questionCount==='number'
      ? [[node.id,Math.max(0,node.questionCount-(usedCounts.get(node.id) ?? 0))] as const]
      : []));
  });
  const remainingTiebreakers=$derived(Math.max(0,tiebreakerCount-usedQuestionIds.filter(questionId=>questionId.startsWith('tiebreakers/')).length));
</script>
<div class="catalog-picker">
  {#if !catalog.roots.length}<p class="catalog-empty" role="status">لا توجد تصنيفات حاليًا. أضف التصنيفات الرئيسية والفرعية إلى فهرس التصنيفات لتظهر هنا.</p>{:else}
  <label class="catalog-search">البحث في التصنيفات<input type="search" bind:value={query} placeholder="ابحث عن تصنيف" autocomplete="off"/></label>
  <!-- The full list stays until enough is typed to search. -->
  {#if searchTerm(search)}
    <p role="status">نتائج البحث: <bdi>{results.length}</bdi></p>
    <!-- Each category that has a match opens by itself; a new search opens them again. -->
    {#key search}
      {#each catalog.roots.filter(id=>matchesByParent.has(id)) as id (id)}
        {@const node=nodesById.get(id)}
        {#if node}<CategoryBranch {node} childrenByParent={matchesByParent} startExpanded {selectedIds} {remainingQuestionsById} {limit} {onToggle}/>{/if}
      {/each}
    {/key}
    {#if !results.length}<p>لا توجد تصنيفات مطابقة.</p>{/if}
  {:else}
    {#each catalog.roots as id (id)}
      {@const node=nodesById.get(id)}
      {#if node}<CategoryBranch {node} {childrenByParent} {selectedIds} {remainingQuestionsById} {limit} {onToggle}/>{/if}
    {/each}
    <section class="tiebreaker-summary" aria-label={`أسئلة الجولة الفاصلة، ${remainingTiebreakers} سؤالًا متبقيًا`}>
      <div class="tiebreaker-summary-heading"><strong>أسئلة الجولة الفاصلة</strong><bdi dir="ltr" aria-hidden="true">({remainingTiebreakers})</bdi></div>
      <p>تُستخدم تلقائيًا لحسم النتيجة عند تعادل الفريقين.</p>
    </section>
  {/if}
  {/if}
</div>

<style>
  .tiebreaker-summary {
    margin-top: 18px;
    padding: 18px 14px 4px;
    border-top: 1px solid var(--color-border-strong);
  }

  .tiebreaker-summary-heading {
    display: flex;
    align-items: center;
    gap: .55rem;
    color: var(--color-text-bright);
  }

  .tiebreaker-summary-heading bdi {
    flex: none;
    color: var(--color-text-soft);
    font-variant-numeric: tabular-nums;
  }

  .tiebreaker-summary p {
    margin: 6px 0 0;
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    line-height: 1.8;
  }
</style>
