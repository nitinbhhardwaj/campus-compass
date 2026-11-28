/**
 * Safe in-memory and localStorage abstraction with automatic degradation.
 * If window.localStorage is disabled, throws, or exceeds quota, it falls back
 * to in-memory storage for the remainder of the session and notifies subscribers.
 */

export type StorageWarningListener = (warning: string | null) => void;

export class SafeStorage {
  private memoryStore: Map<string, string> = new Map();
  private isStorageDegraded = false;
  private warningMessage = "Storage full. Changes won't be saved after refresh.";
  private listeners: Set<StorageWarningListener> = new Set();

  constructor() {
    this.checkAvailability();
  }

  private getStorage(): Storage | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
      }
    } catch {
      this.markDegraded();
    }
    return null;
  }

  public checkAvailability(): void {
    const storage = this.getStorage();
    if (!storage) return;
    try {
      const testKey = '__cc_storage_probe__';
      storage.setItem(testKey, 'probe');
      storage.removeItem(testKey);
    } catch {
      this.markDegraded();
    }
  }

  public markDegraded(): void {
    if (!this.isStorageDegraded) {
      this.isStorageDegraded = true;
      this.notifyListeners();
    }
  }

  public resetForTesting(): void {
    this.memoryStore.clear();
    this.isStorageDegraded = false;
    this.checkAvailability();
  }

  public subscribe(listener: StorageWarningListener): () => void {
    this.listeners.add(listener);
    if (this.isStorageDegraded) {
      listener(this.warningMessage);
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      listener(this.warningMessage);
    }
  }

  public getWarning(): string | null {
    return this.isStorageDegraded ? this.warningMessage : null;
  }

  public getItem(key: string): string | null {
    if (this.isStorageDegraded) {
      return this.memoryStore.get(key) ?? null;
    }
    const storage = this.getStorage();
    if (storage) {
      try {
        const val = storage.getItem(key);
        if (val !== null) {
          this.memoryStore.set(key, val);
        }
        return val;
      } catch {
        this.markDegraded();
      }
    }
    return this.memoryStore.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    // Keep in memory
    this.memoryStore.set(key, value);

    if (this.isStorageDegraded) return;

    const storage = this.getStorage();
    if (storage) {
      try {
        storage.setItem(key, value);
      } catch {
        // Storage quota exceeded or disabled in private browsing
        this.markDegraded();
      }
    }
  }

  public removeItem(key: string): void {
    this.memoryStore.delete(key);
    const storage = this.getStorage();
    if (storage) {
      try {
        storage.removeItem(key);
      } catch {
        // Ignore
      }
    }
  }

  public clear(): void {
    this.memoryStore.clear();
    const storage = this.getStorage();
    if (storage) {
      try {
        storage.clear();
      } catch {
        // Ignore
      }
    }
  }
}

export const safeStorage = new SafeStorage();
