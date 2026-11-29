import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { ErrorBoundary } from './ErrorBoundary';
import { safeStorage } from '../lib/storage/safeStorage';

describe('ErrorBoundary', () => {
  beforeEach(() => {
    (globalThis as unknown as { window: { location: { reload: () => void }; localStorage: { clear: () => void } } }).window = {
      location: { reload: vi.fn() },
      localStorage: { clear: vi.fn() },
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('updates state via getDerivedStateFromError', () => {
    const error = new Error('Test crash');
    const newState = ErrorBoundary.getDerivedStateFromError(error);
    expect(newState).toEqual({ hasError: true, error, showClearConfirm: false });
  });

  it('logs uncaught error in componentDidCatch', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const boundary = new ErrorBoundary({ children: null });
    const err = new Error('Crash');
    const info = { componentStack: 'stack-trace' };
    boundary.componentDidCatch(err, info);
    expect(errorSpy).toHaveBeenCalledWith('Uncaught error caught by ErrorBoundary:', err, info);
    errorSpy.mockRestore();
  });

  it('renders recovery screen when state has error without confirm dialog initially', () => {
    const boundary = new ErrorBoundary({ children: React.createElement('div', null, 'Child') });
    boundary.state = { hasError: true, error: new Error('Crash'), showClearConfirm: false };
    const rendered = boundary.render() as React.ReactElement<{ role?: string }>;
    expect(rendered.type).toBe('div');
    expect(rendered.props.role).toBe('alert');
    expect(JSON.stringify(rendered)).toContain('Clear data and reload');
    expect(JSON.stringify(rendered)).not.toContain('Confirm data reset');
  });

  it('renders confirmation box when showClearConfirm is true', () => {
    const boundary = new ErrorBoundary({ children: null });
    boundary.state = { hasError: true, error: new Error('Crash'), showClearConfirm: true };
    const rendered = boundary.render() as React.ReactElement;
    expect(rendered).toBeDefined();
    expect(JSON.stringify(rendered)).toContain('Confirm data reset');
    expect(JSON.stringify(rendered)).toContain('Yes, wipe data and reload');
    expect(JSON.stringify(rendered)).toContain('Cancel');
  });

  it('clears storage and reloads only on confirmed clear', () => {
    const clearSpy = vi.spyOn(safeStorage, 'clear');
    const reloadMock = vi.fn();
    (globalThis as unknown as { window: { location: { reload: () => void }; localStorage: { clear: () => void } } }).window = {
      location: { reload: reloadMock },
      localStorage: { clear: vi.fn() },
    };

    const boundary = new ErrorBoundary({ children: null });
    boundary.handleConfirmedClear();

    expect(clearSpy).toHaveBeenCalled();
    expect(reloadMock).toHaveBeenCalled();
    clearSpy.mockRestore();
  });
});
