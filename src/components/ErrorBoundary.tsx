import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ShieldAlert, RotateCcw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
  compact?: boolean;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected institutional interface error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let displayMessage = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && parsed.error) {
          displayMessage = `${parsed.error} (${parsed.operationType || 'read'} · ${parsed.path || 'ledger'})`;
        }
      } catch {
        // Not a JSON FirestoreErrorInfo string
      }

      const isOfflineChunkError =
        /dynamically imported module|loading chunk|failed to fetch/i.test(displayMessage);

      return (
        <div
          className={`${
            this.props.compact ? 'py-16' : 'min-h-screen'
          } flex items-center justify-center bg-[#F8FAFC] p-6`}
        >
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
            <div className="mx-auto w-12 h-12 rounded-xl bg-[#0A2A5E]/10 text-[#0A2A5E] flex items-center justify-center mb-4">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h1 className="font-serif text-2xl font-semibold text-slate-900 mb-2">
              {isOfflineChunkError ? 'Route Temporarily Unavailable' : 'Session Verification Interrupted'}
            </h1>
            <p className="text-sm text-slate-600 mb-6 break-words">
              {isOfflineChunkError
                ? 'This module could not be loaded cleanly. Retry now or return to your primary Heritage Capital Trust workspace.'
                : displayMessage}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A2A5E] text-white text-sm font-medium hover:bg-[#1E4B8F] transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Retry View
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.assign('/');
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Return Home
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
