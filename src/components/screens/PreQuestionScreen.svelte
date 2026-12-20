<script lang="ts">
  import ActionButton from '../ui/ActionButton.svelte';
  import QuestionCard from '../game/QuestionCard.svelte';
  import QuestionTeams from '../game/QuestionTeams.svelte';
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

<QuestionCard eyebrow="قبل عرض السؤال" extraClass="prequestion">
  {#snippet beforeEyebrow()}
    <QuestionTeams teams={game.teams} owner={active.owner}/>
  {/snippet}
  <h1 class="prequestion-title">
    <span>{categoryName(game, active.question.categoryId)}</span>
    <span class="points-badge"><bdi>{formatNumber(active.question.points)}</bdi> نقطة</span>
  </h1>
  {#if game.activePower}<div class="power-notice">القوة النشطة: {POWER_LABELS[game.activePower]} · {game.teams[game.activePowerTeam!].name}</div>{/if}
  {#if stealDrafted}
    <div class="power-grid">
      <button class="power-button" class:power-active={stealActive} disabled={!available(game, 'steal', stealingTeam) && !stealActive}
        aria-pressed={stealActive} onclick={() => onUsePower('steal', stealingTeam)}>خطف السؤال — {game.teams[stealingTeam].name} {stealActive ? '(إلغاء)' : ''}</button>
    </div>
  {/if}
  {#if stealActive}
    <p class="muted">تم قفل السؤال. الفريق الخاطف يجيب أولًا. إذا أخطأ وأجاب صاحب السؤال إجابة صحيحة، يحصل صاحب السؤال على قيمة السؤال مع 200 نقطة إضافية.</p>
  {/if}
  <div class="actions">
    <ActionButton label="عرض السؤال" onclick={onOpenQuestion} disabled={busy}/>
    <ActionButton label="العودة للوحة" secondary onclick={onBackToBoard}/>
    <ActionButton label="اختيار سؤال آخر" secondary onclick={onCancelSelection} disabled={busy || stealActive}/>
    <ActionButton label="الرئيسية" secondary onclick={onHome}/>
    <ActionButton label="إنهاء اللعبة" danger onclick={onEndGame}/>
  </div>
  <!-- The two ways back differ in what happens to this question, which the labels alone can't say. -->
  <p class="hint">«العودة للوحة» يُبقي هذا السؤال محجوزًا لفريقه، و«اختيار سؤال آخر» يلغيه ويعيد القوة المختارة.</p>
</QuestionCard>
