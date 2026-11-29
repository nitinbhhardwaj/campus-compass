import { Component, ErrorInfo, ReactNode } from 'react';
import { safeStorage } from '../lib/storage/safeStorage';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  showClearConfirm: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      showClearConfirm: false,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      showClearConfirm: false,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handlePromptClear = (): void => {
    this.setState({ showClearConfirm: true });
  };

  handleCancelClear = (): void => {
    this.setState({ showClearConfirm: false });
  };

  handleConfirmedClear = (): void => {
    try {
      safeStorage.clear();
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.clear();
      }
    } catch {
      // Ignore
    }
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            maxWidth: '600px',
            margin: '60px auto',
            padding: '32px 24px',
            background: 'var(--card-bg, #ffffff)',
            border: '1px solid var(--border, #e2e8f0)',
            borderRadius: '4px',
            textAlign: 'center',
          }}
        >
          <h1
            style={{
              fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
              fontSize: '28px',
              fontWeight: 800,
              color: 'var(--ink, #0f172a)',
              margin: '0 0 12px',
            }}
          >
            Something went wrong
          </h1>
          <p
            style={{
              fontSize: '15px',
              color: 'var(--muted, #64748b)',
              margin: '0 0 24px',
              lineHeight: 1.5,
            }}
          >
            An unexpected error occurred while rendering the page. You can reload the page or clear your local data and reload.
          </p>

          {this.state.showClearConfirm ? (
            <div
              style={{
                background: 'var(--paper, #f8fafc)',
                border: '1.5px solid var(--ink, #0f172a)',
                borderRadius: '4px',
                padding: '16px',
                margin: '0 0 16px',
                textAlign: 'left',
              }}
            >
              <strong
                style={{
                  display: 'block',
                  color: 'var(--danger, #dc2626)',
                  fontSize: '14px',
                  marginBottom: '6px',
                }}
              >
                Confirm data reset
              </strong>
              <p
                style={{
                  fontSize: '13px',
                  color: 'var(--text, #334155)',
                  margin: '0 0 14px',
                  lineHeight: 1.4,
                }}
              >
                Are you sure you want to clear all data? This permanently wipes all your tasks, habit logs, protein records, and expenses from this browser.
              </p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={this.handleConfirmedClear}
                  style={{
                    minHeight: '44px',
                    padding: '8px 16px',
                    background: 'var(--danger, #dc2626)',
                    color: 'var(--paper, #ffffff)',
                    border: 'none',
                    borderRadius: '4px',
                    fontWeight: 700,
                    fontSize: '13.5px',
                    cursor: 'pointer',
                  }}
                >
                  Yes, wipe data and reload
                </button>
                <button
                  type="button"
                  onClick={this.handleCancelClear}
                  style={{
                    minHeight: '44px',
                    padding: '8px 16px',
                    background: 'transparent',
                    color: 'var(--ink, #0f172a)',
                    border: '1.5px solid var(--ink, #0f172a)',
                    borderRadius: '4px',
                    fontWeight: 700,
                    fontSize: '13.5px',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                gap: '12px',
                justifyContent: 'center',
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                onClick={this.handleReload}
                style={{
                  minHeight: '44px',
                  padding: '10px 20px',
                  background: 'var(--ink, #0f172a)',
                  color: 'var(--paper, #ffffff)',
                  border: 'none',
                  borderRadius: '4px',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: 'pointer',
                }}
              >
                Reload page
              </button>
              <button
                type="button"
                onClick={this.handlePromptClear}
                style={{
                  minHeight: '44px',
                  padding: '10px 20px',
                  background: 'transparent',
                  color: 'var(--danger, #dc2626)',
                  border: '1px solid var(--danger, #dc2626)',
                  borderRadius: '4px',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: 'pointer',
                }}
              >
                Clear data and reload
              </button>
            </div>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
