<script lang="ts">
  import { tick } from 'svelte';
  import type { AppState } from '../../app/appState.svelte';
  import type { GameActions } from '../../app/gameActions.svelte';
  import type { SavedDataController } from '../../app/savedDataController.svelte';
  import type { SetupController } from '../../app/setupController.svelte';
  import type { Outcome } from '../../types/game';
  import BoardScreen from '../screens/BoardScreen.svelte';
  import CorrectionScreen from '../screens/CorrectionScreen.svelte';
  import HomeScreen from '../screens/HomeScreen.svelte';
  import HowToPlayScreen from '../screens/HowToPlayScreen.svelte';
  import PreQuestionScreen from '../screens/PreQuestionScreen.svelte';
  import QuestionScreen from '../screens/QuestionScreen.svelte';
  import ResultScreen from '../screens/ResultScreen.svelte';
  import ScoringScreen from '../screens/ScoringScreen.svelte';
  import SetupScreen from '../screens/SetupScreen.svelte';
  import TieCorrectionScreen from '../screens/TieCorrectionScreen.svelte';
  import TieIntroScreen from '../screens/TieIntroScreen.svelte';
  import TieQuestionScreen from '../screens/TieQuestionScreen.svelte';
  import TieReadyScreen from '../screens/TieReadyScreen.svelte';
  import TieScoringScreen from '../screens/TieScoringScreen.svelte';

  /** Shows the screen for `app.screen`. Screens only display data and report actions. */
  let { app, setup, actions, savedData }: {
    app: AppState; setup: SetupController; actions: GameActions; savedData: SavedDataController;
  } = $props();

  const game = $derived(app.game);
  const active = $derived(app.activeTile);
  const onMediaOpenChange = (open: boolean) => actions.handleMediaOpenChange(open);
  const onToggleTimer = () => actions.toggleTimer();
  const onSelectOutcome = (outcome: Outcome) => actions.selectOutcome(outcome);
  const onHome = () => actions.goHome();
  const onEndGame = () => actions.endGameEarly();
  const onEndAsDraw = () => actions.endTiebreakerAsDraw();
  const onUndo = () => actions.requestRegularCorrection();
  const onTieUndo = () => actions.requestTieCorrection();
  // Every new screen opens at its top, so a page scrolled halfway on the previous one doesn't show its middle.
  // The board is the exception: trackBoardScroll restores where the host left it.
  $effect(() => {
    if (app.screen === 'board') return;
    void tick().then(() => window.scrollTo(0, 0));
  });
  // The guide is reached only from Home and goes back there; it never touches the saved match.
  function openHowToPlay(): void {
    app.screen = 'how-to-play';
  }
  function leaveHowToPlay(): void {
    app.screen = 'home';
  }
</script>

{#if app.screen === 'home'}
  <HomeScreen savedSummary={app.savedSummary} savedProgress={app.savedProgress} deleteDisabled={app.busy || app.confirmationPending}
    onNewGame={() => setup.startNewSetup()} onResume={() => actions.resumeSavedGame()} onDeleteSaved={() => savedData.deleteSavedGame()}
    onHowToPlay={() => openHowToPlay()}/>
{:else if app.screen === 'how-to-play'}
  <HowToPlayScreen onBack={() => leaveHowToPlay()}/>
{:else if app.screen === 'setup'}
  <SetupScreen bind:teamAName={setup.teamAName} bind:teamBName={setup.teamBName} bind:teamAColor={setup.teamAColor}
    bind:teamBColor={setup.teamBColor} bind:tieLimit={setup.tieLimit} bind:timerEnabled={setup.timerEnabled}
    bind:freezeThreshold={setup.freezeThreshold}
    setupPage={setup.setupPage} palette={setup.palette} draftTurn={setup.draftTurn} powerTurn={setup.powerTurn}
    powerPicks={setup.powerPicks} categoryPicks={setup.categoryPicks} categoryCount={setup.categoryCount}
    selectedCategoryIds={setup.selectedCategoryIds} playableCategoryCount={setup.categories.length}
    categoriesLoading={setup.categoriesLoading} catalog={setup.catalog} usedQuestionIds={app.usedQuestionIds}
    tiebreakerCount={setup.tiebreakerCount} busy={app.busy}
    onGoToPage={page => setup.goToSetupPage(page)} onSetCategoryCount={count => setup.setCategoryCount(count)}
    onRandomizeCategories={() => setup.randomizeCategories()} onClearCategories={() => setup.clearCategories()}
    onToggleCategory={id => setup.toggleCategory(id)}
    onRandomizePowers={() => setup.randomizePowers()} onClearPowers={() => setup.clearPowers()}
    onPickPower={power => setup.pickPower(power)} onRemovePowerPick={(team, power) => setup.removePowerPick(team, power)}
    onStart={() => setup.createGame()} {onHome}/>
{:else if app.screen === 'board' && game}
  <BoardScreen {game} busy={app.busy} onResumeQuestion={() => actions.resumePendingQuestion()}
    onUsePower={(power, actor) => actions.togglePower(power, actor)} onChooseTile={id => actions.chooseTile(id)}
    {onUndo} {onHome} {onEndGame}/>
{:else if app.screen === 'prequestion' && game && active}
  <PreQuestionScreen {game} {active} busy={app.busy} onUsePower={(power, actor) => actions.togglePower(power, actor)}
    onOpenQuestion={() => actions.openQuestion()} onBackToBoard={() => actions.returnToBoardKeepingQuestion()}
    onCancelSelection={() => actions.cancelTileSelection()} {onHome} {onEndGame}/>
{:else if app.screen === 'question' && game && active}
  <QuestionScreen {game} {active} busy={app.busy} {onToggleTimer} {onMediaOpenChange} onReveal={() => actions.revealAnswer()} {onHome}/>
{:else if app.screen === 'scoring' && game && active}
  <ScoringScreen {game} {active} busy={app.busy} selectedOutcome={app.selectedOutcome} {onSelectOutcome}
    onConfirm={() => actions.confirmOutcome()}/>
{:else if app.screen === 'tie-intro' && game?.tie}
  <TieIntroScreen {game} tie={game.tie} onBegin={() => actions.beginTiebreaker()} {onEndAsDraw} {onUndo} {onHome}/>
{:else if app.screen === 'tie-ready' && game?.tie}
  <TieReadyScreen {game} tie={game.tie} onOpenNext={() => actions.openNextTieQuestion()} {onTieUndo} {onEndAsDraw} {onHome} {onUndo}/>
{:else if app.screen === 'tie-question' && game?.tie}
  <TieQuestionScreen {game} tie={game.tie} busy={app.busy} {onToggleTimer} {onMediaOpenChange}
    onReveal={() => actions.revealTieAnswer()} onBackToPreparation={() => actions.leaveTieQuestion()} {onEndAsDraw} {onUndo}/>
{:else if app.screen === 'tie-scoring' && game?.tie}
  <TieScoringScreen {game} tie={game.tie} busy={app.busy} selectedOutcome={app.selectedOutcome} {onSelectOutcome}
    onConfirm={() => actions.confirmTieOutcome()} {onEndAsDraw}/>
{:else if app.screen === 'tie-correction' && game?.tie?.correction}
  <TieCorrectionScreen {game} tie={game.tie} busy={app.busy} onSelectOutcome={outcome => actions.selectTieCorrection(outcome)}
    onConfirm={() => actions.confirmTieCorrection()} onCancel={() => actions.cancelTieCorrection()}/>
{:else if app.screen === 'result' && game}
  <ResultScreen {game} onNewGame={() => setup.startNewSetup()} onResumeEarlyDraw={() => actions.resumeEarlyDraw()} {onTieUndo} {onUndo} {onHome}/>
{:else if app.screen === 'correction' && game?.correction && game.lastRecord}
  <CorrectionScreen {game} busy={app.busy} onSelectOutcome={outcome => actions.selectCorrectionOutcome(outcome)}
    onFinish={save => actions.finishCorrection(save)}/>
{/if}
