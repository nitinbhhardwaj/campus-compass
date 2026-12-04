import { describe, it, expect, beforeEach } from 'vitest';
import { clearAllAppData } from './dataManagement';
import { taskRepository } from '../lib/storage/localTaskRepository';
import { proteinRepository } from '../lib/storage/localProteinRepository';
import { expenseRepository } from '../lib/storage/localExpenseRepository';
import { LocalAssistantRepository } from '../features/assistant/storage/localAssistantRepository';
import { safeStorage } from '../lib/storage/safeStorage';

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
});
