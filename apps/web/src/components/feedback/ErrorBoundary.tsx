import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@/components/ui';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error boundary captures UI crashes cleanly for user recovery
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[280px] flex-col items-center justify-center gap-4 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
          <div className="flex flex-col gap-1">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Something went wrong
            </h2>
            <p className="max-w-[420px] text-[14px] text-[var(--text-secondary)]">
              {this.state.message}
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => this.setState({ hasError: false, message: '' })}
          >
            Try again
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
