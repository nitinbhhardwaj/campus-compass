import { ProteinEntry, ProteinSettings, DietPreference } from '../types/protein';
import { ProteinPreset } from '../constants/presets';

export const MAX_PROTEIN_ENTRY_GRAMS = 500;

export interface ProteinEntryValidationResult {
  isValid: boolean;
  label: string;
  grams: number;
  error?: string;
}

/**
 * Pure function: Validates a custom protein entry input against the shared maximum limit.
 */
export function validateProteinEntryInput(
  rawLabel: string,
  rawGrams: string | number
): ProteinEntryValidationResult {
  const label = rawLabel.trim();
  const grams = typeof rawGrams === 'number' ? rawGrams : parseFloat(rawGrams);

  if (!label) {
    return { isValid: false, label: '', grams: 0, error: 'Food name is required.' };
  }
  if (label.length > 200) {
    return { isValid: false, label, grams: 0, error: 'Food name must be 200 characters or less.' };
  }
  if (!Number.isFinite(grams) || grams <= 0) {
    return { isValid: false, label, grams: 0, error: 'Grams must be greater than 0.' };
  }
  if (grams > MAX_PROTEIN_ENTRY_GRAMS) {
    return {
      isValid: false,
      label,
      grams,
      error: `Protein entry cannot exceed ${MAX_PROTEIN_ENTRY_GRAMS}g.`,
    };
  }
  return { isValid: true, label, grams };
}

/**
 * Pure function: Calculates the default daily protein goal (in grams) based on body weight.
 * Multiplier is 1.6g per kg of body weight, rounded to the nearest integer.
 */
export function defaultGoalFromWeight(bodyWeightKg: number): number {
  if (bodyWeightKg <= 0 || !Number.isFinite(bodyWeightKg)) {
    return 0;
  }
  return Math.round(bodyWeightKg * 1.6);
}

/**
 * Pure function: Sums the total protein intake in grams for a given local date.
 * Does not cap the total.
 */
export function totalForDate(entries: ProteinEntry[], date: string): number {
  return entries
    .filter((entry) => entry.date === date)
    .reduce((sum, entry) => sum + (Number.isFinite(entry.grams) ? entry.grams : 0), 0);
}

/**
 * Pure function: Calculates remaining protein grams needed to reach the daily goal.
 * Floored at 0 so exceeding the goal never returns negative remaining grams.
 */
export function remainingForDate(
  entries: ProteinEntry[],
  goalGrams: number,
  date: string
): number {
  if (goalGrams <= 0) return 0;
  const total = totalForDate(entries, date);
  return Math.max(0, goalGrams - total);
}

/**
 * Pure function: Computes the progress percentage (0 - 100) for display.
 * Capped at 100 for progress bar visualization, even when the user exceeds their goal.
 */
export function progressPercent(totalGrams: number, goalGrams: number): number {
  if (goalGrams <= 0 || totalGrams <= 0) {
    return 0;
  }
  const percent = Math.round((totalGrams / goalGrams) * 100);
  return Math.min(100, Math.max(0, percent));
}

/**
 * Pure function: Filters protein entries for a given date, sorted newest first.
 */
export function entriesForDate(entries: ProteinEntry[], date: string): ProteinEntry[] {
  return entries
    .filter((entry) => entry.date === date)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export interface SettingsValidationResult {
  isValid: boolean;
  errors: {
    bodyWeightKg?: string;
    goalGrams?: string;
    dietPreference?: string;
  };
}

/**
 * Pure function: Validates protein settings inputs.
 * Checks for positive numbers and sensible realistic maximums.
 */
export function validateProteinSettings(
  settings: Partial<ProteinSettings>
): SettingsValidationResult {
  const errors: SettingsValidationResult['errors'] = {};

  if (settings.bodyWeightKg === undefined || Number.isNaN(settings.bodyWeightKg)) {
    errors.bodyWeightKg = 'Body weight is required.';
  } else if (settings.bodyWeightKg <= 0) {
    errors.bodyWeightKg = 'Weight must be greater than 0 kg.';
  } else if (settings.bodyWeightKg > 300) {
    errors.bodyWeightKg = 'Weight must be 300 kg or less.';
  }

  if (settings.goalGrams !== undefined) {
    if (Number.isNaN(settings.goalGrams) || settings.goalGrams <= 0) {
      errors.goalGrams = 'Goal must be greater than 0 grams.';
    } else if (settings.goalGrams > 500) {
      errors.goalGrams = 'Goal must be 500 grams or less.';
    }
  }

  if (
    settings.dietPreference !== undefined &&
    settings.dietPreference !== 'veg' &&
    settings.dietPreference !== 'egg' &&
    settings.dietPreference !== 'non-veg'
  ) {
    errors.dietPreference = 'Diet preference must be veg, egg, or non-veg.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Pure function: Filters protein presets based on user diet preference.
 * - 'veg': returns only 'veg' items.
 * - 'egg': returns 'veg' and 'egg' items.
 * - 'non-veg': returns all items.
 */
export function presetsForDiet(
  presets: readonly ProteinPreset[],
  diet: DietPreference
): ProteinPreset[] {
  if (diet === 'veg') {
    return presets.filter((p) => p.diet === 'veg');
  }
  if (diet === 'egg') {
    return presets.filter((p) => p.diet === 'veg' || p.diet === 'egg');
  }
  return [...presets];
}

export interface DayProteinSummary {
  date: string;
  dayLabel: string;
  totalGrams: number;
  goalGrams: number;
  percent: number;
}

/**
 * Pure function: Computes daily protein totals against goal for the last 7 calendar days ending on `today`.
 * Dates are calculated in local calendar time (YYYY-MM-DD).
 */
export function getLast7DaysProtein(
  entries: ProteinEntry[],
  goalGrams: number,
  today: string
): DayProteinSummary[] {
  const result: DayProteinSummary[] = [];
  const [year, month, day] = today.split('-').map(Number);

  for (let i = 6; i >= 0; i--) {
    const d = new Date(year, month - 1, day - i);
    const yStr = d.getFullYear();
    const mStr = String(d.getMonth() + 1).padStart(2, '0');
    const dStr = String(d.getDate()).padStart(2, '0');
    const dateStr = `${yStr}-${mStr}-${dStr}`;

    const total = totalForDate(entries, dateStr);
    const percent = goalGrams > 0 ? Math.round((total / goalGrams) * 100) : 0;
    const dayLabel = d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });

    result.push({
      date: dateStr,
      dayLabel,
      totalGrams: total,
      goalGrams,
      percent,
    });
  }

  return result;
}

export interface ProteinSettingsFormState {
  weightInput: string;
  goalInput: string;
  dietInput: DietPreference;
  isManualOverride: boolean;
}

export function proteinSettingsEqual(a: ProteinSettings, b: ProteinSettings): boolean {
  return (
    a.bodyWeightKg === b.bodyWeightKg &&
    a.goalGrams === b.goalGrams &&
    (a.dietPreference || 'veg') === (b.dietPreference || 'veg')
  );
}

export function buildProteinFormState(settings: ProteinSettings): ProteinSettingsFormState {
  return {
    weightInput: String(settings.bodyWeightKg),
    goalInput: String(settings.goalGrams),
    dietInput: settings.dietPreference || 'veg',
    isManualOverride: settings.goalGrams !== defaultGoalFromWeight(settings.bodyWeightKg),
  };
}

/**
 * Pure function: Resyncs ProteinSettingsModal form state when prop values change,
 * preserving in-progress edits if props values remain identical.
 */
export function syncProteinFormState(
  prevPropsSettings: ProteinSettings,
  nextPropsSettings: ProteinSettings,
  currentFormState: ProteinSettingsFormState
): ProteinSettingsFormState {
  if (proteinSettingsEqual(prevPropsSettings, nextPropsSettings)) {
    return currentFormState;
  }
  return buildProteinFormState(nextPropsSettings);
}
