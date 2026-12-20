<script lang="ts">
  import BackupIconButton from '../ui/BackupIconButton.svelte';

  /** Admin, history and import open only from Home; export works on every screen. */
  let { isHomeScreen, actionsDisabled, onOpenAdmin, onOpenHistory, onImportBackup, onExportBackup }: {
    isHomeScreen: boolean; actionsDisabled: boolean; onOpenAdmin: () => void; onOpenHistory: () => void;
    onImportBackup: (event: Event) => void; onExportBackup: () => void;
  } = $props();

  let importInput = $state<HTMLInputElement>();
  const homeOnlyDisabled = $derived(!isHomeScreen || actionsDisabled);
</script>

<header class="app-navbar">
  <strong class="brand">✦ تحدي المعرفة</strong>
  <nav class="navbar-actions" aria-label="أدوات التطبيق">
    <button type="button" class="navbar-icon-button" aria-label="إدارة الأسئلة" title="إدارة الأسئلة" disabled={homeOnlyDisabled} onclick={onOpenAdmin}>⚙</button>
    <BackupIconButton icon="history" label="سجل الأسئلة المستخدمة"
      hint={isHomeScreen ? 'سجل الأسئلة المستخدمة' : 'سجل الأسئلة المستخدمة — من الرئيسية فقط'} onclick={onOpenHistory} disabled={homeOnlyDisabled}/>
    <BackupIconButton icon="import" label="استيراد نسخة احتياطية"
      hint={isHomeScreen ? 'استيراد نسخة احتياطية' : 'استيراد نسخة احتياطية — من الرئيسية فقط'} onclick={() => importInput?.click()} disabled={homeOnlyDisabled}/>
    <BackupIconButton icon="export" label="تصدير نسخة احتياطية" onclick={onExportBackup} disabled={actionsDisabled}/>
  </nav>
  <input bind:this={importInput} type="file" accept=".zip,application/zip" onchange={onImportBackup} hidden aria-label="اختر ملف نسخة احتياطية"/>
</header>
