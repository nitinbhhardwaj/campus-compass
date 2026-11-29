import { describe, it, expect, beforeEach } from 'vitest';
import { LocalStorageTaskRepository } from './localTaskRepository';
import { Task } from '../../types/task';

describe('LocalStorageTaskRepository', () => {
  let mockStorage: Record<string, string> = {};
  const testKey = 'test_tasks_repo';

  beforeEach(() => {
    mockStorage = {};
    // Mock global window and localStorage for node environment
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
        key: (_index: number) => null,
        length: Object.keys(mockStorage).length,
      } as Storage,
    };
  });

  it('returns empty array on empty storage', async () => {
    const repo = new LocalStorageTaskRepository(testKey);
    const tasks = await repo.getTasks();
    expect(tasks).toEqual([]);
  });

  it('saves and retrieves a new task asynchronously', async () => {
    const repo = new LocalStorageTaskRepository(testKey);
    const newTask: Task = {
      id: 'custom-task-1',
      title: 'Review Chem notes',
      category: 'study',
      priority: 2,
      dueDate: '2026-11-21',
      recurrence: 'none',
      completed: false,
      createdAt: '2026-11-21T09:00:00.000Z',
    };

    const saved = await repo.saveTask(newTask);
    expect(saved).toEqual(newTask);

    const tasks = await repo.getTasks();
    const found = tasks.find((t) => t.id === 'custom-task-1');
    expect(found).toBeDefined();
    expect(found?.title).toBe('Review Chem notes');
  });

  it('updates an existing task', async () => {
    const repo = new LocalStorageTaskRepository(testKey);
    const task: Task = {
      id: 'task-update-test',
      title: 'Water plants',
      category: 'chore',
      priority: 3,
      dueDate: '2026-11-21',
      recurrence: 'none',
      completed: false,
      createdAt: '2026-11-21T09:00:00.000Z',
    };

    await repo.saveTask(task);
    const updated = await repo.updateTask({ ...task, completed: true });
    expect(updated.completed).toBe(true);

    const tasks = await repo.getTasks();
    const retrieved = tasks.find((t) => t.id === 'task-update-test');
    expect(retrieved?.completed).toBe(true);
  });

  it('deletes a task by id', async () => {
    const repo = new LocalStorageTaskRepository(testKey);
    const task: Task = {
      id: 'task-to-delete',
      title: 'Delete me',
      category: 'other',
      priority: 3,
      dueDate: '2026-11-21',
      recurrence: 'none',
      completed: false,
      createdAt: '2026-11-21T09:00:00.000Z',
    };

    await repo.saveTask(task);
    await repo.deleteTask('task-to-delete');

    const tasks = await repo.getTasks();
    expect(tasks.some((t) => t.id === 'task-to-delete')).toBe(false);
  });

  it('loads existing user tasks and habit streak data without loss or regression', async () => {
    // Simulate pre-existing tasks stored in localStorage prior to seed-data removal
    const existingUserData: Task[] = [
      {
        id: 'legacy-user-task-1',
        title: 'Algorithms Homework 3',
        category: 'study',
        priority: 1,
        dueDate: '2026-11-30',
        recurrence: 'none',
        completed: false,
        completedDates: [],
        createdAt: '2026-11-20T10:00:00.000Z',
      },
      {
        id: 'legacy-user-task-2',
        title: 'Morning 5km Run',
        category: 'gym',
        priority: 2,
        dueDate: '2026-11-26',
        recurrence: 'daily',
        completed: true,
        completedDates: ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'],
        createdAt: '2026-11-19T06:00:00.000Z',
      },
    ];

    mockStorage[testKey] = JSON.stringify(existingUserData);

    const repo = new LocalStorageTaskRepository(testKey);
    const loadedTasks = await repo.getTasks();

    expect(loadedTasks).toHaveLength(2);
    expect(loadedTasks[0].id).toBe('legacy-user-task-1');
    expect(loadedTasks[1].id).toBe('legacy-user-task-2');
    expect(loadedTasks[1].completedDates).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
    ]);
    expect(loadedTasks[1].recurrence).toBe('daily');
  });
});
