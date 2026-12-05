import { describe, it, expect, beforeEach } from 'vitest';
import { clearAllAppData, importAppData, loadExampleAppData, removeExampleAppData } from './dataManagement';
import { taskRepository } from '../lib/storage/localTaskRepository';
import { proteinRepository, DEFAULT_PROTEIN_SETTINGS } from '../lib/storage/localProteinRepository';
import { expenseRepository, DEFAULT_EXPENSE_SETTINGS } from '../lib/storage/localExpenseRepository';
import { LocalAssistantRepository } from '../features/assistant/storage/localAssistantRepository';
import { safeStorage } from '../lib/storage/safeStorage';
import { createBackupData, validateBackupFile } from '../lib/dataBackup';
import { MAX_PROTEIN_ENTRY_GRAMS, validateProteinEntryInput } from '../features/protein/logic/proteinLogic';
import { getInitialTheme, saveStoredTheme, ThemeMode } from '../lib/theme';

describe('app data management orchestration', () => {
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    mockStorage = {};
    (globalThis as unknown as { window: { localStorage: Storage } }).window = {
      localStorage: {
        getItem: (k: string) => mockStorage[k] ?? null,
        setItem: (k: string, v: string) => {
          mockStorage[k] = v;
        },
        removeItem: (k: string) => {
          delete mockStorage[k];
        },
        clear: () => {
          mockStorage = {};
        },
        key: (index: number) => Object.keys(mockStorage)[index] ?? null,
        get length() {
          return Object.keys(mockStorage).length;
        },
      } as Storage,
    };
    safeStorage.resetForTesting();
  });

  it('leaves no Campus Compass keys in localStorage after clearAllAppData and repository refresh', async () => {
    const assistantRepo = new LocalAssistantRepository();

    await taskRepository.saveTask({
      id: 'task-1',
      title: 'Read OS chapter 4',
      category: 'study',
      priority: 1,
      dueDate: '2026-12-01',
      recurrence: 'none',
      completed: false,
      createdAt: '2026-12-01T08:00:00.000Z',
    });
    await proteinRepository.saveSettings({ bodyWeightKg: 75, goalGrams: 120, dietPreference: 'egg' });
    await proteinRepository.saveEntry({
      id: 'prot-1',
      date: '2026-12-01',
      grams: 24,
      label: 'Whey',
      createdAt: '2026-12-01T09:00:00.000Z',
    });
    await expenseRepository.saveSettings({
      monthlyBudgetPaise: 1000000,
      categoryBudgetsPaise: { food: 400000 },
    });
    await expenseRepository.saveExpense({
      id: 'exp-1',
      date: '2026-12-01',
      amountPaise: 15000,
      category: 'food',
      note: 'Lunch',
      createdAt: '2026-12-01T12:00:00.000Z',
    });
    await assistantRepo.saveSettings({
      assistantName: 'Atlas',
      voiceReplyEnabled: true,
      recognitionLanguage: 'en-US',
    });
    window.localStorage.setItem('campus_compass_theme_v1', 'dark');

    expect(Object.keys(mockStorage).some((k) => k.startsWith('campus_compass_'))).toBe(true);

    let refreshedProteinGoal = 0;
    let refreshedBudget = 0;
    let refreshedAssistantName = '';
    let auxiliaryResetCalled = false;

    await clearAllAppData({
      refreshTasks: async () => {
        const tasks = await taskRepository.getTasks();
        expect(tasks).toEqual([]);
      },
      refreshProtein: async () => {
        const entries = await proteinRepository.getEntries();
        const settings = await proteinRepository.getSettings();
        expect(entries).toEqual([]);
        refreshedProteinGoal = settings.goalGrams;
      },
      refreshExpenses: async () => {
        const expenses = await expenseRepository.getExpenses();
        const settings = await expenseRepository.getSettings();
        expect(expenses).toEqual([]);
        refreshedBudget = settings.monthlyBudgetPaise;
      },
      refreshAssistant: async () => {
        const assistant = await assistantRepo.getSettings();
        refreshedAssistantName = assistant.assistantName;
      },
      resetAuxiliaryState: () => {
        auxiliaryResetCalled = true;
      },
    });

    expect(refreshedProteinGoal).toBe(112);
    expect(refreshedBudget).toBe(1500000);
    expect(refreshedAssistantName).toBe('Nova');
    expect(auxiliaryResetCalled).toBe(true);
    expect(Object.keys(mockStorage).filter((k) => k.startsWith('campus_compass_'))).toEqual([]);
  });

  it('performs full export -> clear -> import round trip restoring tasks, habits, protein, expenses, settings, assistant, and theme', async () => {
    const assistantRepo = new LocalAssistantRepository();
    const originalTasks = [
      {
        id: 't-habit-1',
        title: 'Daily DSA',
        category: 'study' as const,
        priority: 1 as const,
        dueDate: '2026-12-01',
        recurrence: 'daily' as const,
        completed: true,
        completedDates: ['2026-11-29', '2026-11-30', '2026-12-01'],
        createdAt: '2026-11-29T07:00:00.000Z',
      },
    ];
    const originalProteinSettings = {
      bodyWeightKg: 68,
      goalGrams: 115,
      dietPreference: 'non-veg' as const,
    };
    const originalProteinEntries = [
      {
        id: 'p-1',
        date: '2026-12-01',
        grams: 30,
        label: 'Chicken Breast',
        createdAt: '2026-12-01T13:00:00.000Z',
      },
    ];
    const originalExpenseSettings = {
      monthlyBudgetPaise: 1800000,
      categoryBudgetsPaise: {
        food: 650000,
        travel: 200000,
        rent: 500000,
        subscriptions: 100000,
        study: 250000,
        other: 100000,
      },
    };
    const originalExpenses = [
      {
        id: 'e-1',
        date: '2026-12-01',
        amountPaise: 25050,
        category: 'food' as const,
        note: 'Dinner bowl',
        createdAt: '2026-12-01T20:00:00.000Z',
      },
    ];
    const originalAssistant = {
      assistantName: 'Atlas',
      voiceReplyEnabled: true,
      recognitionLanguage: 'en-GB',
    };
    const originalTheme: ThemeMode = 'dark';

    const backup = createBackupData({
      tasks: originalTasks,
      proteinEntries: originalProteinEntries,
      proteinSettings: originalProteinSettings,
      expenses: originalExpenses,
      expenseSettings: originalExpenseSettings,
      assistantSettings: originalAssistant,
      theme: originalTheme,
      now: '2026-12-01T21:00:00.000Z',
    });

    const exportedJson = JSON.stringify(backup);

    // Clear storage completely first
    await clearAllAppData({
      refreshTasks: async () => {},
      refreshProtein: async () => {},
      refreshExpenses: async () => {},
    });
    expect(Object.keys(mockStorage)).toEqual([]);

    // Import exported JSON string
    let restoredTheme: ThemeMode = 'system';
    let refreshedCount = 0;

    await importAppData(exportedJson, {
      taskRepo: taskRepository,
      proteinRepo: proteinRepository,
      expenseRepo: expenseRepository,
      assistantRepo,
      refreshTasks: async () => { refreshedCount++; },
      refreshProtein: async () => { refreshedCount++; },
      refreshExpenses: async () => { refreshedCount++; },
      refreshAssistant: async () => { refreshedCount++; },
      onRestoreTheme: (t) => { restoredTheme = t; },
    });

    expect(refreshedCount).toBe(4);
    expect(await taskRepository.getTasks()).toEqual(originalTasks);
    expect(await proteinRepository.getEntries()).toEqual(originalProteinEntries);
    expect(await proteinRepository.getSettings()).toEqual(originalProteinSettings);
    expect(await expenseRepository.getExpenses()).toEqual(originalExpenses);
    expect(await expenseRepository.getSettings()).toEqual(originalExpenseSettings);
    expect(await assistantRepo.getSettings()).toEqual(originalAssistant);
    expect(restoredTheme).toBe('dark');
    expect(getInitialTheme()).toBe('dark');
  });

  it('enforces 500g cap on new entries while clamping legacy >500g entries with a notice across export -> import round trip', async () => {
    expect(validateProteinEntryInput('Huge Shake', 600).isValid).toBe(false);
    expect(MAX_PROTEIN_ENTRY_GRAMS).toBe(500);

    // Simulate a legacy >500g entry already stored in localStorage prior to the cap
    const assistantRepo = new LocalAssistantRepository();
    await proteinRepository.saveEntry({
      id: 'p-legacy-over',
      date: '2026-12-01',
      grams: 650,
      label: 'Legacy Mass Gainer',
      createdAt: '2026-12-01T10:00:00.000Z',
    });

    const exported = createBackupData({
      tasks: await taskRepository.getTasks(),
      proteinEntries: await proteinRepository.getEntries(),
      proteinSettings: await proteinRepository.getSettings(),
      expenses: await expenseRepository.getExpenses(),
      expenseSettings: await expenseRepository.getSettings(),
      assistantSettings: await assistantRepo.getSettings(),
    });
    const exportedJson = JSON.stringify(exported);

    const validation = validateBackupFile(exportedJson);
    expect(validation.isValid).toBe(true);
    if (validation.isValid) {
      expect(validation.summary.clampedProteinCount).toBe(1);
      expect(validation.summary.warnings?.[0]).toContain('clamped to 500g');
    }

    await clearAllAppData({
      refreshTasks: async () => {},
      refreshProtein: async () => {},
      refreshExpenses: async () => {},
    });

    await importAppData(exportedJson, {
      taskRepo: taskRepository,
      proteinRepo: proteinRepository,
      expenseRepo: expenseRepository,
      assistantRepo,
      refreshTasks: async () => {},
      refreshProtein: async () => {},
      refreshExpenses: async () => {},
    });

    const restoredEntries = await proteinRepository.getEntries();
    expect(restoredEntries).toHaveLength(1);
    expect(restoredEntries[0].id).toBe('p-legacy-over');
    expect(restoredEntries[0].grams).toBe(500);
  });

  it('leaves existing data completely untouched if import receives malformed JSON or invalid assistant block', async () => {
    const assistantRepo = new LocalAssistantRepository();
    await taskRepository.saveTask({
      id: 'keep-task-1',
      title: 'Existing task must stay',
      category: 'study',
      priority: 1,
      dueDate: '2026-12-01',
      recurrence: 'none',
      completed: false,
      createdAt: '2026-12-01T09:00:00.000Z',
    });
    await assistantRepo.saveSettings({
      assistantName: 'NovaKeep',
      voiceReplyEnabled: true,
      recognitionLanguage: 'en-US',
    });
    saveStoredTheme('dark');

    // Malformed JSON
    await expect(
      importAppData('{bad json', {
        taskRepo: taskRepository,
        proteinRepo: proteinRepository,
        expenseRepo: expenseRepository,
        assistantRepo,
        refreshTasks: async () => {},
        refreshProtein: async () => {},
        refreshExpenses: async () => {},
      })
    ).rejects.toThrow('Malformed JSON');

    // Invalid assistant block
    const badAssistantBackup = {
      version: 1,
      exportedAt: '2026-12-01T00:00:00.000Z',
      tasks: [],
      protein: { entries: [], settings: { bodyWeightKg: 70, goalGrams: 112, dietPreference: 'veg' } },
      expenses: { expenses: [], settings: { monthlyBudgetPaise: 1500000 } },
      assistant: { assistantName: '', voiceReplyEnabled: 'not-bool', recognitionLanguage: 'bad' },
    };

    await expect(
      importAppData(JSON.stringify(badAssistantBackup), {
        taskRepo: taskRepository,
        proteinRepo: proteinRepository,
        expenseRepo: expenseRepository,
        assistantRepo,
        refreshTasks: async () => {},
        refreshProtein: async () => {},
        refreshExpenses: async () => {},
      })
    ).rejects.toThrow();

    // Existing data remains completely untouched
    const tasks = await taskRepository.getTasks();
    expect(tasks).toHaveLength(1);
    expect(tasks[0].id).toBe('keep-task-1');
    expect(await assistantRepo.getSettings()).toEqual({
      assistantName: 'NovaKeep',
      voiceReplyEnabled: true,
      recognitionLanguage: 'en-US',
    });
    expect(getInitialTheme()).toBe('dark');
  });

  it('rolls back tasks, protein, expenses, assistant, and theme if a repository write fails mid-import', async () => {
    const assistantRepo = new LocalAssistantRepository();
    await taskRepository.saveTask({
      id: 'rollback-task',
      title: 'Before failed import',
      category: 'gym',
      priority: 2,
      dueDate: '2026-12-01',
      recurrence: 'none',
      completed: false,
      createdAt: '2026-12-01T08:00:00.000Z',
    });
    await assistantRepo.saveSettings({
      assistantName: 'SavedAssistant',
      voiceReplyEnabled: false,
      recognitionLanguage: 'en-IN',
    });
    saveStoredTheme('light');

    const incomingBackup = createBackupData({
      tasks: [],
      proteinEntries: [],
      proteinSettings: { bodyWeightKg: 60, goalGrams: 96, dietPreference: 'veg' },
      expenses: [
        {
          id: 'new-exp-fail',
          date: '2026-12-01',
          amountPaise: 1000,
          category: 'food',
          note: 'Will fail',
          createdAt: '2026-12-01T10:00:00.000Z',
        },
      ],
      expenseSettings: { monthlyBudgetPaise: 1000000, categoryBudgetsPaise: {} },
      assistantSettings: {
        assistantName: 'NewAssistant',
        voiceReplyEnabled: true,
        recognitionLanguage: 'en-US',
      },
      theme: 'dark',
    });

    const failingExpenseRepo = {
      getExpenses: () => expenseRepository.getExpenses(),
      getSettings: () => expenseRepository.getSettings(),
      saveSettings: (s: Parameters<typeof expenseRepository.saveSettings>[0]) => expenseRepository.saveSettings(s),
      deleteExpense: (id: string) => expenseRepository.deleteExpense(id),
      saveExpense: async () => {
        throw new Error('Simulated disk write failure');
      },
    };

    let rolledBackTheme: ThemeMode | null = null;
    await expect(
      importAppData(incomingBackup, {
        taskRepo: taskRepository,
        proteinRepo: proteinRepository,
        expenseRepo: failingExpenseRepo,
        assistantRepo,
        refreshTasks: async () => {},
        refreshProtein: async () => {},
        refreshExpenses: async () => {},
        onRestoreTheme: (t) => { rolledBackTheme = t; },
      })
    ).rejects.toThrow('Simulated disk write failure');

    const tasks = await taskRepository.getTasks();
    expect(tasks).toHaveLength(1);
    expect(tasks[0].id).toBe('rollback-task');
    expect(await assistantRepo.getSettings()).toEqual({
      assistantName: 'SavedAssistant',
      voiceReplyEnabled: false,
      recognitionLanguage: 'en-IN',
    });
    expect(rolledBackTheme).toBe('light');
    expect(getInitialTheme()).toBe('light');
  });

  it('restores personal settings and preserves personal items when loading then removing example data', async () => {
    const personalTask = {
      id: 'personal-task-1',
      title: 'Personal Thesis Draft',
      category: 'study' as const,
      priority: 1 as const,
      dueDate: '2026-12-01',
      recurrence: 'none' as const,
      completed: false,
      createdAt: '2026-12-01T07:00:00.000Z',
    };
    const personalProteinSettings = {
      bodyWeightKg: 82,
      goalGrams: 140,
      dietPreference: 'non-veg' as const,
    };
    const personalProteinEntry = {
      id: 'personal-prot-1',
      date: '2026-12-01',
      grams: 32,
      label: 'Personal Chicken Meal',
      createdAt: '2026-12-01T12:00:00.000Z',
    };
    const personalExpenseSettings = {
      monthlyBudgetPaise: 2500000,
      categoryBudgetsPaise: {
        food: 900000,
        travel: 300000,
        rent: 800000,
        subscriptions: 150000,
        study: 250000,
        other: 100000,
      },
    };
    const personalExpense = {
      id: 'personal-exp-1',
      date: '2026-12-01',
      amountPaise: 32000,
      category: 'food' as const,
      note: 'Personal Groceries',
      createdAt: '2026-12-01T15:00:00.000Z',
    };

    await taskRepository.saveTask(personalTask);
    await proteinRepository.saveSettings(personalProteinSettings);
    await proteinRepository.saveEntry(personalProteinEntry);
    await expenseRepository.saveSettings(personalExpenseSettings);
    await expenseRepository.saveExpense(personalExpense);

    await loadExampleAppData({
      today: '2026-12-01',
      taskRepo: taskRepository,
      proteinRepo: proteinRepository,
      expenseRepo: expenseRepository,
      refreshTasks: async () => {},
      refreshProtein: async () => {},
      refreshExpenses: async () => {},
    });

    // Loading twice should not overwrite the pre-example personal snapshot
    await loadExampleAppData({
      today: '2026-12-01',
      taskRepo: taskRepository,
      proteinRepo: proteinRepository,
      expenseRepo: expenseRepository,
      refreshTasks: async () => {},
      refreshProtein: async () => {},
      refreshExpenses: async () => {},
    });

    await removeExampleAppData({
      taskRepo: taskRepository,
      proteinRepo: proteinRepository,
      expenseRepo: expenseRepository,
      refreshTasks: async () => {},
      refreshProtein: async () => {},
      refreshExpenses: async () => {},
    });

    expect(await taskRepository.getTasks()).toEqual([personalTask]);
    expect(await proteinRepository.getEntries()).toEqual([personalProteinEntry]);
    expect(await expenseRepository.getExpenses()).toEqual([personalExpense]);
    expect(await proteinRepository.getSettings()).toEqual(personalProteinSettings);
    expect(await expenseRepository.getSettings()).toEqual(personalExpenseSettings);
  });

  it('returns to true defaults when loading then removing example data with no prior personal data', async () => {
    await loadExampleAppData({
      today: '2026-12-01',
      taskRepo: taskRepository,
      proteinRepo: proteinRepository,
      expenseRepo: expenseRepository,
      refreshTasks: async () => {},
      refreshProtein: async () => {},
      refreshExpenses: async () => {},
    });

    await removeExampleAppData({
      taskRepo: taskRepository,
      proteinRepo: proteinRepository,
      expenseRepo: expenseRepository,
      refreshTasks: async () => {},
      refreshProtein: async () => {},
      refreshExpenses: async () => {},
    });

    expect(await taskRepository.getTasks()).toEqual([]);
    expect(await proteinRepository.getEntries()).toEqual([]);
    expect(await expenseRepository.getExpenses()).toEqual([]);
    expect(await proteinRepository.getSettings()).toEqual(DEFAULT_PROTEIN_SETTINGS);
    expect(await expenseRepository.getSettings()).toEqual(DEFAULT_EXPENSE_SETTINGS);
    expect(mockStorage['campus_compass_protein_settings_v1']).toBeUndefined();
    expect(mockStorage['campus_compass_expense_settings_v1']).toBeUndefined();
    expect(mockStorage['campus_compass_example_settings_snapshot_v1']).toBeUndefined();
  });

  it('removes example settings snapshot on clearAllAppData, discards it on importAppData, and excludes it from exports', async () => {
    const assistantRepo = new LocalAssistantRepository();
    const personalProtein = { bodyWeightKg: 78, goalGrams: 130, dietPreference: 'egg' as const };
    const personalExpense = { monthlyBudgetPaise: 2100000, categoryBudgetsPaise: { food: 700000 } };

    await proteinRepository.saveSettings(personalProtein);
    await expenseRepository.saveSettings(personalExpense);

    await loadExampleAppData({
      today: '2026-12-01',
      taskRepo: taskRepository,
      proteinRepo: proteinRepository,
      expenseRepo: expenseRepository,
      refreshTasks: async () => {},
      refreshProtein: async () => {},
      refreshExpenses: async () => {},
    });

    expect(mockStorage['campus_compass_example_settings_snapshot_v1']).toBeDefined();

    // Confirm export excludes campus_compass_example_settings_snapshot_v1
    const exported = createBackupData({
      tasks: await taskRepository.getTasks(),
      proteinEntries: await proteinRepository.getEntries(),
      proteinSettings: await proteinRepository.getSettings(),
      expenses: await expenseRepository.getExpenses(),
      expenseSettings: await expenseRepository.getSettings(),
      assistantSettings: await assistantRepo.getSettings(),
    });
    const serialized = JSON.stringify(exported);
    expect(serialized).not.toContain('campus_compass_example_settings_snapshot_v1');
    expect('exampleSettingsSnapshot' in exported).toBe(false);

    // 1. clearAllAppData must remove the snapshot key
    await clearAllAppData({
      refreshTasks: async () => {},
      refreshProtein: async () => {},
      refreshExpenses: async () => {},
    });
    expect(mockStorage['campus_compass_example_settings_snapshot_v1']).toBeUndefined();

    // 2. Load example data again so snapshot exists, then importAppData with new settings
    await proteinRepository.saveSettings(personalProtein);
    await expenseRepository.saveSettings(personalExpense);
    await loadExampleAppData({
      today: '2026-12-01',
      taskRepo: taskRepository,
      proteinRepo: proteinRepository,
      expenseRepo: expenseRepository,
      refreshTasks: async () => {},
      refreshProtein: async () => {},
      refreshExpenses: async () => {},
    });
    expect(mockStorage['campus_compass_example_settings_snapshot_v1']).toBeDefined();

    const importedBackup = createBackupData({
      tasks: [
        {
          id: 'example-imported-task',
          title: 'Imported Example Task',
          category: 'study',
          priority: 1,
          dueDate: '2026-12-02',
          recurrence: 'none',
          completed: false,
          createdAt: '2026-12-01T10:00:00.000Z',
        },
      ],
      proteinEntries: [],
      proteinSettings: { bodyWeightKg: 60, goalGrams: 96, dietPreference: 'veg' },
      expenses: [],
      expenseSettings: { monthlyBudgetPaise: 900000, categoryBudgetsPaise: {} },
    });

    await importAppData(importedBackup, {
      taskRepo: taskRepository,
      proteinRepo: proteinRepository,
      expenseRepo: expenseRepository,
      assistantRepo,
      refreshTasks: async () => {},
      refreshProtein: async () => {},
      refreshExpenses: async () => {},
    });

    // Snapshot must be discarded so later removeExampleAppData cannot revert imported settings
    expect(mockStorage['campus_compass_example_settings_snapshot_v1']).toBeUndefined();

    await removeExampleAppData({
      taskRepo: taskRepository,
      proteinRepo: proteinRepository,
      expenseRepo: expenseRepository,
      refreshTasks: async () => {},
      refreshProtein: async () => {},
      refreshExpenses: async () => {},
    });

    expect(await proteinRepository.getSettings()).toEqual({
      bodyWeightKg: 60,
      goalGrams: 96,
      dietPreference: 'veg',
    });
    expect(await expenseRepository.getSettings()).toEqual({
      monthlyBudgetPaise: 900000,
      categoryBudgetsPaise: {
        food: 0,
        travel: 0,
        rent: 0,
        subscriptions: 0,
        study: 0,
        other: 0,
      },
    });
  });

  it('updates live document theme and React theme state immediately on import without reload', async () => {
    const assistantRepo = new LocalAssistantRepository();
    const classes = new Set<string>();
    const attrs: Record<string, string> = {};
    const prevDocument = (globalThis as unknown as { document?: unknown }).document;

    (globalThis as unknown as { document: unknown }).document = {
      documentElement: {
        classList: {
          add: (c: string) => classes.add(c),
          remove: (c: string) => classes.delete(c),
          contains: (c: string) => classes.has(c),
        },
        setAttribute: (k: string, v: string) => {
          attrs[k] = v;
        },
      },
    };

    try {
      let liveReactTheme: ThemeMode = 'light';
      saveStoredTheme('light');

      const darkBackup = createBackupData({
        tasks: [],
        proteinEntries: [],
        proteinSettings: { bodyWeightKg: 70, goalGrams: 112, dietPreference: 'veg' },
        expenses: [],
        expenseSettings: { monthlyBudgetPaise: 1500000, categoryBudgetsPaise: {} },
        theme: 'dark',
      });

      await importAppData(darkBackup, {
        taskRepo: taskRepository,
        proteinRepo: proteinRepository,
        expenseRepo: expenseRepository,
        assistantRepo,
        refreshTasks: async () => {},
        refreshProtein: async () => {},
        refreshExpenses: async () => {},
        onRestoreTheme: (t) => {
          liveReactTheme = t;
        },
      });

      expect(liveReactTheme).toBe('dark');
      expect(classes.has('dark')).toBe(true);
      expect(attrs['data-theme']).toBe('dark');
      expect(getInitialTheme()).toBe('dark');

      const lightBackup = createBackupData({
        tasks: [],
        proteinEntries: [],
        proteinSettings: { bodyWeightKg: 70, goalGrams: 112, dietPreference: 'veg' },
        expenses: [],
        expenseSettings: { monthlyBudgetPaise: 1500000, categoryBudgetsPaise: {} },
        theme: 'light',
      });

      await importAppData(lightBackup, {
        taskRepo: taskRepository,
        proteinRepo: proteinRepository,
        expenseRepo: expenseRepository,
        assistantRepo,
        refreshTasks: async () => {},
        refreshProtein: async () => {},
        refreshExpenses: async () => {},
        onRestoreTheme: (t) => {
          liveReactTheme = t;
        },
      });

      expect(liveReactTheme).toBe('light');
      expect(classes.has('dark')).toBe(false);
      expect(attrs['data-theme']).toBe('light');
      expect(getInitialTheme()).toBe('light');
    } finally {
      if (prevDocument === undefined) {
        delete (globalThis as unknown as { document?: unknown }).document;
      } else {
        (globalThis as unknown as { document: unknown }).document = prevDocument;
      }
    }
  });
});
