<script lang="ts">
  import type { CategoryCatalog, CategoryNode } from '../../types/catalog';
  import { searchCatalog } from '../../services/categoryCatalog';
  import CategoryBranch from './CategoryBranch.svelte';
  import CategoryLeaf from './CategoryLeaf.svelte';
  let { catalog, selectedIds, categoryColors = {}, usedQuestionIds, tiebreakerCount, limit, onToggle }: {
    catalog: CategoryCatalog; selectedIds: string[]; categoryColors?: Record<string, string>; usedQuestionIds: string[];
    tiebreakerCount: number; limit: number;
    onToggle: (id: string) => void;
  } = $props();

  /** What the host typed; `search` follows it after a short pause. */
  let query=$state('');
  /** Search waits for typing to pause, then shows results in pages of this size. */
  const SEARCH_DEBOUNCE_MS=180;
  const RESULTS_PAGE_SIZE=40;
  let search=$state('');
  let visibleCount=$state(RESULTS_PAGE_SIZE);
  $effect(()=>{
    const value=query;
    const debounce=setTimeout(()=>{search=value;visibleCount=RESULTS_PAGE_SIZE;},SEARCH_DEBOUNCE_MS);
    return ()=>clearTimeout(debounce);
  });
  const nodesById=$derived(new Map(catalog.nodes.map(node=>[node.id,node])));
  const childrenByParent=$derived.by(()=>{
    const children=new Map<string,CategoryNode[]>();
    for(const node of catalog.nodes)if(node.parentId)children.set(node.parentId,[...(children.get(node.parentId) ?? []),node]);
    return children;
  });
  const results=$derived(searchCatalog(catalog,search));
  const selected=$derived(catalog.nodes.filter(node=>node.kind==='topic' && node.isPlayable && selectedIds.includes(node.id)));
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
  <p class="muted">وسّع الأقسام لاستكشاف التصنيفات، أو ابحث عن تصنيفك المفضل.</p>
  {#if selected.length}
    <div class="selected-categories" aria-label="التصنيفات المحددة">
      {#each selected as node (node.id)}<button type="button" class="secondary" class:team-picked={!!categoryColors[node.id]}
        style:--team-color={categoryColors[node.id]} aria-label={`إزالة ${node.name}`} onclick={()=>onToggle(node.id)}><bdi dir="auto">{node.name}</bdi> ×</button>{/each}
    </div>
  {/if}
  {#if search.trim()}
    <p role="status">نتائج البحث: <bdi>{results.length}</bdi></p>
    <div class="catalog-results category-options">
      {#each results.slice(0,visibleCount) as result (result.node.id)}
        <div class="catalog-search-result"><p class="catalog-breadcrumb">{#each result.path as label}<bdi dir="auto">{label}</bdi><span aria-hidden="true"> / </span>{/each}</p><CategoryLeaf node={result.node} {selectedIds} {remainingQuestionsById} {limit} {onToggle}/></div>
      {/each}
    </div>
    {#if !results.length}<p>لا توجد تصنيفات مطابقة.</p>{/if}
    {#if results.length>visibleCount}<button type="button" class="secondary" onclick={()=>visibleCount+=RESULTS_PAGE_SIZE}>عرض المزيد</button>{/if}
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
    color: #b0b0bb;
    font-size: .85rem;
    line-height: 1.8;
  }
</style>
