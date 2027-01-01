import { Link } from 'react-router';
import { ArrowRight, ArrowUpRight, Camera, RefreshCw, Server } from 'lucide-react';
import {
  EmptyCanvasGraphic,
  EmptyDocsGraphic,
  ModuleMiniPreview,
} from '../components/visuals/ModuleMiniPreview';
import { cn } from '../lib/cn';
import { APP_NAV_ITEMS } from '../lib/navigation';
import { useApiHealth } from '../lib/useApiHealth';
import { useCameraReadiness } from '../lib/useCameraReadiness';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function DashboardPage() {
  useDocumentTitle('Dashboard — AirWrite');
  const { health, recheck } = useApiHealth();
  const { readiness, isChecking: checkingCamera, refresh: refreshCamera } = useCameraReadiness();

  const modules = APP_NAV_ITEMS.filter(
    (item) => item.path !== '/app' && item.path !== '/app/settings',
  );

  return (
    <div className="space-y-8">
      {/* Dramatic Deep-Forest Creative Welcome Hero */}
      <section className="aw-enter aw-forest-stage drafting-lines-dark relative overflow-hidden rounded-2xl border border-primary-deep px-6 py-8 text-canvas shadow-elevated sm:px-8 sm:py-10">
        <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="space-y-2.5">
            <p className="font-mono text-[11px] uppercase tracking-widest text-highlight">
              Workspace
            </p>
            <h1 className="font-serif text-4xl font-normal tracking-[-0.02em] text-canvas sm:text-5xl">
              Welcome to AirWrite
            </h1>
            <p className="max-w-md text-sm text-secondary">
              Start a session or explore any module below.
            </p>
          </div>

          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center lg:flex-col lg:items-end">
            <Link
              to="/app/studio"
              className="aw-btn group inline-flex min-h-12 items-center gap-2 rounded-full bg-highlight px-6 text-sm font-medium text-ink no-underline"
            >
              <span>New Session</span>
              <ArrowRight
                className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>

            {/* Compact real readiness pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={refreshCamera}
                title="Refresh read-only camera check"
                className="aw-btn inline-flex min-h-8 items-center gap-1.5 rounded-full border border-secondary/35 bg-primary-deep/60 px-3 text-xs text-canvas hover:border-highlight/60 cursor-pointer"
              >
                <Camera className="size-3.5 text-highlight" aria-hidden="true" />
                <span>
                  {checkingCamera
                    ? 'Camera: Checking'
                    : readiness?.status === 'ready'
                      ? 'Camera ready'
                      : readiness?.status === 'needs_permission'
                        ? 'Camera: Phase 3'
                        : readiness?.status === 'blocked'
                          ? 'Camera blocked'
                          : 'Camera unavailable'}
                </span>
              </button>

              <Link
                to="/app/settings"
                className="aw-btn inline-flex min-h-8 items-center gap-1.5 rounded-full border border-secondary/35 bg-primary-deep/60 px-3 text-xs text-canvas no-underline hover:border-highlight/60"
              >
                <Server className="size-3.5 text-highlight" aria-hidden="true" />
                <span>
                  {health.kind === 'loading' && 'API checking'}
                  {health.kind === 'online' && 'API online'}
                  {health.kind === 'offline' && 'API offline'}
                </span>
              </Link>

              <button
                type="button"
                onClick={recheck}
                aria-label="Recheck backend API status"
                className="aw-btn inline-flex size-8 items-center justify-center rounded-full border border-secondary/35 bg-primary-deep/60 text-canvas hover:border-highlight/60 cursor-pointer"
              >
                <RefreshCw
                  className={cn('size-3.5', health.kind === 'loading' && 'animate-spin')}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Continue working + Recent work (honest empty states with custom art) */}
      <section className="aw-enter aw-enter-delay-1 grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-surface p-6 transition-shadow duration-200 hover:shadow-subtle">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-2xl font-normal text-ink">Continue working</h2>
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-text">
              Local draft
            </span>
          </div>
          <div className="flex flex-col items-start gap-4 rounded-xl border border-dashed border-border-strong bg-canvas px-5 py-6 sm:flex-row sm:items-center">
            <EmptyCanvasGraphic />
            <div className="space-y-1">
              <p className="text-sm font-medium text-ink">No active session yet</p>
              <p className="text-xs text-muted-text">
                Autosaved drafts appear here starting in Phase 4.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-surface p-6 transition-shadow duration-200 hover:shadow-subtle">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-2xl font-normal text-ink">Recent work</h2>
            <Link
              to="/app/history"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>History</span>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="flex flex-col items-start gap-4 rounded-xl border border-dashed border-border-strong bg-canvas px-5 py-6 sm:flex-row sm:items-center">
            <EmptyDocsGraphic />
            <div className="space-y-1">
              <p className="text-sm font-medium text-ink">No saved documents yet</p>
              <p className="text-xs text-muted-text">
                Your writing, math, and diagrams will list here.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Visual Module Gallery */}
      <section aria-labelledby="modules-gallery-heading" className="aw-enter aw-enter-delay-2 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="modules-gallery-heading" className="font-serif text-2xl font-normal text-ink">
            Modules
          </h2>
          <span className="font-mono text-xs text-muted-text">Illustrative previews</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((item) => {
            const Icon = item.icon;
            const isDarkTile = item.path === '/app/math';
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  'aw-card-lift group flex flex-col justify-between gap-4 rounded-2xl border p-5 no-underline',
                  isDarkTile
                    ? 'border-primary bg-primary text-canvas hover:shadow-stage'
                    : 'border-border bg-surface text-ink hover:border-secondary hover:shadow-elevated',
                )}
              >
                <div
                  className={cn(
                    'flex h-24 items-center justify-center overflow-hidden rounded-xl border px-4',
                    isDarkTile
                      ? 'drafting-lines-dark border-primary-deep bg-primary-deep'
                      : 'drafting-grid border-border bg-canvas',
                  )}
                >
                  <ModuleMiniPreview path={item.path} />
                </div>

                <div className="flex items-end justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Icon
                        className={cn(
                          'size-4 shrink-0',
                          isDarkTile ? 'text-highlight' : 'text-primary',
                        )}
                        aria-hidden="true"
                      />
                      <span
                        className={cn(
                          'font-serif text-xl',
                          isDarkTile ? 'text-canvas' : 'text-ink',
                        )}
                      >
                        {item.label}
                      </span>
                    </div>
                    <p
                      className={cn(
                        'font-mono text-[10px] uppercase tracking-wider',
                        isDarkTile ? 'text-highlight' : 'text-muted-text',
                      )}
                    >
                      {item.phase}
                    </p>
                  </div>
                  <ArrowUpRight
                    className={cn(
                      'size-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
                      isDarkTile ? 'text-highlight' : 'text-primary',
                    )}
                    aria-hidden="true"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
