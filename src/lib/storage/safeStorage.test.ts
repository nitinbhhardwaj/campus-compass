import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SafeStorage } from './safeStorage';

describe('SafeStorage resilience', () => {
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    vi.restoreAllMocks();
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
        key: (_index: number) => null,
        length: 0,
      } as Storage,
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stores and retrieves values normally', () => {
    const storage = new SafeStorage();
    storage.setItem('test_key', 'hello_world');
    expect(storage.getItem('test_key')).toBe('hello_world');
    expect(mockStorage['test_key']).toBe('hello_world');
  });

  it('falls back to memory and emits warning when localStorage.setItem throws QuotaExceededError', () => {
    const storage = new SafeStorage();
    let emittedWarning: string | null = null;
    storage.subscribe((w) => {
      emittedWarning = w;
    });

    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    storage.setItem('large_key', 'data_payload');
    expect(emittedWarning).toBe("Storage full. Changes won't be saved after refresh.");
    expect(storage.getWarning()).toBe("Storage full. Changes won't be saved after refresh.");
    expect(storage.getItem('large_key')).toBe('data_payload');
  });

  it('falls back to memory when localStorage probe fails on instantiation', () => {
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError: Access is denied');
    });

    const storage = new SafeStorage();
    expect(storage.getWarning()).toBe("Storage full. Changes won't be saved after refresh.");

    storage.setItem('key_1', 'value_1');
    expect(storage.getItem('key_1')).toBe('value_1');
  });

  it('handles clearing storage in memory and delegates to localStorage', () => {
    const storage = new SafeStorage();
    storage.setItem('k1', 'v1');
    expect(storage.getItem('k1')).toBe('v1');
    storage.clear();
    expect(storage.getItem('k1')).toBeNull();
  });

  it('emits warning only once to listeners across repeated failed setItem attempts', () => {
    const storage = new SafeStorage();
    let notificationCount = 0;
    storage.subscribe((warning) => {
      if (warning) notificationCount++;
    });

    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    // Write multiple items after degradation
    storage.setItem('item_1', 'val_1');
    storage.setItem('item_2', 'val_2');
    storage.setItem('item_3', 'val_3');

    // Warning must only be emitted once
    expect(notificationCount).toBe(1);
    expect(storage.getWarning()).toBe("Storage full. Changes won't be saved after refresh.");
    // All items remain accessible in memory
    expect(storage.getItem('item_1')).toBe('val_1');
    expect(storage.getItem('item_2')).toBe('val_2');
    expect(storage.getItem('item_3')).toBe('val_3');
  });

  it('retains in-memory data for backup export when degraded', () => {
    const storage = new SafeStorage();
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    const tasksPayload = JSON.stringify([
      {
        id: 'task-degraded-1',
        title: 'Complete lab report',
        category: 'study',
        priority: 1,
        dueDate: '2026-11-28',
        recurrence: 'none',
        completed: false,
        completedDates: [],
        createdAt: '2026-11-20T10:00:00Z',
      },
    ]);

    storage.setItem('campus_compass_tasks_v1', tasksPayload);

    // Verify data can be retrieved from safeStorage to generate a backup
    const exportedRaw = storage.getItem('campus_compass_tasks_v1');
    expect(exportedRaw).not.toBeNull();
    const parsed = JSON.parse(exportedRaw!);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].title).toBe('Complete lab report');
  });

  it('functions safely when localStorage throws on every operation', () => {
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    const storage = new SafeStorage();
    storage.setItem('session_key', 'in_memory_val');
    expect(storage.getItem('session_key')).toBe('in_memory_val');
    expect(storage.getWarning()).not.toBeNull();
  });
});
