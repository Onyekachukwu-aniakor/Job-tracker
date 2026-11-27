import { Component, type ReactNode } from 'react';
import { RotateCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

const RELOAD_KEY = 'jt-chunk-reload';

/** A lazy page chunk that no longer exists (the app was redeployed while this tab was open). */
const isChunkError = (error: Error) =>
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
    error.message,
  );

/** Catches render errors so a bug shows a friendly screen instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(error);
    // After a redeploy, reload to pick up the new files (at most once per 30 s,
    // so a genuinely missing file can't cause a reload loop).
    if (isChunkError(error)) {
      try {
        const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
        if (Date.now() - last > 30_000) {
          sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
          window.location.reload();
        }
      } catch {
        /* storage unavailable: fall through to the error screen */
      }
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <div className="flex max-w-md flex-col items-center gap-4 rounded-4xl bg-surface p-8 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-terracotta-100 text-terracotta-700">
            <TriangleAlert className="size-6" strokeWidth={2.75} />
          </span>
          <h1 className="text-3xl">Something went wrong</h1>
          <p className="text-sm text-sand-800">
            The page hit an unexpected error. Your data is safe. Reload to try again.
          </p>
          <div className="flex gap-2">
            <Button onClick={() => window.location.reload()}>
              <RotateCw strokeWidth={2.75} /> Reload
            </Button>
            <Button variant="outline" onClick={() => window.location.assign('/')}>
              Dashboard
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
