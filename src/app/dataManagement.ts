import { safeStorage } from '../lib/storage/safeStorage';
import { CampusCompassBackup, validateBackupFile } from '../lib/dataBackup';
import { TaskRepository } from '../lib/storage/taskRepository';
import { ProteinRepository } from '../lib/storage/proteinRepository';
import { ExpenseRepository } from '../lib/storage/expenseRepository';
import { PROTEIN_SETTINGS_KEY } from '../lib/storage/localProteinRepository';
import { EXPENSE_SETTINGS_KEY } from '../lib/storage/localExpenseRepository';
import { AssistantRepository } from '../features/assistant/storage/assistantRepository';
import { ProteinSettings } from '../features/protein/types/protein';
import { ExpenseSettings } from '../features/expenses/types/expense';
import { applyTheme, getInitialTheme, saveStoredTheme, ThemeMode } from '../lib/theme';
import { generateExampleData, isExampleItem } from '../lib/exampleData';

const EXAMPLE_SETTINGS_SNAPSHOT_KEY = 'campus_compass_example_settings_snapshot_v1';

interface ExampleSettingsSnapshot {
  hadProteinSettings: boolean;
  proteinSettings?: ProteinSettings;
  hadExpenseSettings: boolean;
  expenseSettings?: ExpenseSettings;
}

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
      applyTheme(backup.theme);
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
    applyTheme(previousTheme);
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

export interface ExampleDataParams {
  today: string;
  taskRepo: TaskRepository;
  proteinRepo: ProteinRepository;
  expenseRepo: ExpenseRepository;
  refreshTasks: () => Promise<void>;
  refreshProtein: () => Promise<void>;
  refreshExpenses: () => Promise<void>;
}

export async function loadExampleAppData(params: ExampleDataParams): Promise<void> {
  // Snapshot user's settings only if a snapshot isn't already active
  if (safeStorage.getItem(EXAMPLE_SETTINGS_SNAPSHOT_KEY) === null) {
    const hadProteinSettings = safeStorage.getItem(PROTEIN_SETTINGS_KEY) !== null;
    const hadExpenseSettings = safeStorage.getItem(EXPENSE_SETTINGS_KEY) !== null;
    const snapshot: ExampleSettingsSnapshot = {
      hadProteinSettings,
      proteinSettings: hadProteinSettings ? await params.proteinRepo.getSettings() : undefined,
      hadExpenseSettings,
      expenseSettings: hadExpenseSettings ? await params.expenseRepo.getSettings() : undefined,
    };
    safeStorage.setItem(EXAMPLE_SETTINGS_SNAPSHOT_KEY, JSON.stringify(snapshot));
  }

  const example = generateExampleData(params.today);
  for (const t of example.tasks) {
    await params.taskRepo.saveTask(t);
  }
  await params.proteinRepo.saveSettings(example.protein.settings);
  for (const p of example.protein.entries) {
    await params.proteinRepo.saveEntry(p);
  }
  await params.expenseRepo.saveSettings(example.expenses.settings);
  for (const exp of example.expenses.expenses) {
    await params.expenseRepo.saveExpense(exp);
  }
  await params.refreshTasks();
  await params.refreshProtein();
  await params.refreshExpenses();
}

export async function removeExampleAppData(params: Omit<ExampleDataParams, 'today'>): Promise<void> {
  const currentTasks = await params.taskRepo.getTasks();
  for (const t of currentTasks) {
    if (isExampleItem(t.id)) {
      await params.taskRepo.deleteTask(t.id);
    }
  }
  const currentProtein = await params.proteinRepo.getEntries();
  for (const p of currentProtein) {
    if (isExampleItem(p.id)) {
      await params.proteinRepo.deleteEntry(p.id);
    }
  }
  const currentExpenses = await params.expenseRepo.getExpenses();
  for (const e of currentExpenses) {
    if (isExampleItem(e.id)) {
      await params.expenseRepo.deleteExpense(e.id);
    }
  }

  const rawSnapshot = safeStorage.getItem(EXAMPLE_SETTINGS_SNAPSHOT_KEY);
  if (rawSnapshot !== null) {
    try {
      const snapshot = JSON.parse(rawSnapshot) as ExampleSettingsSnapshot;
      if (snapshot.hadProteinSettings && snapshot.proteinSettings) {
        await params.proteinRepo.saveSettings(snapshot.proteinSettings);
      } else {
        safeStorage.removeItem(PROTEIN_SETTINGS_KEY);
      }
      if (snapshot.hadExpenseSettings && snapshot.expenseSettings) {
        await params.expenseRepo.saveSettings(snapshot.expenseSettings);
      } else {
        safeStorage.removeItem(EXPENSE_SETTINGS_KEY);
      }
    } catch {
      // Ignore malformed snapshot
    }
    safeStorage.removeItem(EXAMPLE_SETTINGS_SNAPSHOT_KEY);
  }

  await params.refreshTasks();
  await params.refreshProtein();
  await params.refreshExpenses();
}
