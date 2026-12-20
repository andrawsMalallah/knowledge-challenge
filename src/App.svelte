<script lang="ts">
  /**
   * App shell: creates the shared state and feature controllers (src/app/) and lays out
   * the page. Logic lives in the controllers; screens only display data and report actions.
   * Controllers register their effects in this order, which matches the original app.
   */
  import { AdminRoute } from './app/adminRoute.svelte';
  import { AppState } from './app/appState.svelte';
  import { trackBoardScroll } from './app/boardScroll.svelte';
  import { GameActions } from './app/gameActions.svelte';
  import { PreparationController } from './app/preparationController.svelte';
  import { SavedDataController } from './app/savedDataController.svelte';
  import { SetupController } from './app/setupController.svelte';
  import { TabOwnership } from './app/tabOwnership.svelte';
  import { runTimerLoop } from './app/timerLoop.svelte';
  import { UpdateController } from './app/updateController.svelte';
  import AdminLogin from './components/admin/AdminLogin.svelte';
  import AdminPanel from './components/admin/AdminPanel.svelte';
  import QuestionHistoryModal from './components/game/QuestionHistoryModal.svelte';
  import AppNavbar from './components/layout/AppNavbar.svelte';
  import ControlOverlay from './components/layout/ControlOverlay.svelte';
  import ScreenRouter from './components/layout/ScreenRouter.svelte';
  import ActionButton from './components/ui/ActionButton.svelte';
  import ConfirmationModal from './components/ui/ConfirmationModal.svelte';

  const admin = new AdminRoute();
  const app = new AppState();
  const preparation = new PreparationController(app);
  const setup = new SetupController(app, preparation);
  new UpdateController(app);
  const savedData = new SavedDataController(app);
  const tabOwnership = new TabOwnership(app);
  const actions = new GameActions(app);
  trackBoardScroll(app);
  runTimerLoop(app);

  const isOwner = $derived(app.controlState === 'owner');
  /** Navbar actions wait for saves and confirmations to finish. */
  const navbarDisabled = $derived(app.busy || !!app.pendingSave || app.confirmationPending);
</script>

<svelte:head><title>تحدي المعرفة</title></svelte:head>
{#if admin.isAdminRoute}
  {#if admin.showsPanel}
    <AdminPanel token={admin.token} initialSnapshot={admin.snapshot!} onlogout={() => admin.logout()}/>
  {:else}
    <AdminLogin onback={() => admin.logout()} onlogin={(token, snapshot) => admin.login(token, snapshot)}/>
  {/if}
{:else}
  <ConfirmationModal bind:this={app.confirmationModal}/>
  <QuestionHistoryModal bind:this={app.questionHistoryModal} count={app.usedQuestionCount}
    onReset={() => savedData.resetQuestionHistory()} onExport={() => savedData.exportQuestionHistory()}
    onImport={file => savedData.importQuestionHistory(file)} disabled={app.busy || app.confirmationPending}/>
  {#if !isOwner}
    <ControlOverlay controlState={app.controlState} takingControl={tabOwnership.takingControl} onTakeControl={() => tabOwnership.takeControl()}/>
  {/if}
  <div inert={!isOwner} aria-hidden={!isOwner}>
    <main class="container">
      <AppNavbar isHomeScreen={app.screen === 'home'} actionsDisabled={navbarDisabled}
        onOpenAdmin={() => admin.openLogin()} onOpenHistory={() => void app.questionHistoryModal?.show()}
        onImportBackup={event => savedData.importBackupFile(event)} onExportBackup={() => savedData.downloadBackup()}/>
      {#if app.error}<div class="error" role="alert">{app.error}</div>{/if}
      {#if app.pendingSave}
        <div class="error" role="alert"><p>الحفظ متوقف. أعد المحاولة قبل المتابعة.</p><ActionButton label="إعادة المحاولة" onclick={() => app.retrySave()} disabled={app.busy}/></div>
      {/if}
      {#if preparation.abortController}<ActionButton label="إلغاء التحضير" secondary onclick={() => preparation.cancelPreparation()}/>{/if}
      <div inert={app.busy || !!app.pendingSave}>
        {#if preparation.message}<div class="card" role="status">{preparation.message}</div>{/if}
        {#if app.preparationAvailable && app.screen === 'home'}
          <div class="actions">
            <ActionButton label="متابعة التحضير" onclick={() => preparation.continuePreparation()} disabled={app.busy}/>
            <ActionButton label="إلغاء التحضير" secondary onclick={() => preparation.cancelPreparation()} disabled={app.busy}/>
          </div>
        {/if}
        <ScreenRouter {app} {setup} {actions}/>
      </div>
      <footer><bdi dir="ltr">© {new Date().getFullYear()} Andraws Malallah</bdi></footer>
    </main>
  </div>
{/if}
