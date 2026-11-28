import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { ErrorBoundary } from './ErrorBoundary';

describe('ErrorBoundary', () => {
  it('updates state via getDerivedStateFromError', () => {
    const error = new Error('Test crash');
    const newState = ErrorBoundary.getDerivedStateFromError(error);
    expect(newState).toEqual({ hasError: true, error });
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

  it('renders recovery screen when state has error', () => {
    const boundary = new ErrorBoundary({ children: React.createElement('div', null, 'Child') });
    boundary.state = { hasError: true, error: new Error('Crash') };
    const rendered = boundary.render() as React.ReactElement<{ role?: string }>;
    expect(rendered.type).toBe('div');
    expect(rendered.props.role).toBe('alert');
  });
});
