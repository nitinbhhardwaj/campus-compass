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
});
