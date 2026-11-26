import React from 'react';

interface UndoToastProps {
  message: string;
  onUndo: () => void;
  onDismiss?: () => void;
}

export const UndoToast: React.FC<UndoToastProps> = ({ message, onUndo, onDismiss }) => {
  return (
    <aside
      role="status"
      aria-live="polite"
      aria-atomic="true"
      style={{
        position: 'fixed',
        bottom: '24px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 60,
        maxWidth: 'calc(100vw - 32px)',
        width: 'max-content',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        padding: '10px 18px',
        background: 'var(--text)',
        color: 'var(--paper)',
        border: '2px solid var(--ink)',
        borderRadius: '4px',
        boxShadow: '0 6px 16px rgba(0, 0, 0, 0.35)',
        fontSize: '14px',
        fontWeight: 600,
        fontFamily: '"Hanken Grotesk", system-ui, sans-serif',
        opacity: 1,
        transition: 'opacity 150ms ease-out',
      }}
    >
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {message}
      </span>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
        <button
          type="button"
          onClick={onUndo}
          aria-label="Undo deletion"
          style={{
            border: 'none',
            borderRadius: '4px',
            background: 'var(--hl)',
            color: 'var(--hl-text)',
            padding: '6px 14px',
            fontFamily: '"Hanken Grotesk", system-ui, sans-serif',
            fontSize: '13px',
            fontWeight: 800,
            cursor: 'pointer',
            minHeight: '44px',
            minWidth: '44px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          Undo
        </button>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss undo notification"
            style={{
              border: 'none',
              background: 'transparent',
              color: 'var(--paper)',
              fontSize: '20px',
              cursor: 'pointer',
              width: '44px',
              height: '44px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              lineHeight: 1,
            }}
          >
            ×
          </button>
        )}
      </div>
    </aside>
  );
};
