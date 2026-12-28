import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTE_URL } from '@/constants/route-url';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled application error:', error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false });
    window.location.assign(ROUTE_URL.DASHBOARD);
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="bg-background flex min-h-screen flex-col items-center justify-center px-6 py-12 text-center"
      >
        <div className="surface border-border/60 w-full max-w-md space-y-6 rounded-2xl border p-8">
          <div className="bg-destructive/10 text-destructive mx-auto grid h-14 w-14 place-items-center rounded-2xl">
            <AlertTriangle className="h-7 w-7" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <p className="text-muted-foreground font-mono text-[11px] font-semibold tracking-[0.2em] uppercase">
              Unexpected Error
            </p>
            <h1 className="font-display text-foreground text-2xl font-bold tracking-tight">
              Something broke mid-set.
            </h1>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Your workout data is safe. Try recovering this view or reload the
              app.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Button
              type="button"
              onClick={this.handleReset}
              className="glow-primary"
            >
              Try Again
            </Button>
            <Button type="button" variant="outline" onClick={this.handleReload}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Reload
            </Button>
            <Button type="button" variant="ghost" onClick={this.handleGoHome}>
              <Home className="h-4 w-4" aria-hidden="true" />
              Dashboard
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
