import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  hasError: boolean;
  message?: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="max-w-md text-center">
            <div className="mx-auto h-12 w-12 rounded-xl bg-error-50 text-error-600 dark:bg-error-700/25 dark:text-error-100 flex items-center justify-center text-2xl font-bold">
              !
            </div>
            <h2 className="mt-4 text-lg font-semibold text-primary dark:text-gray-100">Something went wrong</h2>
            <p className="mt-1 text-sm text-muted dark:text-gray-400">
              {this.state.message || 'An unexpected error occurred while rendering this view.'}
            </p>
            <button
              onClick={() => this.setState({ hasError: false, message: undefined })}
              className="mt-5 inline-flex items-center justify-center h-10 px-4 rounded-lg bg-brand-500 text-white text-sm font-medium hover:bg-brand-600 transition-colors"
            >
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
