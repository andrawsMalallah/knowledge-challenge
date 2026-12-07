<script lang="ts">
  import ActionButton from '../ActionButton.svelte';
  import { available, POWER_LABELS } from '../../engine/lifelines';
  import { opposite } from '../../engine/rules';
  import { formatNumber } from '../../services/formatting';
  import type { Power, Session, TeamId, Tile } from '../../types/game';

  let { game, active, busy, onUsePower, onOpenQuestion, onBackToBoard, onCancelSelection, onHome, onEndGame }: {
    game: Session; active: Tile; busy: boolean; onUsePower: (power: Power, actor: TeamId) => void; onOpenQuestion: () => void;
    onBackToBoard: () => void; onCancelSelection: () => void; onHome: () => void; onEndGame: () => void;
  } = $props();
  const categoryName = $derived(game.categories.find(category=>category.id===active.question.categoryId)?.name);
  const stealingTeam = $derived(opposite(game.turn));
</script>

<section class="card question">
  <span class="eyebrow">قبل عرض السؤال</span>
  <h1>{categoryName} · {formatNumber(active.question.points)}</h1>
  <p>سيتم كشف السؤال عند الضغط على الزر التالي.</p>
  <div class="power-notice">{game.activePower?`القوة النشطة: ${POWER_LABELS[game.activePower]}`:'لا توجد قوة نشطة'}</div>
  <div class="power-grid"><button class="power-button" class:power-active={game.activePower==='steal'} disabled={!available(game,'steal',stealingTeam) && game.activePower!=='steal'} onclick={()=>onUsePower('steal',stealingTeam)}>خطف السؤال — {game.teams[stealingTeam].name} {game.activePower==='steal'?'(إلغاء)':''}</button></div>
  {#if game.activePower==='steal'}<p class="muted">تم قفل السؤال. الفريق الخاطف يجيب أولًا. إذا أخطأ وأجاب صاحب السؤال إجابة صحيحة، يحصل صاحب السؤال على قيمة السؤال مع 200 نقطة إضافية.</p>{/if}
  <div class="actions">
    <ActionButton label="عرض السؤال" onclick={onOpenQuestion} disabled={busy}/>
    <ActionButton label="العودة للوحة" secondary onclick={onBackToBoard}/>
    <ActionButton label="إلغاء الاختيار" secondary onclick={onCancelSelection} disabled={busy || game.activePower==='steal'}/>
    <ActionButton label="الرئيسية" secondary onclick={onHome}/>
    <ActionButton label="إنهاء اللعبة" secondary onclick={onEndGame}/>
  </div>
</section>
