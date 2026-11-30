import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Error is intentionally not sent anywhere to preserve zero-telemetry privacy.
  }

  private handleWindowError = (event: ErrorEvent) => {
    const message = typeof event?.message === 'string' ? event.message : '';
    if (message.includes('ResizeObserver loop')) {
      return;
    }
    this.setState({ hasError: true });
  };

  private handleUnhandledRejection = (event: PromiseRejectionEvent) => {
    const reason = event?.reason;
    const message =
      reason && typeof reason === 'object' && 'message' in reason
        ? String((reason as { message?: unknown }).message ?? '')
        : String(reason ?? '');
    if (message.includes('ResizeObserver loop')) {
      return;
    }
    this.setState({ hasError: true });
  };

  componentDidMount(): void {
    try {
      window.addEventListener('error', this.handleWindowError);
      window.addEventListener('unhandledrejection', this.handleUnhandledRejection);
    } catch {
      // Ignore if window listener registration is restricted
    }
  }

  componentWillUnmount(): void {
    try {
      window.removeEventListener('error', this.handleWindowError);
      window.removeEventListener('unhandledrejection', this.handleUnhandledRejection);
    } catch {
      // Ignore cleanup errors
    }
  }

  private handleReload = () => {
    try {
      window.location.reload();
    } catch {
      this.setState({ hasError: false });
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen-safe flex items-center justify-center bg-[var(--steady-bg)] text-[var(--steady-text)] px-5 py-10 pt-safe pb-safe">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--steady-border)] bg-[var(--steady-surface)] p-6 text-center space-y-4">
            <h1 className="font-serif-display text-2xl font-semibold text-[var(--steady-text)]">
              Something unexpected happened
            </h1>
            <p className="text-sm text-[var(--steady-text-muted)] leading-relaxed">
              Your saved data stays on this device. Reloading the page usually clears things up.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[48px] inline-flex items-center justify-center rounded-xl bg-[var(--steady-accent)] text-[var(--steady-accent-fg)] px-4 py-3 text-base font-medium hover:opacity-90 transition-opacity cursor-pointer"
            >
              Reload
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
