import { Task, TaskCategory } from '../types/task';
import { ProteinEntry, ProteinSettings, DietPreference } from '../features/protein/types/protein';
import { MAX_PROTEIN_ENTRY_GRAMS } from '../features/protein/logic/proteinLogic';
import { Expense, ExpenseCategory, ExpenseSettings } from '../features/expenses/types/expense';
import { AssistantSettings } from '../features/assistant/types/assistant';
import { ThemeMode } from './theme';

export interface CampusCompassBackup {
  version: 1;
  exportedAt: string;
  tasks: Task[];
  protein: {
    entries: ProteinEntry[];
    settings: ProteinSettings;
  };
  expenses: {
    expenses: Expense[];
    settings: ExpenseSettings;
  };
  assistant?: AssistantSettings;
  theme?: ThemeMode;
}

export interface BackupSummary {
  taskCount: number;
  proteinEntryCount: number;
  expenseCount: number;
  hasProteinSettings: boolean;
  hasExpenseSettings: boolean;
  exportedAt: string;
  clampedProteinCount?: number;
  warnings?: string[];
}

export interface ValidationSuccess {
  isValid: true;
  data: CampusCompassBackup;
  summary: BackupSummary;
}

export interface ValidationFailure {
  isValid: false;
  error: string;
}

export type BackupValidationResult = ValidationSuccess | ValidationFailure;

export const MAX_BACKUP_SIZE_BYTES = 5 * 1024 * 1024; // 5MB limit
export const MAX_ARRAY_LENGTH = 10_000;

const TASK_CATEGORIES: Set<string> = new Set(['study', 'gym', 'skincare', 'chore', 'other']);
const EXPENSE_CATEGORIES: Set<string> = new Set(['food', 'travel', 'rent', 'subscriptions', 'study', 'other']);
const DIET_PREFERENCES: Set<string> = new Set(['veg', 'egg', 'non-veg']);
const RECURRENCES: Set<string> = new Set(['none', 'daily', 'weekly']);
const THEME_MODES: Set<string> = new Set(['light', 'dark', 'system']);
const BCP47_LANGUAGE_REGEX = /^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/;

function isValidDateString(dateStr: string): boolean {
  if (typeof dateStr !== 'string') return false;
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

function containsHostilePayload(str: unknown): boolean {
  if (typeof str !== 'string') return false;
  const lower = str.toLowerCase();
  return (
    lower.includes('<script') ||
    lower.includes('</script') ||
    lower.includes('javascript:') ||
    lower.includes('onerror=') ||
    lower.includes('onload=') ||
    lower.includes('<iframe')
  );
}

/**
 * Pure function: constructs a standardized backup object.
 */
export function createBackupData(params: {
  tasks: Task[];
  proteinEntries: ProteinEntry[];
  proteinSettings: ProteinSettings;
  expenses: Expense[];
  expenseSettings: ExpenseSettings;
  assistantSettings?: AssistantSettings;
  theme?: ThemeMode;
  now?: string;
}): CampusCompassBackup {
  return {
    version: 1,
    exportedAt: params.now || new Date().toISOString(),
    tasks: params.tasks,
    protein: {
      entries: params.proteinEntries,
      settings: params.proteinSettings,
    },
    expenses: {
      expenses: params.expenses,
      settings: params.expenseSettings,
    },
    assistant: params.assistantSettings,
    theme: params.theme,
  };
}

/**
 * Pure function: validates imported backup JSON string against the schema.
 * Rejects malformed and hostile payloads.
 */
export function validateBackupFile(rawJsonString: string): BackupValidationResult {
  if (!rawJsonString || typeof rawJsonString !== 'string') {
    return { isValid: false, error: 'File content is empty or invalid.' };
  }

  const byteLength = new TextEncoder().encode(rawJsonString).length;
  if (rawJsonString.length > MAX_BACKUP_SIZE_BYTES || byteLength > MAX_BACKUP_SIZE_BYTES) {
    return { isValid: false, error: 'File size exceeds maximum allowed limit (5MB).' };
  }

  // Defend against prototype pollution in raw text
  if (
    rawJsonString.includes('__proto__') ||
    rawJsonString.includes('constructor') && rawJsonString.includes('prototype')
  ) {
    return { isValid: false, error: 'Hostile file rejected: Prototype pollution payload detected.' };
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawJsonString);
  } catch {
    return { isValid: false, error: 'Malformed JSON: Unable to parse file.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { isValid: false, error: 'Invalid backup format: Root must be an object.' };
  }

  if (parsed.version !== 1) {
    return { isValid: false, error: 'Unsupported backup version. Expected version 1.' };
  }

  if (!parsed.exportedAt || typeof parsed.exportedAt !== 'string') {
    return { isValid: false, error: 'Missing or invalid export timestamp.' };
  }

  // 1. Validate Tasks
  if (!Array.isArray(parsed.tasks)) {
    return { isValid: false, error: 'Invalid backup format: "tasks" must be an array.' };
  }
  if (parsed.tasks.length > MAX_ARRAY_LENGTH) {
    return { isValid: false, error: `Tasks array exceeds maximum allowed limit (${MAX_ARRAY_LENGTH} items).` };
  }

  const taskIds = new Set<string>();
  const validatedTasks: Task[] = [];
  for (let i = 0; i < parsed.tasks.length; i++) {
    const t = parsed.tasks[i];
    if (!t || typeof t !== 'object') {
      return { isValid: false, error: `Invalid task at index ${i}: must be an object.` };
    }
    if (typeof t.id !== 'string' || !t.id.trim()) {
      return { isValid: false, error: `Task at index ${i} has invalid id.` };
    }
    const cleanTaskId = String(t.id).trim();
    if (taskIds.has(cleanTaskId)) {
      return { isValid: false, error: `Duplicate task ID detected: "${cleanTaskId}".` };
    }
    taskIds.add(cleanTaskId);
    if (typeof t.title !== 'string' || !t.title.trim() || t.title.length > 300) {
      return { isValid: false, error: `Task at index ${i} has invalid title.` };
    }
    if (containsHostilePayload(t.title) || containsHostilePayload(t.id)) {
      return { isValid: false, error: `Hostile content detected in task "${t.id}".` };
    }
    if (!TASK_CATEGORIES.has(t.category)) {
      return { isValid: false, error: `Task "${t.title}" has unrecognized category: ${t.category}.` };
    }
    if (t.priority !== 1 && t.priority !== 2 && t.priority !== 3) {
      return { isValid: false, error: `Task "${t.title}" has invalid priority.` };
    }
    if (t.dueDate !== null && !isValidDateString(t.dueDate)) {
      return { isValid: false, error: `Task "${t.title}" has invalid due date: ${t.dueDate}.` };
    }
    if (!RECURRENCES.has(t.recurrence)) {
      return { isValid: false, error: `Task "${t.title}" has unrecognized recurrence: ${t.recurrence}.` };
    }
    if (typeof t.completed !== 'boolean') {
      return { isValid: false, error: `Task "${t.title}" has invalid completed status.` };
    }
    const completedDates = Array.isArray(t.completedDates) ? t.completedDates : [];
    for (const cd of completedDates) {
      if (!isValidDateString(cd)) {
        return { isValid: false, error: `Task "${t.title}" has invalid completed date: ${cd}.` };
      }
    }

    validatedTasks.push({
      id: String(t.id).trim(),
      title: String(t.title).trim(),
      category: t.category as TaskCategory,
      priority: t.priority as 1 | 2 | 3,
      dueDate: t.dueDate,
      recurrence: t.recurrence as 'none' | 'daily' | 'weekly',
      completed: Boolean(t.completed),
      completedDates,
      createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
    });
  }

  // 2. Validate Protein
  if (!parsed.protein || typeof parsed.protein !== 'object') {
    return { isValid: false, error: 'Invalid backup format: "protein" must be an object.' };
  }
  if (!Array.isArray(parsed.protein.entries)) {
    return { isValid: false, error: 'Invalid backup format: "protein.entries" must be an array.' };
  }
  if (parsed.protein.entries.length > MAX_ARRAY_LENGTH) {
    return { isValid: false, error: `Protein entries array exceeds maximum allowed limit (${MAX_ARRAY_LENGTH} items).` };
  }

  const proteinIds = new Set<string>();
  const validatedProteinEntries: ProteinEntry[] = [];
  let clampedProteinCount = 0;
  for (let i = 0; i < parsed.protein.entries.length; i++) {
    const e = parsed.protein.entries[i];
    if (!e || typeof e !== 'object') {
      return { isValid: false, error: `Invalid protein entry at index ${i}.` };
    }
    if (typeof e.id !== 'string' || !e.id.trim()) {
      return { isValid: false, error: `Protein entry at index ${i} has invalid id.` };
    }
    const cleanProteinId = String(e.id).trim();
    if (proteinIds.has(cleanProteinId)) {
      return { isValid: false, error: `Duplicate protein entry ID detected: "${cleanProteinId}".` };
    }
    proteinIds.add(cleanProteinId);
    if (!isValidDateString(e.date)) {
      return { isValid: false, error: `Protein entry at index ${i} has invalid date: ${e.date}.` };
    }
    if (typeof e.grams !== 'number' || !Number.isFinite(e.grams) || e.grams <= 0) {
      return {
        isValid: false,
        error: `Protein entry at index ${i} has invalid grams (must be greater than 0).`,
      };
    }
    let grams = Number(e.grams);
    if (grams > MAX_PROTEIN_ENTRY_GRAMS) {
      grams = MAX_PROTEIN_ENTRY_GRAMS;
      clampedProteinCount += 1;
    }
    if (typeof e.label !== 'string' || !e.label.trim() || e.label.length > 200) {
      return { isValid: false, error: `Protein entry at index ${i} has invalid label.` };
    }
    if (containsHostilePayload(e.label)) {
      return { isValid: false, error: `Hostile content detected in protein entry "${e.label}".` };
    }

    validatedProteinEntries.push({
      id: String(e.id).trim(),
      date: e.date,
      grams,
      label: String(e.label).trim(),
      createdAt: typeof e.createdAt === 'string' ? e.createdAt : new Date().toISOString(),
    });
  }

  // Protein settings
  const pSettings = parsed.protein.settings;
  if (!pSettings || typeof pSettings !== 'object') {
    return { isValid: false, error: 'Invalid backup format: "protein.settings" must be an object.' };
  }
  const bodyWeightKg = Number(pSettings.bodyWeightKg);
  const goalGrams = Number(pSettings.goalGrams);
  if (!Number.isFinite(bodyWeightKg) || bodyWeightKg <= 0 || bodyWeightKg > 300) {
    return { isValid: false, error: 'Invalid protein setting: bodyWeightKg must be between 1 and 300 kg.' };
  }
  if (!Number.isFinite(goalGrams) || goalGrams <= 0 || goalGrams > 500) {
    return { isValid: false, error: 'Invalid protein setting: goalGrams must be between 1 and 500 grams.' };
  }
  const dietPreference = DIET_PREFERENCES.has(pSettings.dietPreference)
    ? (pSettings.dietPreference as DietPreference)
    : 'veg';

  const validatedProteinSettings: ProteinSettings = {
    bodyWeightKg,
    goalGrams,
    dietPreference,
  };

  // 3. Validate Expenses
  if (!parsed.expenses || typeof parsed.expenses !== 'object') {
    return { isValid: false, error: 'Invalid backup format: "expenses" must be an object.' };
  }
  if (!Array.isArray(parsed.expenses.expenses)) {
    return { isValid: false, error: 'Invalid backup format: "expenses.expenses" must be an array.' };
  }
  if (parsed.expenses.expenses.length > MAX_ARRAY_LENGTH) {
    return { isValid: false, error: `Expenses array exceeds maximum allowed limit (${MAX_ARRAY_LENGTH} items).` };
  }

  const expenseIds = new Set<string>();
  const validatedExpenses: Expense[] = [];
  for (let i = 0; i < parsed.expenses.expenses.length; i++) {
    const exp = parsed.expenses.expenses[i];
    if (!exp || typeof exp !== 'object') {
      return { isValid: false, error: `Invalid expense entry at index ${i}.` };
    }
    if (typeof exp.id !== 'string' || !exp.id.trim()) {
      return { isValid: false, error: `Expense at index ${i} has invalid id.` };
    }
    const cleanExpenseId = String(exp.id).trim();
    if (expenseIds.has(cleanExpenseId)) {
      return { isValid: false, error: `Duplicate expense ID detected: "${cleanExpenseId}".` };
    }
    expenseIds.add(cleanExpenseId);
    if (!isValidDateString(exp.date)) {
      return { isValid: false, error: `Expense at index ${i} has invalid date: ${exp.date}.` };
    }
    if (
      typeof exp.amountPaise !== 'number' ||
      !Number.isInteger(exp.amountPaise) ||
      exp.amountPaise <= 0 ||
      exp.amountPaise > 100_000_000
    ) {
      return { isValid: false, error: `Expense at index ${i} has invalid paise amount.` };
    }
    if (!EXPENSE_CATEGORIES.has(exp.category)) {
      return { isValid: false, error: `Expense at index ${i} has unrecognized category: ${exp.category}.` };
    }
    if (typeof exp.note !== 'string' || !exp.note.trim() || exp.note.length > 200) {
      return { isValid: false, error: `Expense at index ${i} has invalid note.` };
    }
    if (containsHostilePayload(exp.note)) {
      return { isValid: false, error: `Hostile content detected in expense "${exp.note}".` };
    }

    validatedExpenses.push({
      id: String(exp.id).trim(),
      amountPaise: exp.amountPaise,
      category: exp.category as ExpenseCategory,
      note: String(exp.note).trim(),
      date: exp.date,
      createdAt: typeof exp.createdAt === 'string' ? exp.createdAt : new Date().toISOString(),
    });
  }

  // Expense settings
  const eSettings = parsed.expenses.settings;
  if (!eSettings || typeof eSettings !== 'object') {
    return { isValid: false, error: 'Invalid backup format: "expenses.settings" must be an object.' };
  }
  const monthlyBudgetPaise = Number(eSettings.monthlyBudgetPaise);
  if (!Number.isInteger(monthlyBudgetPaise) || monthlyBudgetPaise <= 0 || monthlyBudgetPaise > 100_000_000) {
    return { isValid: false, error: 'Invalid expense setting: monthlyBudgetPaise must be a positive integer.' };
  }

  const categoryBudgetsPaise: Record<ExpenseCategory, number> = {
    food: 0,
    travel: 0,
    rent: 0,
    subscriptions: 0,
    study: 0,
    other: 0,
  };
  if (eSettings.categoryBudgetsPaise && typeof eSettings.categoryBudgetsPaise === 'object') {
    for (const cat of EXPENSE_CATEGORIES) {
      const val = eSettings.categoryBudgetsPaise[cat];
      if (typeof val === 'number' && Number.isInteger(val) && val >= 0) {
        categoryBudgetsPaise[cat as ExpenseCategory] = val;
      }
    }
  }

  const validatedExpenseSettings: ExpenseSettings = {
    monthlyBudgetPaise,
    categoryBudgetsPaise,
  };

  // 4. Validate Assistant Settings (optional for backward compatibility)
  let validatedAssistant: AssistantSettings | undefined;
  if (parsed.assistant !== undefined) {
    const a = parsed.assistant;
    if (!a || typeof a !== 'object' || Array.isArray(a)) {
      return { isValid: false, error: 'Invalid backup format: "assistant" must be an object.' };
    }
    if (typeof a.assistantName !== 'string' || !a.assistantName.trim() || a.assistantName.trim().length > 50) {
      return { isValid: false, error: 'Invalid assistant setting: assistantName must be 1 to 50 characters.' };
    }
    if (containsHostilePayload(a.assistantName)) {
      return { isValid: false, error: 'Hostile content detected in assistant settings.' };
    }
    if (typeof a.voiceReplyEnabled !== 'boolean') {
      return { isValid: false, error: 'Invalid assistant setting: voiceReplyEnabled must be a boolean.' };
    }
    if (
      typeof a.recognitionLanguage !== 'string' ||
      !a.recognitionLanguage.trim() ||
      a.recognitionLanguage.trim().length > 32 ||
      !BCP47_LANGUAGE_REGEX.test(a.recognitionLanguage.trim())
    ) {
      return { isValid: false, error: 'Invalid assistant setting: recognitionLanguage format is invalid.' };
    }
    validatedAssistant = {
      assistantName: a.assistantName.trim(),
      voiceReplyEnabled: a.voiceReplyEnabled,
      recognitionLanguage: a.recognitionLanguage.trim(),
    };
  }

  // 5. Validate Theme (optional for backward compatibility)
  let validatedTheme: ThemeMode | undefined;
  if (parsed.theme !== undefined) {
    if (typeof parsed.theme !== 'string' || !THEME_MODES.has(parsed.theme)) {
      return { isValid: false, error: 'Invalid backup format: theme must be light, dark, or system.' };
    }
    validatedTheme = parsed.theme as ThemeMode;
  }

  const cleanData: CampusCompassBackup = {
    version: 1,
    exportedAt: parsed.exportedAt,
    tasks: validatedTasks,
    protein: {
      entries: validatedProteinEntries,
      settings: validatedProteinSettings,
    },
    expenses: {
      expenses: validatedExpenses,
      settings: validatedExpenseSettings,
    },
    assistant: validatedAssistant,
    theme: validatedTheme,
  };

  const warnings: string[] = [];
  if (clampedProteinCount > 0) {
    warnings.push(
      `${clampedProteinCount} legacy protein ${clampedProteinCount === 1 ? 'entry' : 'entries'} exceeded ${MAX_PROTEIN_ENTRY_GRAMS}g and ${clampedProteinCount === 1 ? 'was' : 'were'} clamped to ${MAX_PROTEIN_ENTRY_GRAMS}g.`
    );
  }

  return {
    isValid: true,
    data: cleanData,
    summary: {
      taskCount: validatedTasks.length,
      proteinEntryCount: validatedProteinEntries.length,
      expenseCount: validatedExpenses.length,
      hasProteinSettings: true,
      hasExpenseSettings: true,
      exportedAt: parsed.exportedAt,
      clampedProteinCount,
      warnings,
    },
  };
}

/**
 * Triggers a browser file download of the backup JSON.
 */
export function downloadBackupFile(data: CampusCompassBackup, filename?: string): void {
  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `campus-compass-backup-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
