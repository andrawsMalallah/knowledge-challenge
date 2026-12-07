<script lang="ts">
  import ActionButton from '../ActionButton.svelte';
  import { available, POWER_LABELS } from '../../engine/lifelines';
  import { formatNumber } from '../../services/formatting';
  import type { Power, Session, TeamId } from '../../types/game';

  let { game, busy, onResumeQuestion, onUsePower, onChooseTile, onUndo, onHome, onEndGame }: {
    game: Session; busy: boolean; onResumeQuestion: () => void; onUsePower: (power: Power, actor: TeamId) => void;
    onChooseTile: (questionId: string) => void; onUndo: () => void; onHome: () => void; onEndGame: () => void;
  } = $props();
  const turnTeam = $derived(game.teams[game.turn]);
</script>

{#if game.activeId}<div class="pending-question"><ActionButton label="متابعة السؤال" onclick={onResumeQuestion}/></div>{/if}
<div class="scoreboard">
  <div style:--team-color={game.teams.A.color} class="team"><span>{game.teams.A.name}</span><strong>{formatNumber(game.teams.A.score)}</strong></div>
  <div style:--team-color={game.teams.B.color} class="team"><span>{game.teams.B.name}</span><strong>{formatNumber(game.teams.B.score)}</strong></div>
</div>
<div class="turn card">دور الاختيار: <strong style:color={turnTeam.color}>{turnTeam.name}</strong></div>
<details class="card powers"><summary>القوى الخاصة</summary><div class="power-grid">
  {#each ['risk','gift'] as power}
    {@const powerCode = power as Power}
    <button class:power-active={game.activePower===powerCode} class="power-button" disabled={!available(game,powerCode,game.turn)&&!(game.activePower===powerCode&&game.activePowerTeam===game.turn)} onclick={()=>onUsePower(powerCode,game.turn)}>{POWER_LABELS[powerCode]} {game.teams[game.turn].used.includes(powerCode)?'✓ مستخدمة':game.activePower===powerCode?'— إلغاء':''}</button>
  {/each}
</div>{#if game.activePower==='gift'}<p class="power-notice">تم منح الفريق الآخر 200 نقطة مؤقتًا. اختر سؤالًا بقيمة 600 فقط.</p>{/if}</details>
<div class="board">
  {#each game.categories as category}
    <section class="category card">
      <div class="category-banner" style:background-image={category.image?`linear-gradient(#12131688,#121316cc),url('${category.image}')`:undefined}><h2>{category.name}</h2></div>
      <div class="tile-labels"><span>{game.teams.A.name}</span><span>{game.teams.B.name}</span></div>
      <div class="tiles">
        {#each [200,400,600] as points}
          {#each ['A','B'] as owner}
            {@const tile=game.tiles.find(candidate=>candidate.question.categoryId===category.id && candidate.question.points===points && candidate.owner===owner)}
            <button class:completed={tile?.completed} class:current={game.turn===owner} class="tile" class:light-team={game.teams[owner as TeamId].color==='#FACC15'} style:--tile-color={game.teams[owner as TeamId].color} disabled={busy||!!game.activeId||!tile||tile.completed||owner!==game.turn||(game.activePower==='gift' && points!==600)} onclick={()=>tile&&onChooseTile(tile.question.id)}>{tile?.completed?'✓':formatNumber(points)}</button>
          {/each}
        {/each}
      </div>
    </section>
  {/each}
</div>
<div class="actions">
  {#if game.lastRecord}<ActionButton label="تراجع عن آخر نتيجة" secondary onclick={onUndo} disabled={busy}/>{/if}
  <ActionButton label="الرئيسية" secondary onclick={onHome}/>
  <ActionButton label="إنهاء اللعبة" secondary onclick={onEndGame}/>
</div>
