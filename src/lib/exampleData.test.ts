import { describe, it, expect } from 'vitest';
import {
  generateExampleData,
  isExampleItem,
  filterOutExampleItems,
  hasAnyExampleData,
} from './exampleData';

describe('exampleData generator and helpers', () => {
  const today = '2026-11-28';
  const data = generateExampleData(today);

  it('generates 4 courses across the week', () => {
    expect(data.tasks.length).toBe(4);
    for (const task of data.tasks) {
      expect(task.category).toBe('study');
      expect(isExampleItem(task.id)).toBe(true);
      expect(task.dueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('sets a 90g protein goal with 3 logged entries for today', () => {
    expect(data.protein.settings.goalGrams).toBe(90);
    expect(data.protein.entries.length).toBe(3);
    for (const entry of data.protein.entries) {
      expect(entry.date).toBe(today);
      expect(entry.grams).toBeGreaterThan(0);
      expect(isExampleItem(entry.id)).toBe(true);
    }
  });

  it('sets a monthly budget with 4 categories and 6 expenses', () => {
    expect(data.expenses.settings.monthlyBudgetPaise).toBe(1200000);
    expect(Object.keys(data.expenses.settings.categoryBudgetsPaise || {}).length).toBeGreaterThanOrEqual(4);
    expect(data.expenses.expenses.length).toBe(6);
    for (const expense of data.expenses.expenses) {
      expect(isExampleItem(expense.id)).toBe(true);
      expect(expense.amountPaise).toBeGreaterThan(0);
    }
  });

  it('filters out only example items and leaves user items intact, including items edited by the user', () => {
    const existingUserTask = {
      id: 'user-task-1',
      title: 'Original Student Task',
      category: 'study' as const,
      priority: 1 as const,
      dueDate: today,
      recurrence: 'none' as const,
      completed: false,
      createdAt: '2026-11-28T09:00:00.000Z',
    };

    // User edited their own task after loading examples
    const editedUserTask = {
      ...existingUserTask,
      title: 'Original Student Task (Updated after examples)',
    };

    // An example task customized by the user and detached from example- prefix
    const customizedTemplateTask = {
      id: 'task-1732800000-custom',
      title: 'My Custom Class Assignment',
      category: 'study' as const,
      priority: 2 as const,
      dueDate: today,
      recurrence: 'none' as const,
      completed: false,
      createdAt: '2026-11-28T10:00:00.000Z',
    };

    const mixedTasks = [
      ...data.tasks,
      editedUserTask,
      customizedTemplateTask,
    ];

    const filtered = filterOutExampleItems(mixedTasks);
    expect(filtered.length).toBe(2);
    expect(filtered.map((t) => t.id)).toEqual(['user-task-1', 'task-1732800000-custom']);
    expect(filtered.every((t) => !isExampleItem(t.id))).toBe(true);
  });

  it('accurately identifies whether example data exists', () => {
    expect(hasAnyExampleData(data.tasks, [], [])).toBe(true);
    expect(hasAnyExampleData([], data.protein.entries, [])).toBe(true);
    expect(hasAnyExampleData([], [], data.expenses.expenses)).toBe(true);
    expect(
      hasAnyExampleData(
        [
          {
            id: 'real-task',
            title: 'Real',
            category: 'study',
            priority: 1,
            dueDate: today,
            recurrence: 'none',
            completed: false,
            createdAt: '2026-11-28T10:00:00.000Z',
          },
        ],
        [],
        []
      )
    ).toBe(false);
  });
});
