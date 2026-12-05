import { describe, it, expect } from 'vitest';
import {
  createBackupData,
  validateBackupFile,
  CampusCompassBackup,
} from './dataBackup';

describe('dataBackup pure validation', () => {
  const validBackup: CampusCompassBackup = {
    version: 1,
    exportedAt: '2026-11-26T12:00:00.000Z',
    tasks: [
      {
        id: 't-1',
        title: 'Study Database Systems',
        category: 'study',
        priority: 1,
        dueDate: '2026-11-27',
        recurrence: 'none',
        completed: false,
        completedDates: [],
        createdAt: '2026-11-26T10:00:00Z',
      },
    ],
    protein: {
      entries: [
        {
          id: 'p-1',
          date: '2026-11-26',
          grams: 24,
          label: 'Whey Protein',
          createdAt: '2026-11-26T08:00:00Z',
        },
      ],
      settings: {
        bodyWeightKg: 70,
        goalGrams: 112,
        dietPreference: 'veg',
      },
    },
    expenses: {
      expenses: [
        {
          id: 'e-1',
          date: '2026-11-26',
          amountPaise: 15000,
          category: 'food',
          note: 'Thali lunch',
          createdAt: '2026-11-26T13:00:00Z',
        },
      ],
      settings: {
        monthlyBudgetPaise: 1000000,
        categoryBudgetsPaise: {
          food: 400000,
          travel: 200000,
          rent: 0,
          subscriptions: 50000,
          study: 100000,
          other: 50000,
        },
      },
    },
  };

  it('validates a complete, well-formed backup file and outputs an accurate summary', () => {
    const raw = JSON.stringify(validBackup);
    const result = validateBackupFile(raw);

    expect(result.isValid).toBe(true);
    if (result.isValid) {
      expect(result.summary.taskCount).toBe(1);
      expect(result.summary.proteinEntryCount).toBe(1);
      expect(result.summary.expenseCount).toBe(1);
      expect(result.summary.hasProteinSettings).toBe(true);
      expect(result.summary.hasExpenseSettings).toBe(true);
      expect(result.data.tasks[0].title).toBe('Study Database Systems');
    }
  });

  it('rejects malformed non-JSON strings', () => {
    const result = validateBackupFile('{"tasks": [ broken json');
    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.error).toContain('Malformed JSON');
    }
  });

  it('rejects arrays or primitives at the root', () => {
    expect(validateBackupFile('["item1", "item2"]').isValid).toBe(false);
    expect(validateBackupFile('"plain string"').isValid).toBe(false);
    expect(validateBackupFile('42').isValid).toBe(false);
  });

  it('rejects unsupported schema versions', () => {
    const raw = JSON.stringify({ ...validBackup, version: 2 });
    const result = validateBackupFile(raw);
    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.error).toContain('version');
    }
  });

  it('detects and rejects prototype pollution attempts', () => {
    const hostile = '{"version":1,"exportedAt":"2026-11-26","__proto__":{"polluted":true}}';
    const result = validateBackupFile(hostile);
    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.error).toContain('Prototype pollution');
    }
  });

  it('detects and rejects hostile script injections in task titles', () => {
    const hostileBackup = {
      ...validBackup,
      tasks: [
        {
          ...validBackup.tasks[0],
          title: '<script>alert("hacked")</script>',
        },
      ],
    };
    const result = validateBackupFile(JSON.stringify(hostileBackup));
    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.error).toContain('Hostile content detected');
    }
  });

  it('detects and rejects hostile iframe injections in expense notes', () => {
    const hostileBackup = {
      ...validBackup,
      expenses: {
        ...validBackup.expenses,
        expenses: [
          {
            ...validBackup.expenses.expenses[0],
            note: '<iframe src="evil.com"></iframe>',
          },
        ],
      },
    };
    const result = validateBackupFile(JSON.stringify(hostileBackup));
    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.error).toContain('Hostile content detected');
    }
  });

  it('rejects invalid Gregorian calendar dates such as Feb 31', () => {
    const invalidDateBackup = {
      ...validBackup,
      tasks: [
        {
          ...validBackup.tasks[0],
          dueDate: '2026-02-31',
        },
      ],
    };
    const result = validateBackupFile(JSON.stringify(invalidDateBackup));
    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.error).toContain('invalid due date');
    }
  });

  it('rejects negative or fractional paise in expense entries', () => {
    const negativePaise = {
      ...validBackup,
      expenses: {
        ...validBackup.expenses,
        expenses: [
          {
            ...validBackup.expenses.expenses[0],
            amountPaise: -500,
          },
        ],
      },
    };
    expect(validateBackupFile(JSON.stringify(negativePaise)).isValid).toBe(false);

    const fractionalPaise = {
      ...validBackup,
      expenses: {
        ...validBackup.expenses,
        expenses: [
          {
            ...validBackup.expenses.expenses[0],
            amountPaise: 12.5,
          },
        ],
      },
    };
    expect(validateBackupFile(JSON.stringify(fractionalPaise)).isValid).toBe(false);
  });

  it('rejects out-of-range body weights and protein goals', () => {
    const hugeWeight = {
      ...validBackup,
      protein: {
        ...validBackup.protein,
        settings: {
          ...validBackup.protein.settings,
          bodyWeightKg: 500,
        },
      },
    };
    expect(validateBackupFile(JSON.stringify(hugeWeight)).isValid).toBe(false);
  });

  it('constructs a backup object using createBackupData', () => {
    const constructed = createBackupData({
      tasks: validBackup.tasks,
      proteinEntries: validBackup.protein.entries,
      proteinSettings: validBackup.protein.settings,
      expenses: validBackup.expenses.expenses,
      expenseSettings: validBackup.expenses.settings,
      now: '2026-11-26T12:00:00.000Z',
    });

    expect(constructed.version).toBe(1);
    expect(constructed.exportedAt).toBe('2026-11-26T12:00:00.000Z');
    expect(constructed.tasks.length).toBe(1);
    expect(constructed.protein.entries.length).toBe(1);
    expect(constructed.expenses.expenses.length).toBe(1);
  });

  it('rejects files exceeding the maximum size limit (5MB)', () => {
    const oversized = 'a'.repeat(5 * 1024 * 1024 + 1);
    const result = validateBackupFile(oversized);
    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.error).toContain('maximum allowed limit (5MB)');
    }
  });

  it('rejects arrays exceeding the maximum array length (10000 items)', () => {
    const hugeTasks = Array.from({ length: 10_001 }, (_, i) => ({
      ...validBackup.tasks[0],
      id: `task-${i}`,
    }));
    const backupWithHugeArray = {
      ...validBackup,
      tasks: hugeTasks,
    };
    const result = validateBackupFile(JSON.stringify(backupWithHugeArray));
    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.error).toContain('exceeds maximum allowed limit');
    }
  });

  it('rejects duplicate task IDs', () => {
    const duplicateTaskBackup = {
      ...validBackup,
      tasks: [
        validBackup.tasks[0],
        { ...validBackup.tasks[0], title: 'Another task with same id' },
      ],
    };
    const result = validateBackupFile(JSON.stringify(duplicateTaskBackup));
    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.error).toContain('Duplicate task ID detected');
    }
  });

  it('rejects duplicate protein entry IDs', () => {
    const duplicateProteinBackup = {
      ...validBackup,
      protein: {
        ...validBackup.protein,
        entries: [
          validBackup.protein.entries[0],
          { ...validBackup.protein.entries[0], grams: 30 },
        ],
      },
    };
    const result = validateBackupFile(JSON.stringify(duplicateProteinBackup));
    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.error).toContain('Duplicate protein entry ID detected');
    }
  });

  it('rejects duplicate expense IDs', () => {
    const duplicateExpenseBackup = {
      ...validBackup,
      expenses: {
        ...validBackup.expenses,
        expenses: [
          validBackup.expenses.expenses[0],
          { ...validBackup.expenses.expenses[0], note: 'Different note same id' },
        ],
      },
    };
    const result = validateBackupFile(JSON.stringify(duplicateExpenseBackup));
    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.error).toContain('Duplicate expense ID detected');
    }
  });

  it('rejects partially valid data when any single record has invalid fields or wrong types', () => {
    const partiallyValid = {
      ...validBackup,
      tasks: [
        validBackup.tasks[0],
        {
          ...validBackup.tasks[0],
          id: 't-2',
          priority: 5 as unknown as 1,
        },
      ],
    };
    const result = validateBackupFile(JSON.stringify(partiallyValid));
    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.error).toContain('invalid priority');
    }
  });

  it('rejects wrong types for numeric or boolean fields', () => {
    const wrongTypeAmount = {
      ...validBackup,
      expenses: {
        ...validBackup.expenses,
        expenses: [
          {
            ...validBackup.expenses.expenses[0],
            amountPaise: '5000' as unknown as number,
          },
        ],
      },
    };
    expect(validateBackupFile(JSON.stringify(wrongTypeAmount)).isValid).toBe(false);

    const wrongTypeCompleted = {
      ...validBackup,
      tasks: [
        {
          ...validBackup.tasks[0],
          completed: 'false' as unknown as boolean,
        },
      ],
    };
    expect(validateBackupFile(JSON.stringify(wrongTypeCompleted)).isValid).toBe(false);
  });

  it('rejects an invalid assistant block instead of passing it through unchecked', () => {
    const nonObjectAssistant = {
      ...validBackup,
      assistant: 'Nova',
    };
    expect(validateBackupFile(JSON.stringify(nonObjectAssistant)).isValid).toBe(false);

    const hostileAssistantName = {
      ...validBackup,
      assistant: {
        assistantName: '<script>alert(1)</script>',
        voiceReplyEnabled: false,
        recognitionLanguage: 'en-IN',
      },
    };
    expect(validateBackupFile(JSON.stringify(hostileAssistantName)).isValid).toBe(false);

    const badVoiceFlag = {
      ...validBackup,
      assistant: {
        assistantName: 'Nova',
        voiceReplyEnabled: 'yes',
        recognitionLanguage: 'en-IN',
      },
    };
    expect(validateBackupFile(JSON.stringify(badVoiceFlag)).isValid).toBe(false);

    const badLanguage = {
      ...validBackup,
      assistant: {
        assistantName: 'Nova',
        voiceReplyEnabled: true,
        recognitionLanguage: 'invalid language <script>',
      },
    };
    expect(validateBackupFile(JSON.stringify(badLanguage)).isValid).toBe(false);
  });

  it('validates theme values and rejects invalid themes', () => {
    const validWithTheme = {
      ...validBackup,
      theme: 'dark',
    };
    const res = validateBackupFile(JSON.stringify(validWithTheme));
    expect(res.isValid).toBe(true);

    const invalidTheme = {
      ...validBackup,
      theme: 'violet',
    };
    expect(validateBackupFile(JSON.stringify(invalidTheme)).isValid).toBe(false);
  });

  it('clamps legacy protein entries over 500g with a visible notice while rejecting non-positive values', () => {
    const legacyBackup = {
      ...validBackup,
      protein: {
        ...validBackup.protein,
        entries: [
          {
            ...validBackup.protein.entries[0],
            grams: 600,
          },
        ],
      },
    };
    const result = validateBackupFile(JSON.stringify(legacyBackup));
    expect(result.isValid).toBe(true);
    if (result.isValid) {
      expect(result.data.protein.entries[0].grams).toBe(500);
      expect(result.summary.clampedProteinCount).toBe(1);
      expect(result.summary.warnings).toEqual([
        '1 legacy protein entry exceeded 500g and was clamped to 500g.',
      ]);
    }

    const zeroProteinBackup = {
      ...validBackup,
      protein: {
        ...validBackup.protein,
        entries: [
          {
            ...validBackup.protein.entries[0],
            grams: 0,
          },
        ],
      },
    };
    expect(validateBackupFile(JSON.stringify(zeroProteinBackup)).isValid).toBe(false);
  });
});
