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
            backgroundColor: 'var(--bg-canvas)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="w-full max-w-[380px] sheet-sculpt p-6 text-center space-y-4">
            <h1 className="text-base font-bold tracking-[-0.02em]">Terjadi Gangguan Tampilan</h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Hafalanmu tetap aman tersimpan di akun cloud. Muat ulang halaman untuk melanjutkan.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-base btn-primary w-full h-10 rounded-full text-xs font-semibold"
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
