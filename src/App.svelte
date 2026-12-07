<script lang="ts">
  import { tick } from 'svelte';
  import AdminPanel from './components/AdminPanel.svelte';
  import AdminLogin from './components/AdminLogin.svelte';
  import type { Snapshot as AdminSnapshot } from './services/admin';
  let adminRoute = $state(window.location.hash);
  let adminToken = $state('');
  let adminSnapshot = $state.raw<AdminSnapshot>();
  function navigateAdmin(route:string) { window.location.hash=route;adminRoute=route; }
  function logoutAdmin() { adminToken='';adminSnapshot=undefined;navigateAdmin('#/'); }
  $effect(()=>{
    const update=()=>{
      let route=window.location.hash;
      if(route==='#/admin' && (!adminToken || !adminSnapshot)){
        route='#/admin/login';window.history.replaceState(null,'',route);
      }
      if(route!=='#/admin' && route!=='#/admin/login'){adminToken='';adminSnapshot=undefined;}
      adminRoute=route;
    };
    update();
    window.addEventListener('hashchange',update);
    return ()=>window.removeEventListener('hashchange',update);
  });
  import { deferredUpdateVersion, deferUpdate } from './services/appUpdates';
  import type { AppUpdate } from './services/appUpdates';
  import ActionButton from './components/ActionButton.svelte';
  import BackupIconButton from './components/BackupIconButton.svelte';
  import ConfirmationModal from './components/ConfirmationModal.svelte';
  import QuestionHistoryModal from './components/QuestionHistoryModal.svelte';
  import HomeScreen from './components/screens/HomeScreen.svelte';
  import SetupScreen from './components/screens/SetupScreen.svelte';
  import BoardScreen from './components/screens/BoardScreen.svelte';
  import PreQuestionScreen from './components/screens/PreQuestionScreen.svelte';
  import QuestionScreen from './components/screens/QuestionScreen.svelte';
  import ScoringScreen from './components/screens/ScoringScreen.svelte';
  import CorrectionScreen from './components/screens/CorrectionScreen.svelte';
  import TieIntroScreen from './components/screens/TieIntroScreen.svelte';
  import TieReadyScreen from './components/screens/TieReadyScreen.svelte';
  import TieQuestionScreen from './components/screens/TieQuestionScreen.svelte';
  import TieScoringScreen from './components/screens/TieScoringScreen.svelte';
  import TieCorrectionScreen from './components/screens/TieCorrectionScreen.svelte';
  import ResultScreen from './components/screens/ResultScreen.svelte';
  import type { ConfirmationHandle, ConfirmationOptions } from './types/confirmation';
  import type { CategoryCatalog } from './types/catalog';
  import { playableCategories } from './services/categoryCatalog';
  import { acquireGameControl, requestGameControl, releaseGameControl, hasGameControl, observeGameControl, onTransferRequest } from './services/tabControl';
  import { assignBalancedAvoiding, selectTiebreakersAvoiding, selectRandomCategoryIds } from './engine/assignment';
  import type { assignBalanced } from './engine/assignment';
  import { opposite } from './engine/rules';
  import { togglePower, selectOwnTile, cancelSelection } from './engine/lifelines';
  import type { Power } from './types/game';
  import { openSelectedQuestion, showAnswer } from './engine/lifecycle';
  import { confirmScoring, beginCorrection, cancelCorrection, setCorrectionOutcome, confirmCorrection } from './engine/correction';
  import { tickTimer } from './engine/timer';
  import { withTimerCheckpoint, pauseQuestionTimer, restorePausedSession } from './engine/timerSession';
  import { createTieState, tieQuestion, beginTie, openTieQuestion, returnToTiePreparation, revealTieAnswer, confirmTieAnswer, resumeEarlyDraw, beginTieCorrection, setTieCorrection, cancelTieCorrection, confirmTieCorrection } from './engine/tiebreaker';
  import { readSession, saveSession, saveSessionAndMarkQuestionUsed, installImportedSession, pruneUnusedMedia, readPreparation, savePreparationWithQuestionHistory, clearPreparation, deleteSavedGames, readQuestionHistory, clearQuestionHistory, mergeQuestionHistory } from './services/storage';
  import { exportBackup, parseBackup } from './services/backup';
  import { prepareGameAssets } from './services/preparation';
  import { validateImageBlob } from './services/imageValidation';
  import { loadSetupPreferences, saveSetupPreferences } from './services/settings';
  import { formatNumber } from './services/formatting';
  import type { Category, Outcome, Session, TeamId } from './types/game';
  import { loadCategoryCatalog, loadSelectedQuestions, loadTiebreakerQuestions } from './services/questionBank';
  import { parseQuestionHistory, resetQuestionPools } from './services/questionHistory.mjs';
  let categories: Category[] = $state.raw([]);
  let catalog = $state.raw<CategoryCatalog>();
  let selectedCategoryIds: string[] = $state([]);
  let categoryCount: 4 | 6 | 8 = $state(6);
  let categoriesLoading = $state(false);
  let tiebreakerCount = $state(0);
  let usedQuestionCount = $state(0);
  let usedQuestionIds: string[] = $state.raw([]);
  let draftStarter = $state<TeamId>('A');
  const draftTurn = $derived(selectedCategoryIds.length % 2 === 0 ? draftStarter : opposite(draftStarter));
  async function newSetup() {
    if (busy || pendingSave || confirmationPending || !hasGameControl()) return;
    busy=true; error='';
    try {
      await deleteSavedGames();
      clearGameState();
      teamAName='فريق التحدي'; teamBName='فريق المعرفة';
      teamAColor=palette[0]; teamBColor=palette[1];
      timerEnabled=true; tieLimit=5; categoryCount=6; selectedCategoryIds=[];
      draftStarter=Math.random()<0.5?'A':'B'; screen='setup';
      await refreshCategories();
    } catch { error='تعذر بدء لعبة جديدة. أعد المحاولة.'; }
    finally { busy=false; }
  }
  function clearGameState() {
    game=null; pendingSave=null; savedSummary=''; preparationAvailable=false;
    selectedOutcome=undefined; lastTick=0;
  }
  async function refreshCategories() {
    categoriesLoading = true;
    try {
      const [loadedCatalog,ties,history] = await Promise.all([loadCategoryCatalog(),loadTiebreakerQuestions(),readQuestionHistory()]);
      catalog = loadedCatalog;
      tiebreakerCount = ties.length;
      usedQuestionCount = history.used.length;
      usedQuestionIds = history.used;
      categories = playableCategories(catalog);
      selectedCategoryIds = selectedCategoryIds.filter(id => categories.some(category => category.id === id)).slice(0, categoryCount);
    } catch (cause) { error = cause instanceof Error ? cause.message : 'تعذر تحميل التصنيفات'; }
    finally { categoriesLoading = false; }
  }
  function selectCategory(id: string) {
    if(!categories.some(category=>category.id===id))return;
    if (selectedCategoryIds.includes(id)) selectedCategoryIds = selectedCategoryIds.filter(categoryId => categoryId !== id);
    else if (selectedCategoryIds.length < categoryCount) selectedCategoryIds = [...selectedCategoryIds, id];
  }
  function setCategoryCount(count: 4 | 6 | 8) {
    categoryCount = count;
    selectedCategoryIds = selectedCategoryIds.slice(0, count);
  }
  function randomizeCategories() {
    if (busy || categoriesLoading || pendingSave || confirmationPending || !hasGameControl()) return;
    try {
      selectedCategoryIds = selectRandomCategoryIds(categories, categoryCount);
      error = '';
    } catch (selectionError) {
      error = selectionError instanceof Error ? selectionError.message : 'تعذر اختيار التصنيفات عشوائيًا.';
    }
  }
  function clearSelectedCategories() {
    if (busy || categoriesLoading || pendingSave || confirmationPending || !hasGameControl()) return;
    selectedCategoryIds = [];
  }
  // Engine transitions replace immutable snapshots. Deep Svelte proxies cannot
  // cross structuredClone or IndexedDB transaction boundaries.
  let game: Session | null = $state.raw(null);
  let pendingSave: Session | null = $state.raw(null);
  let screen: 'home'|'setup'|'board'|'prequestion'|'question'|'scoring'|'correction'|'tie-intro'|'tie-ready'|'tie-question'|'tie-scoring'|'tie-correction'|'result' = $state('home');
  let teamAName=$state('فريق التحدي'); let teamBName=$state('فريق المعرفة');
  let timerEnabled=$state(true); let tieLimit=$state(5);
  let confirmationModal=$state<ConfirmationHandle>();
  let questionHistoryModal=$state<{show:()=>Promise<void>;dismiss:()=>void}>();
  let confirmationPending=$state(false);
  let confirmationFinished:Promise<void>=Promise.resolve();
  async function requestConfirmation(options:ConfirmationOptions,onAccept?:()=>void):Promise<boolean> {
    if(confirmationPending || pendingSave || !hasGameControl() || !confirmationModal)return false;
    confirmationPending=true;
    let finish!:()=>void;
    confirmationFinished=new Promise<void>(resolve=>{finish=resolve;});
    try {
      if(game?.timer && !game.timer.paused){
        const checkpoint=pauseQuestionTimer(game);
        game=checkpoint;lastTick=0;
        if(!await persist(checkpoint))return false;
      }
      const accepted=await confirmationModal.ask(options);
      if(!accepted || !hasGameControl())return false;
      onAccept?.();
      return true;
    } finally {confirmationPending=false;finish();}
  }
  let teamAColor=$state('#2563EB'); let teamBColor=$state('#DC2626');
  const palette=['#2563EB','#DC2626','#16A34A','#FACC15','#9333EA'];
  // LocalStorage holds only setup preferences, never the authoritative score or game.
  const restoredSetup = loadSetupPreferences();
  if (restoredSetup) {
    teamAName = restoredSetup.teamAName; teamBName = restoredSetup.teamBName;
    const restoredAColor = palette.includes(restoredSetup.teamAColor) ? restoredSetup.teamAColor : palette[0];
    teamAColor = restoredAColor;
    teamBColor = palette.includes(restoredSetup.teamBColor) && restoredSetup.teamBColor !== restoredAColor
      ? restoredSetup.teamBColor : palette.find(color=>color!==restoredAColor)!;
    timerEnabled = restoredSetup.timerEnabled; tieLimit = restoredSetup.tieLimit;
    categoryCount = restoredSetup.categoryCount; selectedCategoryIds = restoredSetup.categoryIds;
  }
  $effect(() => {
    saveSetupPreferences({ teamAName, teamBName, teamAColor,
      teamBColor, timerEnabled, tieLimit: Number(tieLimit), categoryCount,
      categoryIds: selectedCategoryIds });
  });
  let waitingUpdate=$state.raw<AppUpdate>();
  let dismissedUpdate=$state(deferredUpdateVersion());
  let promptedUpdate=$state('');
  $effect(() => {
    const handler=(event:Event)=>{waitingUpdate=(event as CustomEvent<AppUpdate>).detail;};
    window.addEventListener('trivia-update',handler);
    return ()=>window.removeEventListener('trivia-update',handler);
  });
  $effect(()=>{
    const update=waitingUpdate;
    if(!update || update.version===dismissedUpdate || update.version===promptedUpdate ||
      screen!=='home' || controlState!=='owner' || busy || pendingSave || confirmationPending || !confirmationModal)return;
    promptedUpdate=update.version;
    void applyUpdate(update);
  });
  async function applyUpdate(update:AppUpdate) {
    if(!await requestConfirmation({title:'تحديث جديد متاح',message:'يتوفر إصدار جديد من التطبيق. سيتم حفظ تقدمك ثم إعادة تحميل التطبيق.',confirmLabel:'تحديث الآن',cancelLabel:'لاحقًا'})){
      if(hasGameControl() && screen==='home' && !pendingSave){dismissedUpdate=update.version;deferUpdate(update.version);}
      else promptedUpdate='';
      return;
    }
    if(waitingUpdate?.worker!==update.worker || update.worker.state!=='installed')return;
    if(game && !await persist(pauseQuestionTimer(game))){promptedUpdate='';return;}
    navigator.serviceWorker.addEventListener('controllerchange',()=>window.location.reload(),{once:true});
    update.worker.postMessage({type:'ACTIVATE_UPDATE'});
  }
  async function handleMedia(open:boolean) {
    if(open && game?.timer && !game.timer.paused) await updateTimer(true);
  }
  let selectedOutcome: Outcome | undefined = $state(undefined);
  let lastTick = 0;
  let savingTimer = false;
  let lastCheckpoint = 0;
  let paused=$derived.by(() => game?.timer?.paused ?? true);
  let timerRunning=$derived.by(() => (screen==='question'||screen==='tie-question') && !!game?.timerEnabled && !!game?.timer && !game.timer.paused && !busy && !pendingSave && !confirmationPending);
  let controlState: 'checking'|'owner'|'read-only'|'unsupported' = $state('checking');
  let takingControl = $state(false);
  let error=$state(''); let busy=$state(false);
  let preparationMessage=$state('');
  let preparationAvailable=$state(false);
  let preparationAbort = $state.raw<AbortController>();
  async function completePreparation(next: Session) {
    preparationAbort=new AbortController();
    busy=true;
    try {
      if (import.meta.env.PROD) {
        if (!('serviceWorker' in navigator)) throw new Error('هذا المتصفح لا يدعم تجهيز اللعب دون اتصال');
        let timeout: ReturnType<typeof setTimeout>;
        try {
          await Promise.race([navigator.serviceWorker.ready,new Promise<never>((_resolve,reject)=>{
            timeout=setTimeout(()=>reject(new Error('تعذر تجهيز التطبيق دون اتصال. أعد المحاولة.')),15000);
          })]);
        } finally { clearTimeout(timeout!); }
      }
      await prepareGameAssets(next.tiles.map(tile=>tile.question),next.tie!.questions,progress=>{
        preparationMessage=`${progress.label}: ${progress.completed} / ${progress.total}`;
      },next.categories,preparationAbort.signal);
      await confirmationFinished;
      preparationAbort.signal.throwIfAborted();
      if(await persist(next)) {
        screen='board';
        await clearPreparation().catch(()=>undefined); preparationAvailable=false;
        void pruneUnusedMedia().catch(()=>undefined);
      }
    } finally { busy=false;preparationMessage='';preparationAbort=undefined; }
  }
  async function continuePreparation() {
    if(busy)return;
    try {
      const next=await readPreparation();
      if(!next)return;
      const current=await readSession();
      if(current && !await requestConfirmation({title:'استكمال التحضير',message:'هل تريد استبدال اللعبة المحفوظة بعد إكمال التحضير؟',confirmLabel:'استكمال واستبدال'}))return;
      await completePreparation(next);
    } catch(cause) {error=cause instanceof DOMException && cause.name==='AbortError'?'':cause instanceof Error?cause.message:'تعذر متابعة التحضير';}
  }
  async function cancelPreparation() {
    if(!await requestConfirmation({title:'إلغاء التحضير',message:'إلغاء التحضير مع الاحتفاظ باللعبة السابقة؟',confirmLabel:'إلغاء التحضير',cancelLabel:'متابعة التحضير'},()=>preparationAbort?.abort()))return;
    preparationAbort?.abort();
    await clearPreparation(); preparationAvailable=false;
    preparationMessage=''; screen='home';
  }
  let active=$derived.by(() => game?.tiles.find(tile=>tile.question.id===game?.activeId));
  let savedSummary=$state('');
  async function deleteSavedGame() {
    if(screen!=='home' || busy || !await requestConfirmation({title:'حذف اللعبة المحفوظة',message:'هل تريد حذف اللعبة المحفوظة وأي تحضير غير مكتمل؟ لا يمكن التراجع عن الحذف. ستبقى أسماء الفرق والإعدادات محفوظة.',confirmLabel:'حذف اللعبة'}))return;
    busy=true; error='';
    try {
      await deleteSavedGames();
      game=null; savedSummary=''; preparationAvailable=false; selectedOutcome=undefined;
    } catch { error='تعذر حذف اللعبة المحفوظة. أعد المحاولة.'; }
    finally { busy=false; }
  }
  async function resetUsedQuestionHistory() {
    if(screen!=='home' || busy || !await requestConfirmation({title:'إعادة تعيين سجل الأسئلة',message:'ستصبح الأسئلة المستخدمة متاحة من جديد في الألعاب القادمة. لا تتأثر اللعبة المحفوظة الحالية.',confirmLabel:'إعادة التعيين'}))return;
    busy=true;error='';
    try{await clearQuestionHistory();usedQuestionCount=0;usedQuestionIds=[];}
    catch{error='تعذر إعادة تعيين سجل الأسئلة. أعد المحاولة.';}
    finally{busy=false;}
  }
  async function exportQuestionHistory():Promise<void> {
    if(busy || screen!=='home' || !hasGameControl())return;
    busy=true;error='';
    try{
      const history=await readQuestionHistory();
      const url=URL.createObjectURL(new Blob([JSON.stringify(history)],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=url;link.download='trivia-used-questions.json';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch{questionHistoryModal?.dismiss();error='تعذر تصدير سجل الأسئلة المستخدمة. أعد المحاولة.';}
    finally{busy=false;}
  }
  async function importQuestionHistory(file:File):Promise<void> {
    if(busy || screen!=='home' || !hasGameControl())return;
    busy=true;error='';
    try{
      if(file.size>32*1024*1024)throw new Error('ملف سجل الأسئلة كبير جدًا.');
      let imported;
      try{imported=parseQuestionHistory(JSON.parse(await file.text()));}
      catch{throw new Error('ملف سجل الأسئلة غير صالح.');}
      if(!await requestConfirmation({title:'استيراد سجل الأسئلة',message:`سيتم دمج ${formatNumber(imported.used.length)} سؤالًا من الملف مع السجل الحالي. لن تتأثر اللعبة المحفوظة. هل تريد المتابعة؟`,confirmLabel:'دمج السجل'}))return;
      const merged=await mergeQuestionHistory(imported);
      usedQuestionCount=merged.used.length;usedQuestionIds=merged.used;
    }catch(cause){questionHistoryModal?.dismiss();error=cause instanceof Error && cause.message.startsWith('ملف سجل الأسئلة')?cause.message:'تعذر استيراد سجل الأسئلة. أعد المحاولة.';}
    finally{busy=false;}
  }
  $effect(() => {
    if(screen!=='home' || controlState!=='owner')return;
    void Promise.all([readSession(),readQuestionHistory()]).then(([saved,history])=>{
      savedSummary=saved?`${saved.teams.A.name} × ${saved.teams.B.name} · ${formatNumber(saved.tiles.filter(tile=>tile.completed).length)} / ${formatNumber(saved.tiles.length)}`:'';
      usedQuestionCount=history.used.length;
      usedQuestionIds=history.used;
    }).catch(()=>{error='تعذر قراءة اللعبة المحفوظة؛ لن يتم حذفها. استخدم إعادة المحاولة أو استورد نسخة احتياطية.';});
  });
  async function takeControl() {
    takingControl = true; error = '';
    try {
      if (!await requestGameControl()) { error = 'تعذر التحقق من التحكم باللعبة. أعد المحاولة.'; return; }
      const saved = await readSession();
      if (saved) {
        const recovered = restorePausedSession(saved);
        await saveSession(recovered);
        game = recovered;
        screen = recovered.phase as typeof screen;
      } else { game = null; screen = 'home'; }
    } catch (cause) { error = cause instanceof Error ? cause.message : 'تعذر استعادة التحكم'; }
    finally { takingControl = false; }
  }
  $effect(() => {
    const unsubscribe = observeGameControl(value => { controlState = value;
      if(value!=='owner')confirmationModal?.dismiss();
      if(value==='owner') void readPreparation().then(draft=>{preparationAvailable=!!draft;}).catch(()=>{error='تعذر قراءة تحضير اللعبة';});
    });
    const unregister = onTransferRequest(async () => {
      if (!hasGameControl()) return;
      if (busy || pendingSave || savingTimer || confirmationPending) throw new Error('انتظر اكتمال الحفظ أو التأكيد قبل نقل التحكم');
      busy = true;
      try {
      if (game) {
        const checkpoint = pauseQuestionTimer(game);
        await saveSession(checkpoint);
        game = checkpoint;
      }
      releaseGameControl();
      } finally { busy = false; }
    });
    void acquireGameControl();
    return () => { unsubscribe(); unregister(); releaseGameControl(); };
  });
  async function persist(next:Session) { busy=true; error=''; try { await saveSession(next); game=next; pendingSave=null; return true; } catch { pendingSave=pauseQuestionTimer(next); error='تعذر حفظ التقدم. الرجاء إعادة المحاولة قبل المتابعة.'; return false; } finally {busy=false;} }
  async function persistUsed(next:Session,questionId:string) { busy=true; error=''; try { const history=await saveSessionAndMarkQuestionUsed(next,questionId);usedQuestionCount=history.used.length;usedQuestionIds=history.used;game=next;pendingSave=null;return true; } catch { pendingSave=pauseQuestionTimer(next);error='تعذر حفظ السؤال في سجل الاستخدام. أعد المحاولة قبل المتابعة.';return false; } finally {busy=false;} }
  async function retrySave() {
    if (!pendingSave) return;
    if (await persist(pendingSave)) screen=game!.phase as typeof screen;
  }
  let importInput = $state<HTMLInputElement>();
  async function downloadBackup() {
    if (busy) return;
    busy = true; error = '';
    try {
      let saved: Session | undefined;
      if (game) {
        const pausedGame = pauseQuestionTimer(game);
        await saveSession(pausedGame);
        game = pausedGame;
        saved = pausedGame;
      } else saved = await readSession();
      if (!saved) throw new Error('لا توجد لعبة محفوظة للتصدير');
      const history=await readQuestionHistory();
      const blob = await exportBackup(saved,history);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = 'trivia-game-backup.zip'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { error = cause instanceof Error ? cause.message : 'تعذر تصدير النسخة الاحتياطية'; }
    finally { busy = false; }
  }
  async function uploadBackup(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || busy || screen !== 'home') return;
    busy = true; error = '';
    try {
      const imported = parseBackup(await file.arrayBuffer());
      for (const item of imported.media) await validateImageBlob(item.blob,item.source);
      let oldLabel = 'لا توجد لعبة';
      try {
        const existing = await readSession();
        if (existing) oldLabel = `${existing.teams.A.name} × ${existing.teams.B.name}`;
      } catch { oldLabel = 'الحفظ الحالي غير قابل للقراءة وسيتم استبداله فقط بموافقتك'; }
      const newLabel = `${imported.session.teams.A.name} × ${imported.session.teams.B.name}`;
      if (!await requestConfirmation({title:'استيراد نسخة احتياطية',message:`اللعبة الحالية: ${oldLabel}\nالنسخة المستوردة: ${newLabel}\nهل تريد استبدال اللعبة الحالية؟`,confirmLabel:'استيراد واستبدال'})) return;
      const restored = restorePausedSession(imported.session);
      await installImportedSession(restored, imported.media, imported.history);
      // Cleanup happens only after replacement is durable. A cleanup error
      // must never turn a successful import into an apparent failed import.
      void pruneUnusedMedia().catch(() => undefined);
      game = restored;
      const history=await readQuestionHistory();usedQuestionCount=history.used.length;usedQuestionIds=history.used;
      screen = 'home';
    } catch (cause) { error = cause instanceof Error ? cause.message : 'تعذر استيراد النسخة الاحتياطية'; }
    finally { busy = false; input.value = ''; }
  }
  async function start() {
    if (categoriesLoading || tiebreakerCount < tieLimit * 2) {
      error='بنك الأسئلة الفاصلة غير كافٍ لعدد المحاولات المحدد.';
      return;
    }
    if (selectedCategoryIds.length !== categoryCount) {
      error = `اختر ${formatNumber(categoryCount)} تصنيفات قبل بدء اللعبة`;
      return;
    }
    if(teamAColor===teamBColor){error='يجب أن يكون لكل فريق لون مختلف';return;}
    error = '';
    const chosen = categories.filter(category => selectedCategoryIds.includes(category.id));
    let tiles: ReturnType<typeof assignBalanced>;
    try {
      busy = true;
      preparationMessage = 'تحميل أسئلة التصنيفات والتحقق من صعوبتها';
      const [questionBank, pool, history] = await Promise.all([loadSelectedQuestions(chosen), loadTiebreakerQuestions(),readQuestionHistory()]);
      const usedIds=new Set(history.used);
      const normalSelection=assignBalancedAvoiding(chosen,questionBank,usedIds);
      tiles = normalSelection.tiles;
      if (pool.length < tieLimit * 2) throw new Error('أسئلة الجولة الفاصلة غير كافية');
      const tieSelection=selectTiebreakersAvoiding(pool,tieLimit*2,usedIds);
      const selectedTies=tieSelection.questions;
      const nextHistory=resetQuestionPools(history,[...normalSelection.resetIds,...tieSelection.resetIds]);
      const first = draftStarter;
      const next:Session={version:1,teams:{ A:{id:'A',name:teamAName.trim()||'فريق التحدي',color:teamAColor,score:0,used:[]},B:{id:'B',name:teamBName.trim()||'فريق المعرفة',color:teamBColor,score:0,used:[]} },categories:chosen,tiles,turn:first,timerEnabled,tieLimit,phase:'board',tie:createTieState(selectedTies,tieLimit,first)};
      const savedHistory=await savePreparationWithQuestionHistory(next,nextHistory);usedQuestionCount=savedHistory.used.length;usedQuestionIds=savedHistory.used;preparationAvailable=true;
      await completePreparation(next);
    } catch (cause) { error=cause instanceof DOMException && cause.name==='AbortError'?'':cause instanceof Error?cause.message:'تعذر تجهيز اللعبة'; }
    finally {busy=false;preparationMessage='';}
  }
  async function choose(id:string) {
    if(!game||busy) return;
    try { if(await persist(selectOwnTile({...game,boardScrollY:window.scrollY},id))) screen='prequestion'; }
    catch(cause) { error=cause instanceof Error?cause.message:'تعذر اختيار السؤال'; }
  }
  async function usePower(power: Power, actor: TeamId) {
    if(!game||busy) return;
    try { await persist(togglePower(game,power,actor)); }
    catch(cause) { error=cause instanceof Error?cause.message:'تعذر تفعيل القوة'; }
  }
  async function backToBoard() {
    if(!game||busy) return;
    try { if(await persist(cancelSelection(game))) screen='board'; }
    catch(cause) { error=cause instanceof Error?cause.message:'تعذر العودة'; }
  }
  async function openQuestion() {
    if (!game || busy) return;
    try { const next=openSelectedQuestion(game);if (await persistUsed(next,active!.question.id)) screen='question'; }
    catch { error='تعذر فتح السؤال.'; }
  }
  async function updateTimer(pause: boolean) {
    if (!game || !game.timer || !game.timerEnabled || busy) return;
    if (await persist(withTimerCheckpoint(game, { ...game.timer, paused: pause }))) lastTick=0;
  }
  /** The timer button flips between running and paused. */
  function toggleTimer() { void updateTimer(!paused); }
  async function reveal() {
    if (!game || busy) return;
    try { if (await persist(showAnswer(game))) { screen='scoring'; selectedOutcome=undefined; } }
    catch { error='لم يسمح بعد بعرض الإجابة.'; }
  }
  function selectOutcome(outcome: Outcome) { selectedOutcome=outcome; }
  async function confirm() {
    if (!game || !active || !selectedOutcome || busy) return;
    try {
      const next = confirmScoring(game, selectedOutcome);
      if (await persist(next)) {
        // The domain engine is the sole authority for progression and results.
        // Use the committed result to choose the next screen.
        screen = next.phase as typeof screen;
        selectedOutcome = undefined;
      }
    }
    catch { error='تعذر تأكيد النتيجة.'; }
  }
  async function endGameEarly() {
    if (!game || busy || !await requestConfirmation({title:'إنهاء اللعبة',message:'إنهاء اللعبة وحذف تقدمها المحفوظ؟ ستعود إلى الصفحة الرئيسية ولا يمكن متابعة هذه اللعبة.',confirmLabel:'إنهاء اللعبة'})) return;
    busy=true; error='';
    try {
      await deleteSavedGames();
      clearGameState(); screen='home';
    } catch { error='تعذر إنهاء اللعبة. أعد المحاولة.'; }
    finally { busy=false; }
  }
  async function undo() {
    if (!game || busy || !await requestConfirmation({title:'تصحيح النتيجة',message:'هل تريد التراجع عن آخر نتيجة لتصحيحها؟',confirmLabel:'فتح التصحيح'})) return;
    try { if (await persist(beginCorrection(game))) screen='correction'; }
    catch(cause) { error=cause instanceof Error?cause.message:'تعذر التراجع'; }
  }
  async function updateCorrection(outcome: Outcome) {
    if (!game || busy) return;
    try { await persist(setCorrectionOutcome(game, outcome)); }
    catch(cause) { error=cause instanceof Error?cause.message:'تعذر تغيير الإجابة'; }
  }
  async function finishCorrection(save: boolean) {
    if (!game || busy) return;
    try { const next=save?confirmCorrection(game):cancelCorrection(game); if(await persist(next))screen=next.phase as typeof screen; }
    catch(cause) { error=cause instanceof Error?cause.message:'تعذر إتمام التصحيح'; }
  }
  /** Restore both timer copies from their persisted checkpoint, never from elapsed wall time. */
  async function resume() {
    error = '';
    try {
      const saved = await readSession();
      if (!saved) return;
      const restored = restorePausedSession(saved);
      // Persist paused restoration before exposing the recovered game to the host.
      if (!await persist(restored)) return;
      screen = restored.phase as typeof screen;
    } catch {
      error = 'تعذر قراءة اللعبة المحفوظة؛ لن يتم حذفها.';
    }
  }
  async function goHome() {
    if (!game) { screen='home'; return; }
    if (game.timer && !game.timer.paused) {
      const next = pauseQuestionTimer(game);
      if (!await persist(next)) return;
    }
    screen='home';
  }
  /** Return from the board's "continue question" button to the saved question phase. */
  function resumePendingQuestion() { screen=game!.phase as typeof screen; }
  $effect(() => {
    if (screen !== 'board' || !game) return;
    const position = game.boardScrollY ?? 0;
    void tick().then(() => window.scrollTo(0,position));
  });
  $effect(() => {
    let checkpointTimer: ReturnType<typeof setTimeout>;
    const handler = () => {
      clearTimeout(checkpointTimer);
      checkpointTimer = setTimeout(() => {
        if(screen!=='board' || !game || busy || pendingSave || confirmationPending || !hasGameControl())return;
        if(Math.abs((game.boardScrollY ?? 0)-window.scrollY)<1)return;
        game={...game,boardScrollY:window.scrollY};
        void saveSession(game).catch(()=>{pendingSave=game;error='تعذر حفظ موضع اللوحة. أعد المحاولة.';});
      },250);
    };
    window.addEventListener('scroll',handler,{passive:true});
    return () => {clearTimeout(checkpointTimer);window.removeEventListener('scroll',handler);};
  });
  async function pendingBoard() {
    if (!game || busy) return;
    if (await persist(pauseQuestionTimer(game))) screen='board';
  }
  async function tieAction(change:(session:Session)=>Session) {
    if(!game||busy)return;
    try { const next=change(game); if(await persist(next)) screen=next.phase as typeof screen; }
    catch(cause) {error=cause instanceof Error?cause.message:'تعذر تحديث الجولة الفاصلة';}
  }
  async function openNextTieQuestion(){
    if(!game?.tie||busy)return;
    try{const question=tieQuestion(game.tie);if(!question)throw new Error('السؤال الفاصل غير متاح');const next=openTieQuestion(game);if(await persistUsed(next,question.id))screen=next.phase as typeof screen;}
    catch(cause){error=cause instanceof Error?cause.message:'تعذر فتح السؤال الفاصل';}
  }
  async function tieExit() { if(await requestConfirmation({title:'العودة للاستعداد',message:'العودة إلى استعداد الجولة الفاصلة مع حفظ الوقت؟',confirmLabel:'العودة للاستعداد'})) await tieAction(returnToTiePreparation); }
  async function tieEnd() { await endGameEarly(); }
  async function tieUndo() { if(await requestConfirmation({title:'تصحيح السؤال الفاصل',message:'التراجع عن آخر نتيجة فاصلة؟',confirmLabel:'فتح التصحيح'})) await tieAction(beginTieCorrection); }
  function confirmTieOutcome() {
    if(selectedOutcome)void tieAction(session=>confirmTieAnswer(session,selectedOutcome!)).then(()=>{selectedOutcome=undefined;});
  }
  function selectTieCorrection(outcome: Outcome) { void tieAction(session=>setTieCorrection(session,outcome)); }
  // One stable interval; changes to reactive game state must not restart the clock.
  // The elapsed clock is reset explicitly whenever a timer starts or is paused.
  $effect(() => {
    const interval = setInterval(() => {
      if (!hasGameControl() || !timerRunning || !game?.timer) {
        lastTick = 0;
        return;
      }
      const now = performance.now();
      if (!lastTick) { lastTick = now; return; }
      const elapsed = Math.max(0, now - lastTick);
      lastTick = now;
      const snapshot = game;
      const nextTimer = tickTimer(snapshot.timer!, elapsed, !(screen === 'tie-question' && snapshot.tie?.format === 'shootout'));
      if (nextTimer === snapshot.timer) return;
      const updated = withTimerCheckpoint(snapshot, nextTimer);
      game = updated;
      if (updated.phase !== snapshot.phase) {
        screen = updated.phase as typeof screen;
        selectedOutcome = undefined;
      }
      const phaseChanged = nextTimer.phase !== snapshot.timer!.phase;
      if (!savingTimer && (phaseChanged || nextTimer.paused || now - lastCheckpoint >= 1000)) {
        savingTimer = true;
        lastCheckpoint = now;
        void saveSession(updated).catch(() => {
          // Never keep counting down after a failed authoritative checkpoint.
          if (!game || game.phase !== updated.phase) return;
          game = pauseQuestionTimer(game);
          pendingSave = game;
          error = 'تعذر حفظ المؤقت. أعد المحاولة قبل المتابعة.';
        }).finally(() => { savingTimer = false; });
      }
    }, 200);
    return () => clearInterval(interval);
  });
  $effect(() => {
    const handler = () => {
      if (!hasGameControl() || !document.hidden || !game?.timer || game.timer.paused) return;
      const checkpoint = pauseQuestionTimer(game);
      game = checkpoint;
      lastTick = 0;
      void saveSession(checkpoint).catch(() => {
        pendingSave = checkpoint;
        error = 'تعذر حفظ المؤقت بعد إخفاء التطبيق.';
      });
    };
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  });
</script>
<svelte:head><title>تحدي المعرفة</title></svelte:head>
{#if adminRoute === '#/admin/login' || adminRoute === '#/admin'}
  {#if adminRoute === '#/admin' && adminToken && adminSnapshot}
    <AdminPanel token={adminToken} initialSnapshot={adminSnapshot} onlogout={logoutAdmin}/>
  {:else}
    <AdminLogin onback={logoutAdmin} onlogin={(token,snapshot)=>{adminToken=token;adminSnapshot=snapshot;navigateAdmin('#/admin');}}/>
  {/if}
{:else}
<ConfirmationModal bind:this={confirmationModal}/>
<QuestionHistoryModal bind:this={questionHistoryModal} count={usedQuestionCount} onReset={resetUsedQuestionHistory} onExport={exportQuestionHistory} onImport={importQuestionHistory} disabled={busy || confirmationPending}/>
{#if controlState !== 'owner'}
  <div class="control-overlay" role="alertdialog" tabindex="-1" aria-modal="true" aria-label="التحكم باللعبة">
    <div class="card control-notice">
      <h2>اللعبة مفتوحة في تبويب آخر</h2>
      <p>{controlState === 'unsupported' ? 'هذا المتصفح لا يدعم تنسيق التبويبات الآمن؛ لا يمكن تعديل اللعبة.' : controlState === 'checking' ? 'جارٍ التحقق من التبويب المتحكم…' : 'هذا التبويب للقراءة فقط حتى يتم التحقق من ملكية التحكم.'}</p>
      {#if controlState === 'read-only'}
        <button type="button" disabled={takingControl} onclick={takeControl}>{takingControl ? 'جارٍ التحقق…' : 'استلام التحكم / إعادة المحاولة'}</button>
      {/if}
    </div>
  </div>
{/if}
<div inert={controlState !== 'owner'} aria-hidden={controlState !== 'owner'}>
<main class="container">
  <header class="app-navbar">
    <strong class="brand">✦ تحدي المعرفة</strong>
    <nav class="navbar-actions" aria-label="أدوات التطبيق">
      <button type="button" class="navbar-icon-button" aria-label="إدارة الأسئلة" title="إدارة الأسئلة" disabled={screen!=='home' || busy || !!pendingSave || confirmationPending} onclick={()=>navigateAdmin('#/admin/login')}>⚙</button>
      <BackupIconButton icon="history" label="سجل الأسئلة المستخدمة" hint={screen==='home'?'سجل الأسئلة المستخدمة':'سجل الأسئلة المستخدمة — من الرئيسية فقط'} onclick={()=>void questionHistoryModal?.show()} disabled={screen!=='home' || busy || !!pendingSave || confirmationPending}/>
      <BackupIconButton icon="import" label="استيراد نسخة احتياطية" hint={screen==='home'?'استيراد نسخة احتياطية':'استيراد نسخة احتياطية — من الرئيسية فقط'} onclick={()=>importInput?.click()} disabled={screen!=='home' || busy || !!pendingSave || confirmationPending}/>
      <BackupIconButton icon="export" label="تصدير نسخة احتياطية" onclick={downloadBackup} disabled={busy || !!pendingSave || confirmationPending}/>
    </nav>
    <input bind:this={importInput} type="file" accept=".zip,application/zip" onchange={uploadBackup} hidden aria-label="اختر ملف نسخة احتياطية"/>
  </header>
  {#if error}<div class="error" role="alert">{error}</div>{/if}
  {#if pendingSave}<div class="error" role="alert"><p>الحفظ متوقف. أعد المحاولة قبل المتابعة.</p><ActionButton label="إعادة المحاولة" onclick={retrySave} disabled={busy}/></div>{/if}
  {#if preparationAbort}<ActionButton label="إلغاء التحضير" secondary onclick={cancelPreparation}/>{/if}
  <div inert={busy || !!pendingSave}>
  {#if preparationMessage}<div class="card" role="status">{preparationMessage}</div>{/if}
  {#if preparationAvailable && screen==='home'}<div class="actions"><ActionButton label="متابعة التحضير" onclick={continuePreparation} disabled={busy}/><ActionButton label="إلغاء التحضير" secondary onclick={cancelPreparation} disabled={busy}/></div>{/if}
  {#if screen==='home'}
    <HomeScreen {savedSummary} deleteDisabled={busy || confirmationPending} onNewGame={newSetup} onResume={resume} onDeleteSaved={deleteSavedGame}/>
  {:else if screen==='setup'}
    <SetupScreen bind:teamAName bind:teamBName bind:teamAColor bind:teamBColor bind:tieLimit bind:timerEnabled
      {palette} {draftTurn} {categoryCount} {selectedCategoryIds} playableCategoryCount={categories.length} {categoriesLoading} {catalog}
      {usedQuestionIds} {tiebreakerCount} {busy}
      onSetCategoryCount={setCategoryCount} onRandomize={randomizeCategories} onClearSelection={clearSelectedCategories}
      onToggleCategory={selectCategory} onStart={start} onHome={goHome}/>
  {:else if screen==='board' && game}
    <BoardScreen {game} {busy} onResumeQuestion={resumePendingQuestion} onUsePower={usePower} onChooseTile={choose} onUndo={undo} onHome={goHome} onEndGame={endGameEarly}/>
  {:else if screen==='prequestion' && game && active}
    <PreQuestionScreen {game} {active} {busy} onUsePower={usePower} onOpenQuestion={openQuestion} onBackToBoard={pendingBoard} onCancelSelection={backToBoard} onHome={goHome} onEndGame={endGameEarly}/>
  {:else if screen==='question' && game && active}
    <QuestionScreen {game} {active} {busy} onToggleTimer={toggleTimer} onMediaOpenChange={handleMedia} onReveal={reveal} onHome={goHome}/>
  {:else if screen==='scoring' && game && active}
    <ScoringScreen {game} {active} {busy} {selectedOutcome} onSelectOutcome={selectOutcome} onMediaOpenChange={handleMedia} onConfirm={confirm}/>
  {:else if screen==='tie-intro' && game?.tie}
    <TieIntroScreen {game} tie={game.tie} onBegin={()=>tieAction(beginTie)} onEndAsDraw={tieEnd} onUndo={undo}/>
  {:else if screen==='tie-ready' && game?.tie}
    <TieReadyScreen {game} tie={game.tie} onOpenNext={openNextTieQuestion} onTieUndo={tieUndo} onEndAsDraw={tieEnd} onHome={goHome} onUndo={undo}/>
  {:else if screen==='tie-question' && game?.tie}
    <TieQuestionScreen {game} tie={game.tie} {busy} onToggleTimer={toggleTimer} onMediaOpenChange={handleMedia} onReveal={()=>tieAction(revealTieAnswer)} onBackToPreparation={tieExit} onEndAsDraw={tieEnd} onUndo={undo}/>
  {:else if screen==='tie-scoring' && game?.tie}
    <TieScoringScreen {game} tie={game.tie} {busy} {selectedOutcome} onSelectOutcome={selectOutcome} onMediaOpenChange={handleMedia} onConfirm={confirmTieOutcome} onEndAsDraw={tieEnd}/>
  {:else if screen==='tie-correction' && game?.tie?.correction}
    <TieCorrectionScreen {game} tie={game.tie} {busy} onSelectOutcome={selectTieCorrection} onConfirm={()=>tieAction(confirmTieCorrection)} onCancel={()=>tieAction(cancelTieCorrection)}/>
  {:else if screen==='result' && game}
    <ResultScreen {game} onNewGame={newSetup} onResumeEarlyDraw={()=>tieAction(resumeEarlyDraw)} onTieUndo={tieUndo} onUndo={undo} onHome={goHome}/>
  {:else if screen==='correction' && game?.correction && game.lastRecord}
    <CorrectionScreen {game} {busy} onSelectOutcome={updateCorrection} onFinish={finishCorrection}/>
  {/if}
  </div>
  <footer>تحدي المعرفة · كل سؤال فرصة للفوز</footer>
</main>
</div>

{/if}
