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
});
