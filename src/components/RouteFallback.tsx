import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, RefreshCw, WifiOff } from 'lucide-react';

/**
 * A lazy route only loads while its code chunk is reachable. Offline, a route
 * that has never been opened on this device cannot download its chunk, and
 * React would otherwise render nothing at all. This boundary catches that and
 * shows an offline notice instead of a blank page.
 */
function isChunkLoadFailure(error: Error): boolean {
  return /dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError/i.test(
    `${error.name} ${error.message}`,
  );
}

function RouteFallback({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  const chunkFailure = isChunkLoadFailure(error);

  if (!chunkFailure) {
    return (
      <div className="mx-auto max-w-[720px] px-3 py-6">
        <div className="border border-line bg-white">
          <div className="border-b border-line bg-[#F7F9FC] px-4 py-2.5 font-semibold text-navy">
            Something went wrong
          </div>
          <div className="space-y-3 p-4">
            <p className="flex items-start gap-2 text-[14px] text-slate">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-[#8f2626]" />
              <span>This screen could not be displayed. Your records are stored on this device and are unaffected.</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" onClick={onRetry}>
                <RefreshCw size={16} /> Try again
              </button>
              <Link to="/app" className="btn btn-outline no-underline">
                Go to dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[720px] px-3 py-6">
      <div className="border border-line bg-white">
        <div className="border-b border-line bg-[#F7F9FC] px-4 py-2.5 font-semibold text-navy">
          {offline ? 'This page is not available offline' : 'This page could not be loaded'}
        </div>
        <div className="space-y-3 p-4">
          <h1 className="flex items-center gap-2 text-[22px]">
            <WifiOff size={20} className="text-[#8a5400]" />
            {offline ? 'You are offline' : 'The page failed to load'}
          </h1>
          {offline ? (
            <p className="text-[14px] text-slate">
              This page has not been opened on this device yet, so its files are not cached. Pages you
              have already visited still work, and new bookings are saved locally and marked{' '}
              <strong>provisional</strong> until the connection returns.
            </p>
          ) : (
            <p className="text-[14px] text-slate">
              The application files for this page could not be downloaded. This usually means the
              deployment was updated while this tab was open. Reload to fetch the current version.
            </p>
          )}
          <div className="notice-box">
            <AlertCircle size={17} className="mt-0.5 shrink-0 text-[#8a5400]" />
            <p className="text-[13px] text-[#6b4700]">
              Nothing is lost: changes are held in local storage on this device and verified when the
              connection returns.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onRetry();
                window.location.reload();
              }}
            >
              <RefreshCw size={16} /> Reload
            </button>
            <Link to="/app" className="btn btn-outline no-underline">
              Go to dashboard
            </Link>
            <Link to="/" className="btn btn-outline no-underline">
              Home page
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export class RouteErrorBoundary extends Component<
  { children: ReactNode; resetKey: string },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep the failure visible in the console for diagnostics; the UI explains it.
    console.error('Route render failed:', error, info.componentStack);
  }

  componentDidUpdate(previous: { resetKey: string }) {
    if (previous.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <RouteFallback error={this.state.error} onRetry={() => this.setState({ error: null })} />
      );
    }
    return this.props.children;
  }
}
