import { Task } from '../types/task';
import { ProteinEntry, ProteinSettings } from '../features/protein/types/protein';
import { Expense, ExpenseSettings } from '../features/expenses/types/expense';

export const EXAMPLE_PREFIX = 'example-';

export function isExampleItem(id: string): boolean {
  return id.startsWith(EXAMPLE_PREFIX);
}

export function filterOutExampleItems<T extends { id: string }>(items: T[]): T[] {
  return items.filter((item) => !isExampleItem(item.id));
}

export function hasAnyExampleData(
  tasks: Task[],
  proteinEntries: ProteinEntry[],
  expenses: Expense[]
): boolean {
  return (
    tasks.some((t) => isExampleItem(t.id)) ||
    proteinEntries.some((p) => isExampleItem(p.id)) ||
    expenses.some((e) => isExampleItem(e.id))
  );
}

function computeOffsetDate(baseDate: string, days: number): string {
  const [year, month, day] = baseDate.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split('T')[0];
}

export interface ExampleDataset {
  tasks: Task[];
  protein: {
    settings: ProteinSettings;
    entries: ProteinEntry[];
  };
  expenses: {
    settings: ExpenseSettings;
    expenses: Expense[];
  };
}

/**
 * Generates coherent example data for a university student:
 * - 4 courses across the week
 * - 90g protein goal with 3 logged entries for today
 * - Monthly budget with 4 categories and 6 expenses
 * Every item ID starts with 'example-' for clear identification and clean removal.
 */
export function generateExampleData(today: string): ExampleDataset {
  const tasks: Task[] = [
    {
      id: `${EXAMPLE_PREFIX}task-cs240`,
      title: 'CS 240: Complete Binary Search Tree Lab',
      category: 'study',
      priority: 1,
      dueDate: today,
      recurrence: 'none',
      completed: false,
      createdAt: `${today}T08:00:00.000Z`,
    },
    {
      id: `${EXAMPLE_PREFIX}task-math215`,
      title: 'MATH 215: Multivariable Calculus Problem Set',
      category: 'study',
      priority: 2,
      dueDate: computeOffsetDate(today, 1),
      recurrence: 'none',
      completed: false,
      createdAt: `${today}T09:00:00.000Z`,
    },
    {
      id: `${EXAMPLE_PREFIX}task-phys140`,
      title: 'PHYS 140: Optics and Waves Lab Report',
      category: 'study',
      priority: 2,
      dueDate: computeOffsetDate(today, 2),
      recurrence: 'none',
      completed: false,
      createdAt: `${today}T10:00:00.000Z`,
    },
    {
      id: `${EXAMPLE_PREFIX}task-eng105`,
      title: 'ENG 105: Technical Communication Essay Draft',
      category: 'study',
      priority: 3,
      dueDate: computeOffsetDate(today, 3),
      recurrence: 'none',
      completed: false,
      createdAt: `${today}T11:00:00.000Z`,
    },
  ];

  const proteinSettings: ProteinSettings = {
    bodyWeightKg: 65,
    goalGrams: 90,
    dietPreference: 'veg',
  };

  const proteinEntries: ProteinEntry[] = [
    {
      id: `${EXAMPLE_PREFIX}protein-1`,
      date: today,
      grams: 24,
      label: 'Whey Protein Scoop (Post-workout)',
      createdAt: `${today}T08:30:00.000Z`,
    },
    {
      id: `${EXAMPLE_PREFIX}protein-2`,
      date: today,
      grams: 18,
      label: '100g Paneer Bhurji (Lunch)',
      createdAt: `${today}T13:15:00.000Z`,
    },
    {
      id: `${EXAMPLE_PREFIX}protein-3`,
      date: today,
      grams: 20,
      label: '100g Soya Chunks (Dinner)',
      createdAt: `${today}T20:00:00.000Z`,
    },
  ];

  const expenseSettings: ExpenseSettings = {
    monthlyBudgetPaise: 1200000, // ₹12,000 monthly budget
    categoryBudgetsPaise: {
      food: 500000,          // ₹5,000
      study: 250000,         // ₹2,500
      travel: 200000,        // ₹2,000
      subscriptions: 150000, // ₹1,500
      rent: 0,
      other: 100000,
    },
  };

  const expenses: Expense[] = [
    {
      id: `${EXAMPLE_PREFIX}exp-1`,
      date: today,
      amountPaise: 22000, // ₹220
      category: 'food',
      note: 'College Canteen Thali Lunch',
      createdAt: `${today}T13:00:00.000Z`,
    },
    {
      id: `${EXAMPLE_PREFIX}exp-2`,
      date: today,
      amountPaise: 45000, // ₹450
      category: 'study',
      note: 'Calculus Reference Book Printout',
      createdAt: `${today}T14:30:00.000Z`,
    },
    {
      id: `${EXAMPLE_PREFIX}exp-3`,
      date: today,
      amountPaise: 15000, // ₹150
      category: 'travel',
      note: 'Metro Smart Card Recharge',
      createdAt: `${today}T09:15:00.000Z`,
    },
    {
      id: `${EXAMPLE_PREFIX}exp-4`,
      date: today,
      amountPaise: 11900, // ₹119
      category: 'subscriptions',
      note: 'Code Sandbox Student Subscription',
      createdAt: `${today}T10:00:00.000Z`,
    },
    {
      id: `${EXAMPLE_PREFIX}exp-5`,
      date: today,
      amountPaise: 18000, // ₹180
      category: 'food',
      note: 'Evening Chai and Snack Pack',
      createdAt: `${today}T17:45:00.000Z`,
    },
    {
      id: `${EXAMPLE_PREFIX}exp-6`,
      date: today,
      amountPaise: 35000, // ₹350
      category: 'study',
      note: 'Spiral Notebooks and Gel Pens Pack',
      createdAt: `${today}T18:30:00.000Z`,
    },
  ];

  return {
    tasks,
    protein: {
      settings: proteinSettings,
      entries: proteinEntries,
    },
    expenses: {
      settings: expenseSettings,
      expenses,
    },
  };
}
