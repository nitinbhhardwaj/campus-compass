import { useState, useMemo, useRef, useEffect } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import { useTasks } from './features/tasks/hooks/useTasks';
import { TodayHeader } from './features/tasks/components/TodayHeader';
import { TaskList } from './features/tasks/components/TaskList';
import { TaskForm } from './features/tasks/components/TaskForm';
import { CategoryFilter } from './features/tasks/components/CategoryFilter';
import { WeeklySummaryCard } from './features/tasks/components/WeeklySummaryCard';
import { Modal } from './components/Modal';
import { Task } from './types/task';
import { useProtein } from './features/protein/hooks/useProtein';
import { ProteinCard } from './features/protein/components/ProteinCard';
import { ProteinSettingsModal } from './features/protein/components/ProteinSettingsModal';
import { useExpenses } from './features/expenses/hooks/useExpenses';
import { ExpenseCard } from './features/expenses/components/ExpenseCard';
import { ExpenseSettingsModal } from './features/expenses/components/ExpenseSettingsModal';
import { formatMonthDisplay } from './lib/dateUtils';
import { buildDaySnapshot } from './app/buildDaySnapshot';
import { generateSuggestions } from './features/suggestions/logic/engine';
import { SuggestionsCard } from './features/suggestions/components/SuggestionsCard';
import { useTheme } from './lib/theme';
import { useAssistant } from './features/assistant/hooks/useAssistant';
import { AssistantTrigger } from './features/assistant/components/AssistantTrigger';
import { AssistantModal } from './features/assistant/components/AssistantModal';
import { executeIntents } from './app/executeIntents';
import { PrivacyPolicy } from './pages/PrivacyPolicy';
import { TermsOfService } from './pages/TermsOfService';
import { NotFound } from './pages/NotFound';
import { Insights } from './pages/Insights';
import { Footer } from './components/Footer';
import { UndoToast } from './components/UndoToast';
import { FirstRunPanel } from './components/FirstRunPanel';
import { SettingsModal } from './components/SettingsModal';
import { CampusCompassBackup } from './lib/dataBackup';
import { clearAllAppData } from './app/dataManagement';
import { generateExampleData, hasAnyExampleData, isExampleItem } from './lib/exampleData';
import { safeStorage } from './lib/storage/safeStorage';
import { taskRepository as defaultTaskRepo } from './lib/storage/localTaskRepository';
import { proteinRepository as defaultProteinRepo } from './lib/storage/localProteinRepository';
import { expenseRepository as defaultExpenseRepo } from './lib/storage/localExpenseRepository';

export default function App() {
  const { theme, toggleTheme } = useTheme();

  const {
    tasks,
    filteredTasks,
    categoryCounts,
    categoryFilter,
    setCategoryFilter,
    stats,
    weekRange,
    weeklySummary,
    isLoading: isTasksLoading,
    error: taskError,
    today,
    addTask,
    updateTask,
    toggleTask,
    deleteTask,
    restoreTask,
    refreshTasks,
  } = useTasks();

  const {
    entries: proteinEntries,
    settings: proteinSettings,
    totalGrams: proteinTotal,
    remainingGrams: proteinRemaining,
    progress: proteinProgress,
    todayEntries: todayProteinEntries,
    addEntry: addProteinEntry,
    deleteEntry: deleteProteinEntry,
    restoreEntry: restoreProteinEntry,
    updateSettings: updateProteinSettings,
    isLoading: isProteinLoading,
    error: proteinError,
    refreshProtein,
  } = useProtein(undefined, today);

  const {
    expenses: allExpenses,
    settings: expenseSettings,
    selectedMonth,
    goToPreviousMonth,
    goToNextMonth,
    totalSpentPaise,
    remainingBudgetPaise,
    usedPercent,
    status: expenseStatus,
    categoryTotals: expenseCategoryTotals,
    categoryWarnings: expenseCategoryWarnings,
    monthExpenses,
    resetToCurrentMonth: resetExpenseMonth,
    addExpense,
    deleteExpense,
    restoreExpense,
    updateSettings: updateExpenseSettings,
    isLoading: isExpensesLoading,
    error: expenseError,
    refreshExpenses,
  } = useExpenses(undefined, today);

  const {
    isOpen: isAssistantOpen,
    openAssistant,
    closeAssistant,
    settings: assistantSettings,
    refreshSettings: refreshAssistantSettings,
    updateSettings: updateAssistantSettings,
    inputText: assistantInputText,
    setInputText: setAssistantInputText,
    isParsing: assistantIsParsing,
    error: assistantError,
    pendingIntents: assistantPendingIntents,
    clarifyPrompt: assistantClarifyPrompt,
    parseUtterance: parseAssistantUtterance,
    updateIntent: updateAssistantIntent,
    removeIntent: removeAssistantIntent,
    clearIntents: clearAssistantIntents,
    confirmIntents: confirmAssistantIntents,
    isListening: assistantIsListening,
    startListening: startAssistantListening,
    stopListening: stopAssistantListening,
    isSpeechRecognitionSupported,
  } = useAssistant(today, proteinSettings.dietPreference);

  const handleConfirmAssistantIntents = async () => {
    await confirmAssistantIntents(async (intents) => {
      await executeIntents(
        intents,
        {
          addTask: async (dto) => {
            await addTask(dto);
          },
          addExpense: async (dto) => {
            await addExpense(dto);
          },
          addProtein: async (dto) => {
            await addProteinEntry(dto);
          },
        },
        today
      );
    });
  };

  const [isAddTaskModalOpen, setIsAddTaskModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);
  const [isProteinSettingsOpen, setIsProteinSettingsOpen] = useState(false);
  const [isExpenseSettingsOpen, setIsExpenseSettingsOpen] = useState(false);
  const [isDataSettingsOpen, setIsDataSettingsOpen] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(() => safeStorage.getWarning());

  useEffect(() => {
    return safeStorage.subscribe((warning) => {
      setStorageWarning(warning);
    });
  }, []);

  const handleImportData = async (backup: CampusCompassBackup) => {
    // Snapshot existing data for transactional rollback
    const previousTasks = await defaultTaskRepo.getTasks();
    const previousProteinSettings = await defaultProteinRepo.getSettings();
    const previousProteinEntries = await defaultProteinRepo.getEntries();
    const previousExpenseSettings = await defaultExpenseRepo.getSettings();
    const previousExpenses = await defaultExpenseRepo.getExpenses();

    try {
      safeStorage.clear();
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.clear();
        } catch {
          // Ignore
        }
      }
      for (const t of backup.tasks) {
        await defaultTaskRepo.saveTask(t);
      }
      await defaultProteinRepo.saveSettings(backup.protein.settings);
      for (const p of backup.protein.entries) {
        await defaultProteinRepo.saveEntry(p);
      }
      await defaultExpenseRepo.saveSettings(backup.expenses.settings);
      for (const exp of backup.expenses.expenses) {
        await defaultExpenseRepo.saveExpense(exp);
      }
      await refreshTasks();
      await refreshProtein();
      await refreshExpenses();
    } catch (err) {
      // Rollback to prior state if saving any record fails
      safeStorage.clear();
      for (const t of previousTasks) await defaultTaskRepo.saveTask(t);
      await defaultProteinRepo.saveSettings(previousProteinSettings);
      for (const p of previousProteinEntries) await defaultProteinRepo.saveEntry(p);
      await defaultExpenseRepo.saveSettings(previousExpenseSettings);
      for (const exp of previousExpenses) await defaultExpenseRepo.saveExpense(exp);
      await refreshTasks();
      await refreshProtein();
      await refreshExpenses();
      throw err;
    }
  };

  const handleClearAllData = async () => {
    await clearAllAppData({
      refreshTasks,
      refreshProtein,
      refreshExpenses,
      refreshAssistant: refreshAssistantSettings,
      resetAuxiliaryState: () => {
        clearAssistantIntents();
        resetExpenseMonth();
      },
    });
  };

  const hasExampleData = useMemo(
    () => hasAnyExampleData(tasks, proteinEntries, allExpenses),
    [tasks, proteinEntries, allExpenses]
  );

  const handleLoadExampleData = async () => {
    const example = generateExampleData(today);
    for (const t of example.tasks) {
      await defaultTaskRepo.saveTask(t);
    }
    await defaultProteinRepo.saveSettings(example.protein.settings);
    for (const p of example.protein.entries) {
      await defaultProteinRepo.saveEntry(p);
    }
    await defaultExpenseRepo.saveSettings(example.expenses.settings);
    for (const exp of example.expenses.expenses) {
      await defaultExpenseRepo.saveExpense(exp);
    }
    await refreshTasks();
    await refreshProtein();
    await refreshExpenses();
  };

  const handleRemoveExampleData = async () => {
    const currentTasks = await defaultTaskRepo.getTasks();
    for (const t of currentTasks) {
      if (isExampleItem(t.id)) {
        await defaultTaskRepo.deleteTask(t.id);
      }
    }
    const currentProtein = await defaultProteinRepo.getEntries();
    for (const p of currentProtein) {
      if (isExampleItem(p.id)) {
        await defaultProteinRepo.deleteEntry(p.id);
      }
    }
    const currentExpenses = await defaultExpenseRepo.getExpenses();
    for (const e of currentExpenses) {
      if (isExampleItem(e.id)) {
        await defaultExpenseRepo.deleteExpense(e.id);
      }
    }
    await refreshTasks();
    await refreshProtein();
    await refreshExpenses();
  };

  interface ActiveUndo {
    message: string;
    onUndo: () => Promise<void>;
  }
  const [activeUndo, setActiveUndo] = useState<ActiveUndo | null>(null);
  const undoTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const triggerUndo = (message: string, onUndo: () => Promise<void>) => {
    if (undoTimeoutRef.current) {
      clearTimeout(undoTimeoutRef.current);
    }
    setActiveUndo({ message, onUndo });
    undoTimeoutRef.current = setTimeout(() => {
      setActiveUndo(null);
    }, 6000);
  };

  const handleUndo = async () => {
    if (activeUndo) {
      if (undoTimeoutRef.current) {
        clearTimeout(undoTimeoutRef.current);
      }
      const fn = activeUndo.onUndo;
      setActiveUndo(null);
      await fn();
    }
  };

  const handleDeleteTask = async (id: string) => {
    const deleted = await deleteTask(id);
    if (deleted) {
      triggerUndo(`Deleted task "${deleted.title}"`, async () => {
        await restoreTask(deleted);
      });
    }
  };

  const handleDeleteProteinEntry = async (id: string) => {
    const deleted = await deleteProteinEntry(id);
    if (deleted) {
      triggerUndo(`Deleted ${deleted.label} (${deleted.grams}g)`, async () => {
        await restoreProteinEntry(deleted);
      });
    }
  };

  const handleDeleteExpense = async (id: string) => {
    const deleted = await deleteExpense(id);
    if (deleted) {
      triggerUndo(`Deleted expense "${deleted.note}"`, async () => {
        await restoreExpense(deleted);
      });
    }
  };

  const handleOpenAddTaskModal = () => {
    setTaskToEdit(null);
    setIsAddTaskModalOpen(true);
  };

  const handleOpenEditTaskModal = (task: Task) => {
    setTaskToEdit(task);
    setIsAddTaskModalOpen(true);
  };

  const handleCloseTaskModal = () => {
    setIsAddTaskModalOpen(false);
    setTaskToEdit(null);
  };

  const isLoading = isTasksLoading || isProteinLoading || isExpensesLoading;
  const combinedError = taskError || proteinError || expenseError;

  // Build DaySnapshot via anti-corruption adapter and generate rule-based suggestions
  const currentHour = useMemo(() => new Date().getHours(), []);

  const daySnapshot = useMemo(() => {
    return buildDaySnapshot({
      tasks,
      today,
      hour: currentHour,
      protein: {
        totalGrams: proteinTotal,
        goalGrams: proteinSettings.goalGrams,
        dietPreference: proteinSettings.dietPreference,
      },
      expenses: {
        totalSpentPaise,
        monthlyBudgetPaise: expenseSettings.monthlyBudgetPaise,
        categoryTotals: expenseCategoryTotals,
        categoryBudgetsPaise: expenseSettings.categoryBudgetsPaise,
      },
      weekRange,
    });
  }, [
    tasks,
    today,
    currentHour,
    proteinTotal,
    proteinSettings.goalGrams,
    proteinSettings.dietPreference,
    totalSpentPaise,
    expenseSettings.monthlyBudgetPaise,
    expenseCategoryTotals,
    expenseSettings.categoryBudgetsPaise,
    weekRange,
  ]);

  const suggestions = useMemo(() => {
    return generateSuggestions(daySnapshot);
  }, [daySnapshot]);

  // Formatted date matching mockup: "Monday, 23 November"
  const formattedDate = useMemo(() => {
    if (!today) return '';
    const [year, month, day] = today.split('-').map(Number);
    const d = new Date(year, month - 1, day);
    return d.toLocaleDateString('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }, [today]);

  const isFirstRun = !isLoading && tasks.length === 0 && proteinEntries.length === 0 && allExpenses.length === 0;

  const headline = useMemo(() => {
    if (isFirstRun) return "Nothing scheduled yet for today.";
    const count = suggestions.length;
    if (count === 0) return "You’re completely on track today.";
    if (count === 1) return "One thing can’t wait today.";
    if (count === 2) return "Two things can’t wait today.";
    return `${count} things can’t wait today.`;
  }, [isFirstRun, suggestions.length]);

  return (
    <>
      <Routes>
        <Route
          path="/"
          element={
            <div className="wrap">
              <header className="header-row">
                <div className="header-greeting">
                  <p className="date">{formattedDate}</p>
                  <h1>{headline}</h1>
                </div>
                <nav className="header-actions" aria-label="Main navigation">
                  <Link
                    to="/"
                    className="toggle active"
                    style={{
                      textDecoration: 'none',
                      background: 'var(--ink)',
                      color: 'var(--paper)',
                    }}
                    aria-current="page"
                  >
                    Today
                  </Link>
                  <Link
                    to="/insights"
                    className="toggle"
                    style={{ textDecoration: 'none' }}
                  >
                    Insights
                  </Link>
                  <button
                    type="button"
                    className="toggle"
                    onClick={() => setIsDataSettingsOpen(true)}
                    aria-label="Open data settings"
                  >
                    Settings
                  </button>
                  <button
                    className="toggle"
                    id="theme"
                    onClick={toggleTheme}
                    aria-label="Switch light or dark theme"
                  >
                    Theme: {theme}
                  </button>
                </nav>
              </header>

              {/* Storage Degradation Warning */}
              {storageWarning && (
                <div className="warn" role="alert" style={{ margin: '14px 0' }}>
                  {storageWarning}
                </div>
              )}

              {/* Global Error Banner */}
              {combinedError && (
                <div className="warn" role="alert" style={{ margin: '14px 0' }}>
                  {combinedError}
                </div>
              )}

              {/* Global Loading Feedback or Main Dashboard / First-Run */}
              {isLoading ? (
                <div
                  role="status"
                  aria-live="polite"
                  style={{
                    padding: '48px 20px',
                    textAlign: 'center',
                    color: 'var(--muted)',
                    fontSize: '15px',
                    background: 'var(--card-bg, #ffffff)',
                    border: '1px solid var(--border)',
                    borderRadius: '4px',
                    margin: '24px 0',
                  }}
                >
                  Loading your student dashboard...
                </div>
              ) : isFirstRun ? (
                <FirstRunPanel
                  onAddTask={handleOpenAddTaskModal}
                  onSetProteinGoal={() => setIsProteinSettingsOpen(true)}
                  onSetMonthlyBudget={() => setIsExpenseSettingsOpen(true)}
                />
              ) : (
                <>
                  {/* Highlighter Notes for Suggestions */}
                  <SuggestionsCard suggestions={suggestions} />

                  {/* Responsive Grid matching spec */}
                  <div className="dashboard-grid">
                    {/* Left Column: Your day rail */}
                    <section aria-labelledby="day">
                      <TodayHeader
                        today={today}
                        totalTasks={stats.total}
                        completedTasks={stats.completed}
                        overdueCount={stats.overdueCount}
                        completionPercentage={stats.percentage}
                        onOpenAddModal={handleOpenAddTaskModal}
                      />

                      <WeeklySummaryCard
                        summary={weeklySummary}
                        weekStart={weekRange.startDate}
                        weekEnd={weekRange.endDate}
                      />

                      <CategoryFilter
                        selected={categoryFilter}
                        onChange={setCategoryFilter}
                        categoryCounts={categoryCounts}
                      />

                      <TaskList
                        tasks={filteredTasks}
                        today={today}
                        categoryFilter={categoryFilter}
                        onClearCategoryFilter={() => setCategoryFilter('all')}
                        onToggle={toggleTask}
                        onEdit={handleOpenEditTaskModal}
                        onDelete={handleDeleteTask}
                        onOpenAddModal={handleOpenAddTaskModal}
                      />
                    </section>

                    {/* Right Column: Side cards (Protein bottle & Expense ledger) */}
                    <div className="side">
                      <ProteinCard
                        today={today}
                        totalGrams={proteinTotal}
                        goalGrams={proteinSettings.goalGrams}
                        remainingGrams={proteinRemaining}
                        progress={proteinProgress}
                        todayEntries={todayProteinEntries}
                        dietPreference={proteinSettings.dietPreference}
                        onUpdateDietPreference={async (diet) => {
                          await updateProteinSettings({
                            ...proteinSettings,
                            dietPreference: diet,
                          });
                        }}
                        onAddEntry={async (dto) => {
                          await addProteinEntry(dto);
                        }}
                        onDeleteEntry={handleDeleteProteinEntry}
                        onOpenSettings={() => setIsProteinSettingsOpen(true)}
                      />

                      <ExpenseCard
                        selectedMonth={selectedMonth}
                        selectedMonthDisplay={formatMonthDisplay(selectedMonth)}
                        totalSpentPaise={totalSpentPaise}
                        monthlyBudgetPaise={expenseSettings.monthlyBudgetPaise}
                        remainingBudgetPaise={remainingBudgetPaise}
                        usedPercent={usedPercent}
                        status={expenseStatus}
                        categoryTotals={expenseCategoryTotals}
                        categoryWarnings={expenseCategoryWarnings}
                        monthExpenses={monthExpenses}
                        today={today}
                        onAddExpense={async (dto) => {
                          await addExpense(dto);
                        }}
                        onDeleteExpense={handleDeleteExpense}
                        onPreviousMonth={goToPreviousMonth}
                        onNextMonth={goToNextMonth}
                        onOpenSettings={() => setIsExpenseSettingsOpen(true)}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          }
        />
        <Route
          path="/insights"
          element={
            <Insights
              tasks={tasks}
              proteinEntries={proteinEntries}
              proteinGoalGrams={proteinSettings.goalGrams}
              monthExpenses={monthExpenses}
              monthlyBudgetPaise={expenseSettings.monthlyBudgetPaise}
              categoryBudgetsPaise={expenseSettings.categoryBudgetsPaise}
              today={today}
              weekRange={weekRange}
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSettings={() => setIsDataSettingsOpen(true)}
            />
          }
        />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="*" element={<NotFound />} />
      </Routes>

      {/* Shared Footer on Every Screen */}
      <div className="wrap" style={{ paddingTop: 0, paddingBottom: '32px' }}>
        <Footer
          onClearAllData={handleClearAllData}
          onOpenSettings={() => setIsDataSettingsOpen(true)}
        />
      </div>

      {/* Modal for adding / editing tasks */}
      <Modal
        isOpen={isAddTaskModalOpen}
        onClose={handleCloseTaskModal}
        title={taskToEdit ? 'Edit Task' : 'New Task'}
      >
        <TaskForm
          initialDueDate={today}
          taskToEdit={taskToEdit}
          onSubmit={async (dto) => {
            if (taskToEdit) {
              await updateTask(taskToEdit.id, dto);
            } else {
              await addTask(dto);
            }
          }}
          onClose={handleCloseTaskModal}
        />
      </Modal>

      {/* Modal for Protein Settings */}
      <ProteinSettingsModal
        isOpen={isProteinSettingsOpen}
        currentSettings={proteinSettings}
        onSave={async (newSettings) => {
          await updateProteinSettings(newSettings);
        }}
        onClose={() => setIsProteinSettingsOpen(false)}
      />

      {/* Modal for Expense Budget Settings */}
      <ExpenseSettingsModal
        isOpen={isExpenseSettingsOpen}
        currentSettings={expenseSettings}
        onSave={async (newSettings) => {
          await updateExpenseSettings(newSettings);
        }}
        onClose={() => setIsExpenseSettingsOpen(false)}
      />

      {/* Modal for Data Management (Export, Import, Clear) */}
      <SettingsModal
        isOpen={isDataSettingsOpen}
        onClose={() => setIsDataSettingsOpen(false)}
        tasks={tasks}
        proteinEntries={proteinEntries}
        proteinSettings={proteinSettings}
        expenses={allExpenses}
        expenseSettings={expenseSettings}
        assistantSettings={assistantSettings}
        onImportData={handleImportData}
        onClearAllData={handleClearAllData}
        onLoadExampleData={handleLoadExampleData}
        onRemoveExampleData={handleRemoveExampleData}
        hasExampleData={hasExampleData}
      />

      {/* Floating AI Assistant Trigger */}
      <AssistantTrigger
        onClick={openAssistant}
        assistantName={assistantSettings.assistantName}
      />

      {/* Conversational Assistant Modal / Sheet */}
      <AssistantModal
        isOpen={isAssistantOpen}
        onClose={closeAssistant}
        assistantName={assistantSettings.assistantName}
        isListening={assistantIsListening}
        startListening={startAssistantListening}
        stopListening={stopAssistantListening}
        isSpeechSupported={isSpeechRecognitionSupported}
        inputText={assistantInputText}
        setInputText={setAssistantInputText}
        onParse={parseAssistantUtterance}
        isParsing={assistantIsParsing}
        error={assistantError}
        pendingIntents={assistantPendingIntents}
        clarifyPrompt={assistantClarifyPrompt}
        onUpdateIntent={updateAssistantIntent}
        onRemoveIntent={removeAssistantIntent}
        onConfirmAll={handleConfirmAssistantIntents}
        onClear={clearAssistantIntents}
        settings={assistantSettings}
        onSaveSettings={updateAssistantSettings}
      />

      {/* Undo Notification Bar for immediate deletions */}
      {activeUndo && (
        <UndoToast
          message={activeUndo.message}
          onUndo={handleUndo}
          onDismiss={() => {
            if (undoTimeoutRef.current) {
              clearTimeout(undoTimeoutRef.current);
            }
            setActiveUndo(null);
          }}
        />
      )}
    </>
  );
}
