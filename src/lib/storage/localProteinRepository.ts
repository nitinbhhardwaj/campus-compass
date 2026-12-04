import { ProteinEntry, ProteinSettings } from '../../features/protein/types/protein';
import { ProteinRepository } from './proteinRepository';
import { safeStorage } from './safeStorage';
import { defaultGoalFromWeight } from '../../features/protein/logic/proteinLogic';

const ENTRIES_KEY = 'campus_compass_protein_entries_v1';
export const PROTEIN_SETTINGS_KEY = 'campus_compass_protein_settings_v1';
const SETTINGS_KEY = PROTEIN_SETTINGS_KEY;

export const DEFAULT_PROTEIN_SETTINGS: ProteinSettings = {
  bodyWeightKg: 70,
  goalGrams: defaultGoalFromWeight(70), // 112g
  dietPreference: 'veg',
};

export class LocalStorageProteinRepository implements ProteinRepository {
  private entriesKey: string;
  private settingsKey: string;

  constructor(entriesKey = ENTRIES_KEY, settingsKey = SETTINGS_KEY) {
    this.entriesKey = entriesKey;
    this.settingsKey = settingsKey;
  }

  private readEntries(): ProteinEntry[] {
    try {
      const raw = safeStorage.getItem(this.entriesKey);
      if (!raw) {
        return [];
      }
      return JSON.parse(raw) as ProteinEntry[];
    } catch (err) {
      console.error('Failed to read protein entries from localStorage:', err);
      return [];
    }
  }

  private writeEntries(entries: ProteinEntry[]): void {
    try {
      safeStorage.setItem(this.entriesKey, JSON.stringify(entries));
    } catch (err) {
      console.error('Failed to write protein entries to localStorage:', err);
    }
  }

  private readSettings(): ProteinSettings {
    try {
      const raw = safeStorage.getItem(this.settingsKey);
      if (!raw) {
        return { ...DEFAULT_PROTEIN_SETTINGS };
      }
      const parsed = JSON.parse(raw);
      const dietPreference =
        parsed.dietPreference === 'egg' || parsed.dietPreference === 'non-veg'
          ? parsed.dietPreference
          : 'veg';
      return {
        bodyWeightKg: typeof parsed.bodyWeightKg === 'number' ? parsed.bodyWeightKg : DEFAULT_PROTEIN_SETTINGS.bodyWeightKg,
        goalGrams: typeof parsed.goalGrams === 'number' ? parsed.goalGrams : DEFAULT_PROTEIN_SETTINGS.goalGrams,
        dietPreference,
      };
    } catch (err) {
      console.error('Failed to read protein settings from localStorage:', err);
      return { ...DEFAULT_PROTEIN_SETTINGS };
    }
  }

  private writeSettings(settings: ProteinSettings): void {
    try {
      safeStorage.setItem(this.settingsKey, JSON.stringify(settings));
    } catch (err) {
      console.error('Failed to write protein settings to localStorage:', err);
    }
  }

  async getEntries(): Promise<ProteinEntry[]> {
    return Promise.resolve(this.readEntries());
  }

  async saveEntry(entry: ProteinEntry): Promise<ProteinEntry> {
    const entries = this.readEntries();
    const existingIndex = entries.findIndex((e) => e.id === entry.id);
    let updated: ProteinEntry[];

    if (existingIndex >= 0) {
      updated = [...entries];
      updated[existingIndex] = entry;
    } else {
      updated = [entry, ...entries];
    }

    this.writeEntries(updated);
    return Promise.resolve(entry);
  }

  async deleteEntry(id: string): Promise<void> {
    const entries = this.readEntries();
    const filtered = entries.filter((e) => e.id !== id);
    this.writeEntries(filtered);
    return Promise.resolve();
  }

  async getSettings(): Promise<ProteinSettings> {
    return Promise.resolve(this.readSettings());
  }

  async saveSettings(settings: ProteinSettings): Promise<ProteinSettings> {
    this.writeSettings(settings);
    return Promise.resolve(settings);
  }
}

export const proteinRepository = new LocalStorageProteinRepository();
