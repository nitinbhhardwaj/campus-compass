import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Task, TaskCategory } from '../types/task';
import { ProteinEntry } from '../features/protein/types/protein';
import { Expense, ExpenseCategory } from '../features/expenses/types/expense';
import { getWeeklySummary, getLongestStreaks } from '../features/tasks/logic/taskLogic';
import { getLast7DaysProtein } from '../features/protein/logic/proteinLogic';
import { totalByCategory, formatPaiseToRupees } from '../features/expenses/logic/expenseLogic';
import { formatShortDate, getYearMonth } from '../lib/dateUtils';

interface InsightsProps {
  tasks: Task[];
  proteinEntries: ProteinEntry[];
  proteinGoalGrams: number;
  monthExpenses: Expense[];
  monthlyBudgetPaise: number;
  categoryBudgetsPaise?: Partial<Record<ExpenseCategory, number>>;
  today: string;
  weekRange: { startDate: string; endDate: string };
  theme: string;
  onToggleTheme: () => void;
  onOpenSettings?: () => void;
}

const CATEGORIES: TaskCategory[] = ['study', 'gym', 'skincare', 'chore', 'other'];
const EXPENSE_CATEGORIES: ExpenseCategory[] = ['food', 'travel', 'rent', 'subscriptions', 'study', 'other'];

export const Insights: React.FC<InsightsProps> = ({
  tasks,
  proteinEntries,
  proteinGoalGrams,
  monthExpenses,
  categoryBudgetsPaise,
  today,
  weekRange,
  theme,
  onToggleTheme,
  onOpenSettings,
}) => {
  // 1. Weekly task completion summary
  const weeklySummary = useMemo(() => {
    return getWeeklySummary(tasks, weekRange.startDate, weekRange.endDate);
  }, [tasks, weekRange.startDate, weekRange.endDate]);

  const maxCategoryCompleted = useMemo(() => {
    return Math.max(1, ...CATEGORIES.map((c) => weeklySummary.byCategory[c] || 0));
  }, [weeklySummary]);

  // 2. Protein totals for the last 7 days
  const last7DaysProtein = useMemo(() => {
    return getLast7DaysProtein(proteinEntries, proteinGoalGrams, today);
  }, [proteinEntries, proteinGoalGrams, today]);

  const hasAnyProteinData = useMemo(() => {
    return last7DaysProtein.some((d) => d.totalGrams > 0);
  }, [last7DaysProtein]);

  // 3. Spending this month by category
  const currentMonth = useMemo(() => (today ? getYearMonth(today) : ''), [today]);
  const spendingByCategory = useMemo(() => {
    return totalByCategory(monthExpenses, currentMonth);
  }, [monthExpenses, currentMonth]);

  const hasAnySpending = monthExpenses.length > 0;

  // 4. Longest current streaks
  const longestStreaks = useMemo(() => {
    return getLongestStreaks(tasks, today, 6);
  }, [tasks, today]);

  const maxStreak = useMemo(() => {
    return Math.max(1, ...longestStreaks.map((s) => s.streak));
  }, [longestStreaks]);

  return (
    <div className="wrap">
      {/* Header */}
      <header className="header-row">
        <div className="header-greeting">
          <p className="date">Analytics</p>
          <h1>Student Insights</h1>
        </div>
        <nav className="header-actions" aria-label="Main navigation">
          <Link
            to="/"
            className="toggle"
            style={{ textDecoration: 'none' }}
          >
            Today
          </Link>
          <Link
            to="/insights"
            className="toggle active"
            style={{
              textDecoration: 'none',
              background: 'var(--ink)',
              color: 'var(--paper)',
            }}
            aria-current="page"
          >
            Insights
          </Link>
          {onOpenSettings && (
            <button
              type="button"
              className="toggle"
              onClick={onOpenSettings}
              aria-label="Open data settings"
            >
              Settings
            </button>
          )}
          <button
            type="button"
            className="toggle"
            onClick={onToggleTheme}
            aria-label="Switch light or dark theme"
          >
            Theme: {theme}
          </button>
        </nav>
      </header>

      {/* Grid of 4 Insight Sections */}
      <div className="dashboard-grid" style={{ marginTop: '32px' }}>
        {/* Section 1: This Week Task Completions */}
        <section className="block" aria-labelledby="weekly-tasks-heading">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '14px' }}>
            <h2 id="weekly-tasks-heading" style={{ margin: 0 }}>
              This Week: Tasks
            </h2>
            <span className="sub" style={{ margin: 0 }}>
              {formatShortDate(weekRange.startDate)} to {formatShortDate(weekRange.endDate)}
            </span>
          </div>

          {weeklySummary.totalCompleted === 0 ? (
            <p className="sub" style={{ margin: '14px 0 0 0' }}>No data yet</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {CATEGORIES.map((cat) => {
                const count = weeklySummary.byCategory[cat] || 0;
                const barWidth = count > 0 ? Math.round((count / maxCategoryCompleted) * 100) : 0;
                return (
                  <div key={cat}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13.5px', marginBottom: '4px' }}>
                      <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>{cat}</span>
                      <span className="sub" style={{ margin: 0 }}>{count} completed</span>
                    </div>
                    <div
                      style={{
                        height: '10px',
                        width: '100%',
                        background: 'var(--paper)',
                        border: '1px solid var(--line)',
                        borderRadius: '2px',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${barWidth}%`,
                          background: 'var(--ink)',
                          borderRadius: '2px',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 2: Protein Last 7 Days */}
        <section className="block" aria-labelledby="protein-history-heading">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '14px' }}>
            <h2 id="protein-history-heading" style={{ margin: 0 }}>
              Protein: Last 7 Days
            </h2>
            <span className="sub" style={{ margin: 0 }}>
              Goal: {proteinGoalGrams}g / day
            </span>
          </div>

          {!hasAnyProteinData ? (
            <p className="sub" style={{ margin: '14px 0 0 0' }}>No data yet</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {last7DaysProtein.map((daySummary) => {
                const barWidth = Math.min(100, Math.max(0, daySummary.percent));
                return (
                  <div key={daySummary.date}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                      <span>{daySummary.dayLabel}</span>
                      <span className="sub" style={{ margin: 0 }}>
                        {daySummary.totalGrams}g of {daySummary.goalGrams}g ({daySummary.percent}%)
                      </span>
                    </div>
                    <div
                      style={{
                        height: '10px',
                        width: '100%',
                        background: 'var(--paper)',
                        border: '1px solid var(--line)',
                        borderRadius: '2px',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${barWidth}%`,
                          background: 'var(--ink)',
                          borderRadius: '2px',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 3: Spending This Month by Category */}
        <section className="block" aria-labelledby="spending-heading">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '14px' }}>
            <h2 id="spending-heading" style={{ margin: 0 }}>
              Spending: This Month
            </h2>
          </div>

          {!hasAnySpending ? (
            <p className="sub" style={{ margin: '14px 0 0 0' }}>No data yet</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {EXPENSE_CATEGORIES.map((cat) => {
                const spent = spendingByCategory[cat] || 0;
                const budget = (categoryBudgetsPaise && categoryBudgetsPaise[cat]) || 0;
                const percent = budget > 0 ? Math.round((spent / budget) * 100) : spent > 0 ? 100 : 0;
                const barWidth = Math.min(100, percent);
                return (
                  <div key={cat}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13.5px', marginBottom: '4px' }}>
                      <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>{cat}</span>
                      <span className="sub" style={{ margin: 0 }}>
                        ₹{formatPaiseToRupees(spent)}{budget > 0 ? ` of ₹${formatPaiseToRupees(budget)}` : ''}{budget > 0 ? ` (${percent}%)` : ''}
                      </span>
                    </div>
                    <div
                      style={{
                        height: '10px',
                        width: '100%',
                        background: 'var(--paper)',
                        border: '1px solid var(--line)',
                        borderRadius: '2px',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${barWidth}%`,
                          background: 'var(--ink)',
                          borderRadius: '2px',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 4: Longest Current Streaks */}
        <section className="block" aria-labelledby="streaks-heading">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '14px' }}>
            <h2 id="streaks-heading" style={{ margin: 0 }}>
              Longest Current Streaks
            </h2>
          </div>

          {longestStreaks.length === 0 ? (
            <p className="sub" style={{ margin: '14px 0 0 0' }}>No data yet</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {longestStreaks.map((s) => {
                const barWidth = Math.min(100, Math.round((s.streak / maxStreak) * 100));
                return (
                  <div key={s.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13.5px', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 600 }}>{s.title}</span>
                      <span className="sub" style={{ margin: 0 }}>
                        {s.streak} {s.streak === 1 ? 'day' : 'days'}
                      </span>
                    </div>
                    <div
                      style={{
                        height: '10px',
                        width: '100%',
                        background: 'var(--paper)',
                        border: '1px solid var(--line)',
                        borderRadius: '2px',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${barWidth}%`,
                          background: 'var(--ink)',
                          borderRadius: '2px',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
