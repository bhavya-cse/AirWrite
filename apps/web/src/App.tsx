import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { ApiError, fetchApiHealth, type HealthResponse } from './lib/api';
import { getEnv } from './lib/env';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ErrorState,
  InlineAlert,
  Input,
  LoadingState,
  StatusIndicator,
} from './components/ui';

type HealthState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'online'; readonly data: HealthResponse }
  | { readonly kind: 'offline'; readonly message: string; readonly code: string };

interface Swatch {
  readonly name: string;
  readonly hex: string;
  readonly role: string;
  readonly className: string;
}

const PALETTE_SWATCHES: readonly Swatch[] = [
  { name: 'Background', hex: '#F7F7F2', role: 'Canvas surface', className: 'bg-canvas border-border-strong' },
  { name: 'Surface', hex: '#FFFFFF', role: 'Cards & panels', className: 'bg-surface border-border-strong' },
  { name: 'Ink', hex: '#202522', role: 'Primary text', className: 'bg-ink border-ink' },
  { name: 'Primary', hex: '#244B3B', role: 'Actions & focus', className: 'bg-primary border-primary' },
  { name: 'Secondary', hex: '#A7B9A5', role: 'Fills & accents only', className: 'bg-secondary border-secondary' },
  { name: 'Highlight', hex: '#C3C99B', role: 'Selection & highlights', className: 'bg-highlight border-highlight' },
  { name: 'Border', hex: '#E8E9E2', role: 'Hairline dividers', className: 'bg-border border-border-strong' },
  { name: 'Muted text', hex: '#666C65', role: 'Small secondary (WCAG AA)', className: 'bg-muted-text border-muted-text' },
  { name: 'Error', hex: '#9A3B2E', role: 'Errors & offline state', className: 'bg-error border-error' },
];

export function App() {
  const [health, setHealth] = useState<HealthState>({ kind: 'loading' });
  const [sampleInput, setSampleInput] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const { apiBaseUrl } = getEnv();

  const runHealthCheck = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setHealth({ kind: 'loading' });

    try {
      const data = await fetchApiHealth(controller.signal);
      if (!controller.signal.aborted) {
        setHealth({ kind: 'online', data });
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      if (!controller.signal.aborted) {
        if (error instanceof ApiError) {
          setHealth({ kind: 'offline', message: error.message, code: error.code });
        } else {
          setHealth({
            kind: 'offline',
            message: 'An unexpected error occurred while checking the API.',
            code: 'unknown_error',
          });
        }
      }
    }
  }, []);

  useEffect(() => {
    void runHealthCheck();
    return () => {
      abortRef.current?.abort();
    };
  }, [runHealthCheck]);

  const inputError =
    sampleInput.length > 0 && sampleInput.trim().length < 3
      ? 'Enter at least 3 characters to preview valid input state.'
      : undefined;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary focus:border focus:border-primary"
      >
        Skip to main content
      </a>

      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-baseline gap-3">
            <span className="font-serif text-2xl font-medium tracking-tight text-ink">
              AirWrite
            </span>
            <Badge tone="neutral">Phase 1 · Foundation</Badge>
          </div>
          <div className="flex items-center gap-3">
            {health.kind === 'loading' && (
              <StatusIndicator status="loading" label="Checking API" />
            )}
            {health.kind === 'online' && (
              <StatusIndicator status="online" label="API online" />
            )}
            {health.kind === 'offline' && (
              <StatusIndicator status="offline" label="API offline" />
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-5xl space-y-8 px-5 py-10 sm:px-8">
        <section className="space-y-3 border-b border-border pb-8">
          <p className="font-mono text-xs uppercase tracking-wider text-muted-text">
            Your hands are the interface.
          </p>
          <h1 className="font-serif text-4xl font-normal leading-tight tracking-tight text-ink sm:text-5xl">
            Foundation &amp; Design System
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-text">
            Monorepo scaffolding, strict tooling, design tokens, base accessible components, and a
            live backend health check. Navigation links for Studio, Control, Intelligence, Math, and
            Diagrams will be added only as each phase is implemented.
          </p>
        </section>

        <section aria-labelledby="api-health-heading" className="space-y-4">
          <Card>
            <CardHeader className="flex-wrap">
              <div className="space-y-1">
                <h2 id="api-health-heading" className="font-serif text-2xl font-normal text-ink">
                  Backend API Health
                </h2>
                <p className="font-mono text-xs text-muted-text">GET {apiBaseUrl}/health</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void runHealthCheck()}
                isLoading={health.kind === 'loading'}
                leadingIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
              >
                Recheck
              </Button>
            </CardHeader>
            <CardBody className="space-y-4">
              {health.kind === 'loading' && (
                <LoadingState label="Requesting live status from the FastAPI backend..." />
              )}

              {health.kind === 'offline' && (
                <div className="space-y-3">
                  <ErrorState
                    title="Backend API is unreachable"
                    message={health.message}
                    action={
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => void runHealthCheck()}
                        leadingIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
                      >
                        Retry connection
                      </Button>
                    }
                  />
                  <p className="font-mono text-xs text-muted-text">
                    Error code: {health.code}
                  </p>
                </div>
              )}

              {health.kind === 'online' && (
                <div className="space-y-4">
                  <InlineAlert tone="success" title="Connected to live API">
                    All values below come directly from <code className="font-mono">{apiBaseUrl}/health</code>.
                    No simulated metrics are displayed.
                  </InlineAlert>

                  <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-md border border-border bg-canvas px-3.5 py-2.5">
                      <dt className="text-xs text-muted-text">Service</dt>
                      <dd className="mt-0.5 font-mono text-sm text-ink">{health.data.service}</dd>
                    </div>
                    <div className="rounded-md border border-border bg-canvas px-3.5 py-2.5">
                      <dt className="text-xs text-muted-text">Version</dt>
                      <dd className="mt-0.5 font-mono text-sm text-ink">{health.data.version}</dd>
                    </div>
                    <div className="rounded-md border border-border bg-canvas px-3.5 py-2.5">
                      <dt className="text-xs text-muted-text">Environment</dt>
                      <dd className="mt-0.5 font-mono text-sm text-ink">{health.data.environment}</dd>
                    </div>
                    <div className="rounded-md border border-border bg-canvas px-3.5 py-2.5">
                      <dt className="text-xs text-muted-text">Database</dt>
                      <dd className="mt-0.5 font-mono text-sm text-ink">{health.data.database}</dd>
                    </div>
                  </dl>

                  <div className="space-y-2 border-t border-border pt-4">
                    <h3 className="text-xs font-medium text-ink">Model readiness</h3>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(health.data.models).map(([name, state]) => (
                        <StatusIndicator
                          key={name}
                          status="pending"
                          label={`${name}: ${state}`}
                        />
                      ))}
                    </div>
                  </div>

                  <p className="font-mono text-xs text-muted-text">
                    Checked at: {health.data.timestamp}
                  </p>
                </div>
              )}
            </CardBody>
          </Card>
        </section>

        <section aria-labelledby="typography-heading" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="space-y-1">
                <h2 id="typography-heading" className="font-serif text-2xl font-normal text-ink">
                  Typography
                </h2>
                <p className="text-xs text-muted-text">
                  Self-hosted variable fonts loaded locally without external CDNs.
                </p>
              </div>
            </CardHeader>
            <CardBody className="space-y-5">
              <div className="space-y-1 border-b border-border pb-4">
                <span className="font-mono text-xs text-muted-text">Newsreader — Headings</span>
                <p className="font-serif text-3xl leading-tight text-ink">
                  Quiet precision for hand-led thought.
                </p>
              </div>
              <div className="space-y-1 border-b border-border pb-4">
                <span className="font-mono text-xs text-muted-text">Instrument Sans — Interface</span>
                <p className="font-sans text-sm leading-relaxed text-ink">
                  Clean, legible controls tuned for sustained writing and diagramming sessions.
                </p>
              </div>
              <div className="space-y-1">
                <span className="font-mono text-xs text-muted-text">JetBrains Mono — Readouts</span>
                <p className="font-mono text-sm text-ink">
                  pinch_ratio=0.28 · state=HOVER · 30.0 Hz
                </p>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <div className="space-y-1">
                <h2 className="font-serif text-2xl font-normal text-ink">Palette Tokens</h2>
                <p className="text-xs text-muted-text">
                  Default Tailwind colours are disabled to keep hues strictly editorial.
                </p>
              </div>
            </CardHeader>
            <CardBody>
              <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {PALETTE_SWATCHES.map((swatch) => (
                  <li
                    key={swatch.hex}
                    className="flex items-center gap-3 rounded-md border border-border bg-canvas px-3 py-2"
                  >
                    <span
                      aria-hidden="true"
                      className={`size-7 shrink-0 rounded-sm border ${swatch.className}`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-ink truncate">{swatch.name}</p>
                      <p className="font-mono text-xs text-muted-text">{swatch.hex}</p>
                      <p className="text-xs text-muted-text truncate">{swatch.role}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        </section>

        <section aria-labelledby="components-heading">
          <Card>
            <CardHeader>
              <div className="space-y-1">
                <h2 id="components-heading" className="font-serif text-2xl font-normal text-ink">
                  Base Components
                </h2>
                <p className="text-xs text-muted-text">
                  Keyboard-accessible primitives with visible primary focus outlines and icon+text status.
                </p>
              </div>
            </CardHeader>
            <CardBody className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <Input
                  id="specimen-input"
                  label="Interactive input validation"
                  placeholder="Type at least 3 characters..."
                  value={sampleInput}
                  onChange={(event) => {
                    setSampleInput(event.target.value);
                  }}
                  error={inputError}
                  hint={
                    sampleInput.trim().length >= 3
                      ? 'Input meets the minimum length check.'
                      : 'Demonstrates label, hint, focus ring, and inline error state.'
                  }
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">Neutral</Badge>
                  <Badge tone="primary">Primary</Badge>
                  <Badge tone="highlight">Highlight</Badge>
                  <Badge tone="error">Error</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusIndicator status="online" label="Online" />
                  <StatusIndicator status="loading" label="Loading" />
                  <StatusIndicator status="pending" label="Not loaded" />
                  <StatusIndicator status="offline" label="Offline" />
                </div>
              </div>

              <div className="space-y-4">
                <EmptyState
                  title="No saved sessions yet"
                  description="Empty states remain honest until Phase 4 adds local IndexedDB drawing storage."
                />
                <InlineAlert tone="info" title="Privacy boundary">
                  Webcam frames never leave the browser and are never stored. Future recognition
                  endpoints will receive only rendered stroke data on explicit user action.
                </InlineAlert>
              </div>
            </CardBody>
          </Card>
        </section>
      </main>
    </div>
  );
}
