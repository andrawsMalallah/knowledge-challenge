<script lang="ts">
  import ActionButton from '../ui/ActionButton.svelte';
  import QuestionCard from '../game/QuestionCard.svelte';
  import { available, POWER_LABELS, teamPowers } from '../../engine/lifelines';
  import { opposite } from '../../engine/rules';
  import { categoryName } from '../../engine/sessionQueries';
  import { formatNumber } from '../../services/formatting';
  import type { Power, Session, TeamId, Tile } from '../../types/game';

  let { game, active, busy, onUsePower, onOpenQuestion, onBackToBoard, onCancelSelection, onHome, onEndGame }: {
    game: Session; active: Tile; busy: boolean; onUsePower: (power: Power, actor: TeamId) => void; onOpenQuestion: () => void;
    onBackToBoard: () => void; onCancelSelection: () => void; onHome: () => void; onEndGame: () => void;
  } = $props();

  const stealingTeam = $derived(opposite(game.turn));
  const stealActive = $derived(game.activePower === 'steal');
  /** Steal is offered only to a team that drafted it. */
  const stealDrafted = $derived(teamPowers(game.teams[stealingTeam]).includes('steal'));
</script>

<QuestionCard eyebrow="قبل عرض السؤال">
  <h1>{categoryName(game, active.question.categoryId)} · {formatNumber(active.question.points)}</h1>
  <p>سيتم كشف السؤال عند الضغط على الزر التالي.</p>
  <div class="power-notice">{game.activePower ? `القوة النشطة: ${POWER_LABELS[game.activePower]}` : 'لا توجد قوة نشطة'}</div>
  {#if stealDrafted}
    <div class="power-grid">
      <button class="power-button" class:power-active={stealActive} disabled={!available(game, 'steal', stealingTeam) && !stealActive}
        onclick={() => onUsePower('steal', stealingTeam)}>خطف السؤال — {game.teams[stealingTeam].name} {stealActive ? '(إلغاء)' : ''}</button>
    </div>
  {/if}
  {#if stealActive}
    <p class="muted">تم قفل السؤال. الفريق الخاطف يجيب أولًا. إذا أخطأ وأجاب صاحب السؤال إجابة صحيحة، يحصل صاحب السؤال على قيمة السؤال مع 200 نقطة إضافية.</p>
  {/if}
  <div class="actions">
    <ActionButton label="عرض السؤال" onclick={onOpenQuestion} disabled={busy}/>
    <ActionButton label="العودة للوحة" secondary onclick={onBackToBoard}/>
    <ActionButton label="إلغاء الاختيار" secondary onclick={onCancelSelection} disabled={busy || stealActive}/>
    <ActionButton label="الرئيسية" secondary onclick={onHome}/>
    <ActionButton label="إنهاء اللعبة" danger onclick={onEndGame}/>
  </div>
</QuestionCard>
