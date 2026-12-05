import React, { useState, useRef } from 'react';
import { Modal } from './Modal';
import {
  CampusCompassBackup,
  BackupSummary,
  validateBackupFile,
  downloadBackupFile,
  createBackupData,
  MAX_BACKUP_SIZE_BYTES,
} from '../lib/dataBackup';
import { Task } from '../types/task';
import { ProteinEntry, ProteinSettings } from '../features/protein/types/protein';
import { Expense, ExpenseSettings } from '../features/expenses/types/expense';
import { AssistantSettings } from '../features/assistant/types/assistant';
import { ThemeMode } from '../lib/theme';
import { formatShortDate } from '../lib/dateUtils';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: Task[];
  proteinEntries: ProteinEntry[];
  proteinSettings: ProteinSettings;
  expenses: Expense[];
  expenseSettings: ExpenseSettings;
  assistantSettings?: AssistantSettings;
  theme?: ThemeMode;
  onImportData: (backup: CampusCompassBackup) => Promise<void>;
  onClearAllData: () => Promise<void>;
  onLoadExampleData: () => Promise<void>;
  onRemoveExampleData: () => Promise<void>;
  hasExampleData: boolean;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  tasks,
  proteinEntries,
  proteinSettings,
  expenses,
  expenseSettings,
  assistantSettings,
  theme,
  onImportData,
  onClearAllData,
  onLoadExampleData,
  onRemoveExampleData,
  hasExampleData,
}) => {
  const [importSummary, setImportSummary] = useState<BackupSummary | null>(null);
  const [pendingBackup, setPendingBackup] = useState<CampusCompassBackup | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [typedConfirm, setTypedConfirm] = useState('');
  const [isClearing, setIsClearing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isExampleLoading, setIsExampleLoading] = useState(false);
  const [exampleStatus, setExampleStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLoadExample = async () => {
    try {
      setIsExampleLoading(true);
      setExampleStatus(null);
      await onLoadExampleData();
      setExampleStatus('Example student data loaded.');
    } catch (err) {
      console.error(err);
      setExampleStatus('Failed to load example data.');
    } finally {
      setIsExampleLoading(false);
    }
  };

  const handleRemoveExample = async () => {
    try {
      setIsExampleLoading(true);
      setExampleStatus(null);
      await onRemoveExampleData();
      setExampleStatus('Example data removed.');
    } catch (err) {
      console.error(err);
      setExampleStatus('Failed to remove example data.');
    } finally {
      setIsExampleLoading(false);
    }
  };

  const handleExport = () => {
    const backup = createBackupData({
      tasks,
      proteinEntries,
      proteinSettings,
      expenses,
      expenseSettings,
      assistantSettings,
      theme,
    });
    downloadBackupFile(backup);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setImportError(null);
    setImportSuccess(null);
    setImportSummary(null);
    setPendingBackup(null);
    if (!file) return;

    if (file.size > MAX_BACKUP_SIZE_BYTES) {
      setImportError('File size exceeds maximum allowed limit (5MB).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const result = validateBackupFile(text);
      if (result.isValid) {
        setImportSummary(result.summary);
        setPendingBackup(result.data);
      } else {
        setImportError(result.error);
      }
    };
    reader.onerror = () => {
      setImportError('Failed to read selected file.');
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = async () => {
    if (!pendingBackup) return;
    const warnings = importSummary?.warnings || [];
    try {
      setIsImporting(true);
      setImportError(null);
      await onImportData(pendingBackup);
      setImportSuccess(
        warnings.length > 0
          ? `Data successfully imported and applied. Notice: ${warnings.join(' ')}`
          : 'Data successfully imported and applied.'
      );
      setImportSummary(null);
      setPendingBackup(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      console.error(err);
      const message = err instanceof Error && err.message ? err.message : 'Failed to apply imported data.';
      setImportError(message);
    } finally {
      setIsImporting(false);
    }
  };

  const handleClear = async () => {
    if (typedConfirm !== 'CLEAR') return;
    try {
      setIsClearing(true);
      await onClearAllData();
      setTypedConfirm('');
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Data Management Settings">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Section 1: Export */}
        <div>
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--ink)', margin: '0 0 6px 0' }}>
            Export all data
          </h3>
          <p style={{ fontSize: '13.5px', color: 'var(--muted)', margin: '0 0 10px 0', lineHeight: 1.5 }}>
            Download a single JSON file containing all your study tasks, habit logs, protein entries, monthly expenses, and settings.
          </p>
          <button
            type="button"
            className="chip active"
            onClick={handleExport}
            style={{ minHeight: '44px', padding: '0 16px', fontSize: '13.5px' }}
          >
            Download Backup (.json)
          </button>
        </div>

        <div style={{ height: '1px', background: 'var(--line)' }} />

        {/* Section 2: Import */}
        <div>
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--ink)', margin: '0 0 6px 0' }}>
            Import data
          </h3>
          <p style={{ fontSize: '13.5px', color: 'var(--muted)', margin: '0 0 10px 0', lineHeight: 1.5 }}>
            Restore data from a previously exported Campus Compass JSON file. Files are strictly validated for safety.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            aria-label="Upload backup JSON file"
            style={{
              display: 'block',
              width: '100%',
              fontSize: '13px',
              color: 'var(--text)',
              marginBottom: '10px',
            }}
          />

          {importError && (
            <div className="warn" role="alert" style={{ marginBottom: '10px', fontSize: '13px' }}>
              {importError}
            </div>
          )}

          {importSuccess && (
            <div style={{ color: '#166534', fontWeight: 600, fontSize: '13px', marginBottom: '10px' }}>
              {importSuccess}
            </div>
          )}

          {importSummary && (
            <div
              style={{
                background: 'var(--paper)',
                border: '1.5px solid var(--ink)',
                borderRadius: '4px',
                padding: '12px 14px',
                marginBottom: '12px',
                fontSize: '13px',
              }}
            >
              <strong style={{ display: 'block', color: 'var(--ink)', marginBottom: '6px' }}>
                Summary of data to be imported:
              </strong>
              <ul style={{ margin: '0 0 10px 0', paddingLeft: '18px', color: 'var(--text)' }}>
                <li>Tasks: {importSummary.taskCount}</li>
                <li>Protein entries: {importSummary.proteinEntryCount}</li>
                <li>Expenses: {importSummary.expenseCount}</li>
                <li>Exported: {formatShortDate(importSummary.exportedAt)}</li>
              </ul>
              {importSummary.warnings && importSummary.warnings.length > 0 && (
                <div className="warn" role="status" style={{ margin: '0 0 10px 0', fontSize: '12.5px' }}>
                  {importSummary.warnings.join(' ')}
                </div>
              )}
              <p style={{ margin: '0 0 10px 0', color: 'var(--danger)', fontWeight: 600 }}>
                This action will replace your current data with the contents of the backup.
              </p>
              <button
                type="button"
                className="chip active"
                onClick={handleConfirmImport}
                disabled={isImporting}
                style={{ minHeight: '44px', padding: '0 16px', fontSize: '13px' }}
              >
                {isImporting ? 'Importing...' : 'Confirm and replace data'}
              </button>
            </div>
          )}
        </div>

        <div style={{ height: '1px', background: 'var(--line)' }} />

        {/* Section 3: Example student data */}
        <div>
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--ink)', margin: '0 0 6px 0' }}>
            Example student data
          </h3>
          <p style={{ fontSize: '13.5px', color: 'var(--muted)', margin: '0 0 10px 0', lineHeight: 1.5 }}>
            Populate a realistic example scenario with 4 courses across the week, a 90g protein goal with 3 logged entries, and a monthly budget with 4 categories and 6 expenses. Example items are clearly tagged and can be removed at any time without affecting your personal data.
          </p>

          {exampleStatus && (
            <div style={{ color: '#166534', fontWeight: 600, fontSize: '13px', marginBottom: '10px' }}>
              {exampleStatus}
            </div>
          )}

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="chip active"
              onClick={handleLoadExample}
              disabled={isExampleLoading}
              style={{ minHeight: '44px', padding: '0 16px', fontSize: '13.5px' }}
            >
              {isExampleLoading ? 'Loading...' : 'Load example data'}
            </button>
            <button
              type="button"
              onClick={handleRemoveExample}
              disabled={!hasExampleData || isExampleLoading}
              style={{
                minHeight: '44px',
                padding: '0 16px',
                border: '1.5px solid var(--ink)',
                borderRadius: '4px',
                background: 'transparent',
                color: 'var(--ink)',
                fontSize: '13.5px',
                fontWeight: 600,
                cursor: hasExampleData && !isExampleLoading ? 'pointer' : 'not-allowed',
                opacity: hasExampleData && !isExampleLoading ? 1 : 0.5,
              }}
            >
              Remove example data
            </button>
          </div>
        </div>

        <div style={{ height: '1px', background: 'var(--line)' }} />

        {/* Section 4: Clear all data */}
        <div>
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--danger)', margin: '0 0 6px 0' }}>
            Clear all data
          </h3>
          <p style={{ fontSize: '13.5px', color: 'var(--muted)', margin: '0 0 10px 0', lineHeight: 1.5 }}>
            Permanently wipe all stored tasks, protein logs, expenses, and settings from this browser. This action cannot be undone.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label htmlFor="clear-confirm-input" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)' }}>
              Type CLEAR to confirm:
            </label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                id="clear-confirm-input"
                type="text"
                placeholder="CLEAR"
                value={typedConfirm}
                onChange={(e) => setTypedConfirm(e.target.value)}
                style={{
                  flex: 1,
                  minWidth: '140px',
                  height: '44px',
                  padding: '8px 12px',
                  border: '2px solid var(--ink)',
                  borderRadius: '4px',
                  background: 'var(--surface)',
                  color: 'var(--text)',
                  fontSize: '14px',
                }}
              />
              <button
                type="button"
                onClick={handleClear}
                disabled={typedConfirm !== 'CLEAR' || isClearing}
                style={{
                  minHeight: '44px',
                  padding: '0 16px',
                  border: '2px solid var(--danger)',
                  borderRadius: '4px',
                  background: typedConfirm === 'CLEAR' ? 'var(--danger)' : 'transparent',
                  color: typedConfirm === 'CLEAR' ? 'var(--paper)' : 'var(--danger)',
                  fontSize: '13.5px',
                  fontWeight: 700,
                  cursor: typedConfirm === 'CLEAR' ? 'pointer' : 'not-allowed',
                  opacity: typedConfirm === 'CLEAR' ? 1 : 0.6,
                }}
              >
                {isClearing ? 'Clearing...' : 'Wipe everything'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
