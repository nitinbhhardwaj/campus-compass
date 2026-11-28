import React, { useState, useRef } from 'react';
import { Modal } from './Modal';
import {
  CampusCompassBackup,
  BackupSummary,
  validateBackupFile,
  downloadBackupFile,
  createBackupData,
} from '../lib/dataBackup';
import { Task } from '../types/task';
import { ProteinEntry, ProteinSettings } from '../features/protein/types/protein';
import { Expense, ExpenseSettings } from '../features/expenses/types/expense';
import { AssistantSettings } from '../features/assistant/types/assistant';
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
  onImportData: (backup: CampusCompassBackup) => Promise<void>;
  onClearAllData: () => Promise<void>;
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
  onImportData,
  onClearAllData,
}) => {
  const [importSummary, setImportSummary] = useState<BackupSummary | null>(null);
  const [pendingBackup, setPendingBackup] = useState<CampusCompassBackup | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [typedConfirm, setTypedConfirm] = useState('');
  const [isClearing, setIsClearing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    const backup = createBackupData({
      tasks,
      proteinEntries,
      proteinSettings,
      expenses,
      expenseSettings,
      assistantSettings,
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
    try {
      setIsImporting(true);
      setImportError(null);
      await onImportData(pendingBackup);
      setImportSuccess('Data successfully imported and applied.');
      setImportSummary(null);
      setPendingBackup(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      console.error(err);
      setImportError('Failed to apply imported data.');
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

        {/* Section 3: Clear all data */}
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
