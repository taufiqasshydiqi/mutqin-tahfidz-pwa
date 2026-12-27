import React from 'react';

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('Mutqin UI Error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-6"
          style={{
            backgroundColor: 'var(--color-bg-canvas)',
            color: 'var(--color-text-primary)',
          }}
        >
          <div className="w-full max-w-[380px] m-card p-6 text-center space-y-4">
            <h1 className="text-base font-bold">Terjadi Gangguan Tampilan</h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
              Hafalanmu tetap aman tersimpan di akun cloud. Muat ulang halaman untuk melanjutkan.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="m-btn m-btn-primary w-full py-2.5 rounded-[12px] text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--color-accent-solid)' }}
            >
              Muat Ulang Mutqin
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
