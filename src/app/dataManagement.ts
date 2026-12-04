import { safeStorage } from '../lib/storage/safeStorage';
import { CampusCompassBackup, validateBackupFile } from '../lib/dataBackup';
import { TaskRepository } from '../lib/storage/taskRepository';
import { ProteinRepository } from '../lib/storage/proteinRepository';
import { ExpenseRepository } from '../lib/storage/expenseRepository';
import { AssistantRepository } from '../features/assistant/storage/assistantRepository';
import { getInitialTheme, saveStoredTheme, ThemeMode } from '../lib/theme';

export interface ClearAllDataParams {
  refreshTasks: () => Promise<void>;
  refreshProtein: () => Promise<void>;
  refreshExpenses: () => Promise<void>;
  refreshAssistant?: () => Promise<void>;
  resetAuxiliaryState?: () => void;
}

export interface ImportAppDataParams {
  taskRepo: TaskRepository;
  proteinRepo: ProteinRepository;
  expenseRepo: ExpenseRepository;
  assistantRepo: AssistantRepository;
  refreshTasks: () => Promise<void>;
  refreshProtein: () => Promise<void>;
  refreshExpenses: () => Promise<void>;
  refreshAssistant?: () => Promise<void>;
  onRestoreTheme?: (theme: ThemeMode) => void;
}

/**
 * Clears all persisted Campus Compass data from safeStorage and window.localStorage,
 * then refreshes in-memory hooks without re-writing defaults to storage.
 */
export async function clearAllAppData(params: ClearAllDataParams): Promise<void> {
  safeStorage.clear();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.clear();
    } catch {
      // Ignore storage errors if blocked in privacy mode
    }
  }
  await params.refreshTasks();
  await params.refreshProtein();
  await params.refreshExpenses();
  if (params.refreshAssistant) {
    await params.refreshAssistant();
  }
  if (params.resetAuxiliaryState) {
    params.resetAuxiliaryState();
  }
}

function clearBothStorages(): void {
  safeStorage.clear();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.clear();
    } catch {
      // Ignore
    }
  }
}

/**
 * Validates backup input first (before mutating storage), snapshots current data,
 * replaces stored data atomically, restores assistant and theme settings,
 * and rolls back to the snapshot on any write failure.
 */
export async function importAppData(
  backupOrJson: CampusCompassBackup | string,
  params: ImportAppDataParams
): Promise<CampusCompassBackup> {
  const rawString = typeof backupOrJson === 'string' ? backupOrJson : JSON.stringify(backupOrJson);
  const validation = validateBackupFile(rawString);
  if (!validation.isValid) {
    throw new Error(validation.error);
  }
  const backup = validation.data;

  // Snapshot existing data for transactional rollback only after validation passes
  const previousTasks = await params.taskRepo.getTasks();
  const previousProteinSettings = await params.proteinRepo.getSettings();
  const previousProteinEntries = await params.proteinRepo.getEntries();
  const previousExpenseSettings = await params.expenseRepo.getSettings();
  const previousExpenses = await params.expenseRepo.getExpenses();
  const previousAssistantSettings = await params.assistantRepo.getSettings();
  const previousTheme = getInitialTheme();

  try {
    clearBothStorages();

    for (const t of backup.tasks) {
      await params.taskRepo.saveTask(t);
    }
    await params.proteinRepo.saveSettings(backup.protein.settings);
    for (const p of backup.protein.entries) {
      await params.proteinRepo.saveEntry(p);
    }
    await params.expenseRepo.saveSettings(backup.expenses.settings);
    for (const exp of backup.expenses.expenses) {
      await params.expenseRepo.saveExpense(exp);
    }
    if (backup.assistant) {
      await params.assistantRepo.saveSettings(backup.assistant);
    }
    if (backup.theme) {
      saveStoredTheme(backup.theme);
      params.onRestoreTheme?.(backup.theme);
    }

    await params.refreshTasks();
    await params.refreshProtein();
    await params.refreshExpenses();
    if (params.refreshAssistant) {
      await params.refreshAssistant();
    }

    return backup;
  } catch (err) {
    // Rollback to prior state if saving any record fails
    clearBothStorages();
    for (const t of previousTasks) await params.taskRepo.saveTask(t);
    await params.proteinRepo.saveSettings(previousProteinSettings);
    for (const p of previousProteinEntries) await params.proteinRepo.saveEntry(p);
    await params.expenseRepo.saveSettings(previousExpenseSettings);
    for (const exp of previousExpenses) await params.expenseRepo.saveExpense(exp);
    await params.assistantRepo.saveSettings(previousAssistantSettings);
    saveStoredTheme(previousTheme);
    params.onRestoreTheme?.(previousTheme);

    await params.refreshTasks();
    await params.refreshProtein();
    await params.refreshExpenses();
    if (params.refreshAssistant) {
      await params.refreshAssistant();
    }
    throw err;
  }
}
