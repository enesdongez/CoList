import React from 'react';
import { getFriendlyErrorMessage } from '../lib/firestoreError';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: getFriendlyErrorMessage(error),
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Uygulama hatası:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F8FA] dark:bg-[#0B0F14] px-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-6">
            <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Bir sorun oluştu
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {this.state.errorMessage || 'Beklenmeyen bir hata nedeniyle ekran yüklenemedi.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium transition-colors"
            >
              Sayfayı Yenile
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
