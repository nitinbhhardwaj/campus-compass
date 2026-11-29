import { describe, it, expect } from 'vitest';
import {
  createUndoAction,
  isUndoExpired,
  removeItemFromList,
  restoreItemToList,
} from './undo';
import { Task } from '../types/task';
import { ProteinEntry } from '../features/protein/types/protein';
import { Expense } from '../features/expenses/types/expense';

describe('undo pure logic', () => {
  it('creates an undo action with item, message, and timestamp', () => {
    const task: Task = {
      id: 'task-1',
      title: 'Study Operating Systems',
      category: 'study',
      priority: 1,
      dueDate: '2026-11-26',
      recurrence: 'none',
      completed: false,
      completedDates: ['2026-11-25'],
      createdAt: '2026-11-20T10:00:00Z',
    };

    const action = createUndoAction(task, 'Deleted task "Study Operating Systems"', 1000);
    expect(action.item).toEqual(task);
    expect(action.message).toBe('Deleted task "Study Operating Systems"');
    expect(action.deletedAt).toBe(1000);
  });

  it('determines whether undo action has expired based on 6000ms window', () => {
    const action = { deletedAt: 1000 };
    expect(isUndoExpired(action, 6999)).toBe(false);
    expect(isUndoExpired(action, 7000)).toBe(false);
    expect(isUndoExpired(action, 7001)).toBe(true);
  });

  it('removes an item from list and returns remaining and removed item', () => {
    const list = [
      { id: '1', name: 'Item 1' },
      { id: '2', name: 'Item 2' },
      { id: '3', name: 'Item 3' },
    ];

    const result = removeItemFromList(list, '2');
    expect(result.remaining).toEqual([
      { id: '1', name: 'Item 1' },
      { id: '3', name: 'Item 3' },
    ]);
    expect(result.removed).toEqual({ id: '2', name: 'Item 2' });
  });

  it('returns unchanged list and null removed when item id not found', () => {
    const list = [{ id: '1', name: 'Item 1' }];
    const result = removeItemFromList(list, '999');
    expect(result.remaining).toEqual(list);
    expect(result.removed).toBeNull();
  });

  it('restores an item to list without duplicates and preserving exact streak history', () => {
    const existingTask: Task = {
      id: 'task-keep',
      title: 'Workout',
      category: 'gym',
      priority: 2,
      dueDate: '2026-11-26',
      recurrence: 'daily',
      completed: false,
      completedDates: ['2026-11-24', '2026-11-25'],
      createdAt: '2026-11-20T10:00:00Z',
    };

    const deletedTaskWithStreaks: Task = {
      id: 'task-restored',
      title: 'DSA Practice',
      category: 'study',
      priority: 1,
      dueDate: '2026-11-26',
      recurrence: 'daily',
      completed: false,
      completedDates: ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24'],
      createdAt: '2026-11-19T10:00:00Z',
    };

    const restored = restoreItemToList([existingTask], deletedTaskWithStreaks);
    expect(restored.length).toBe(2);
    expect(restored[0].id).toBe('task-restored');
    expect(restored[0].completedDates).toEqual([
      '2026-11-20',
      '2026-11-21',
      '2026-11-22',
      '2026-11-23',
      '2026-11-24',
    ]);

    // If restore is called again with same item, it is not duplicated
    const secondRestore = restoreItemToList(restored, deletedTaskWithStreaks);
    expect(secondRestore.length).toBe(2);
  });

  it('restores protein entry and expense items accurately', () => {
    const proteinEntry: ProteinEntry = {
      id: 'protein-1',
      date: '2026-11-26',
      grams: 24,
      label: 'Whey Protein',
      createdAt: '2026-11-26T08:00:00Z',
    };

    const restoredProtein = restoreItemToList([], proteinEntry);
    expect(restoredProtein).toEqual([proteinEntry]);

    const expenseEntry: Expense = {
      id: 'exp-1',
      date: '2026-11-26',
      amountPaise: 12000,
      category: 'food',
      note: 'Lunch at canteen',
      createdAt: '2026-11-26T12:00:00Z',
    };

    const restoredExpenses = restoreItemToList([], expenseEntry);
    expect(restoredExpenses).toEqual([expenseEntry]);
  });

  it('handles rapid consecutive deletions when user deletes twice quickly', () => {
    const taskA: Task = {
      id: 'task-a',
      title: 'Task A',
      category: 'study',
      priority: 1,
      dueDate: '2026-11-26',
      recurrence: 'daily',
      completed: false,
      completedDates: ['2026-11-24'],
      createdAt: '2026-11-20T10:00:00Z',
    };
    const taskB: Task = {
      id: 'task-b',
      title: 'Task B',
      category: 'gym',
      priority: 2,
      dueDate: '2026-11-26',
      recurrence: 'none',
      completed: false,
      completedDates: [],
      createdAt: '2026-11-20T10:00:00Z',
    };

    let list = [taskA, taskB];

    // Delete task A quickly
    const resA = removeItemFromList(list, taskA.id);
    list = resA.remaining;
    const undoA = createUndoAction(resA.removed!, 'Deleted task A', 1000);

    // Delete task B quickly right after
    const resB = removeItemFromList(list, taskB.id);
    list = resB.remaining;
    const undoB = createUndoAction(resB.removed!, 'Deleted task B', 1200);

    expect(list).toEqual([]);
    expect(undoA.item.id).toBe('task-a');
    expect(undoB.item.id).toBe('task-b');

    // Restoring the latest undo action (task B)
    list = restoreItemToList(list, undoB.item);
    expect(list.length).toBe(1);
    expect(list[0].id).toBe('task-b');

    // Restoring task A as well
    list = restoreItemToList(list, undoA.item);
    expect(list.length).toBe(2);
    expect(list.map((t) => t.id)).toEqual(['task-a', 'task-b']);
  });

  it('preserves state when user deletes an item and navigates away without undo', () => {
    const task: Task = {
      id: 'task-nav',
      title: 'Navigate away task',
      category: 'chore',
      priority: 3,
      dueDate: '2026-11-26',
      recurrence: 'none',
      completed: false,
      completedDates: [],
      createdAt: '2026-11-20T10:00:00Z',
    };

    let list = [task];
    const { remaining, removed } = removeItemFromList(list, task.id);
    list = remaining;
    expect(removed?.id).toBe('task-nav');

    // Navigation occurs: no undo callback is fired, active state drops
    const navigatedState = [...list];
    expect(navigatedState).toEqual([]);
  });

  it('persists deletion immediately even if reloaded before 6s expires', () => {
    const task: Task = {
      id: 'task-reload',
      title: 'Task before reload',
      category: 'study',
      priority: 1,
      dueDate: '2026-11-26',
      recurrence: 'daily',
      completed: false,
      completedDates: ['2026-11-24', '2026-11-25'],
      createdAt: '2026-11-20T10:00:00Z',
    };

    // Simulate database/storage removal that happens immediately upon delete
    let storageList = [task];
    const { remaining } = removeItemFromList(storageList, task.id);
    storageList = remaining;

    // Time elapsed is only 2000ms (less than 6000ms)
    const action = createUndoAction(task, 'Deleted task', 1000);
    expect(isUndoExpired(action, 3000)).toBe(false);

    // Simulated reload fetches directly from persisted storage
    const reloadedList = [...storageList];
    expect(reloadedList.some((t) => t.id === 'task-reload')).toBe(false);
  });

  it('restores full streak history and recurrence metadata without loss', () => {
    const taskWithComplexHistory: Task = {
      id: 'task-complex',
      title: 'Daily Core Routine',
      category: 'gym',
      priority: 1,
      dueDate: '2026-11-28',
      recurrence: 'daily',
      completed: true,
      completedDates: [
        '2026-11-20',
        '2026-11-21',
        '2026-11-22',
        '2026-11-23',
        '2026-11-24',
        '2026-11-25',
        '2026-11-26',
        '2026-11-27',
      ],
      createdAt: '2026-11-19T06:00:00Z',
    };

    const initial = [taskWithComplexHistory];
    const { remaining, removed } = removeItemFromList(initial, taskWithComplexHistory.id);
    expect(remaining).toEqual([]);
    expect(removed).not.toBeNull();

    const restored = restoreItemToList(remaining, removed!);
    expect(restored[0]).toEqual(taskWithComplexHistory);
    expect(restored[0].completedDates).toHaveLength(8);
    expect(restored[0].recurrence).toBe('daily');
    expect(restored[0].priority).toBe(1);
    expect(restored[0].completed).toBe(true);
  });
});
