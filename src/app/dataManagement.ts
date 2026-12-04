import { safeStorage } from '../lib/storage/safeStorage';

export interface ClearAllDataParams {
  refreshTasks: () => Promise<void>;
  refreshProtein: () => Promise<void>;
  refreshExpenses: () => Promise<void>;
  refreshAssistant?: () => Promise<void>;
  resetAuxiliaryState?: () => void;
}

/**
 * Clears all persisted Campus Compass data from safeStorage and window.localStorage,
 * then refreshes in-memory hooks without re-writing defaults to storage.
 */
export async function clearAllAppData(params: ClearAllDataParams): Promise<void> {
  safeStorage.clear();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.clear();
    } catch {
      // Ignore storage errors if blocked in privacy mode
    }
  }
  await params.refreshTasks();
  await params.refreshProtein();
  await params.refreshExpenses();
  if (params.refreshAssistant) {
    await params.refreshAssistant();
  }
  if (params.resetAuxiliaryState) {
    params.resetAuxiliaryState();
  }
}
