import { RefreshCw } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  InlineAlert,
  LoadingState,
  StatusIndicator,
} from '../components/ui';
import { getEnv } from '../lib/env';
import { useApiHealth } from '../lib/useApiHealth';
import { useCameraReadiness } from '../lib/useCameraReadiness';
import { useDocumentTitle } from '../lib/useDocumentTitle';

const UPCOMING_PREFERENCES: readonly { readonly area: string; readonly phase: string }[] = [
  { area: 'Camera device selector, resolution & active region box', phase: 'Phase 3' },
  { area: 'Pinch hysteresis calibration & One Euro filter presets', phase: 'Phase 4' },
  { area: 'Ink colour presets, default brush width & autosave options', phase: 'Phase 4' },
  { area: 'Gesture remapping, dwell hold time, cooldown & handedness', phase: 'Phase 5' },
  { area: 'LLM provider status & explicit third-party consent toggle', phase: 'Phase 6' },
  { area: 'Full data export, deletion & optional account management', phase: 'Phase 9' },
];

export function SettingsPage() {
  useDocumentTitle('Settings — AirWrite');
  const { health, recheck } = useApiHealth();
  const { readiness, isChecking: checkingCamera, refresh: refreshCamera } = useCameraReadiness();
  const { apiBaseUrl } = getEnv();

  return (
    <div className="space-y-8">
      <section className="aw-enter space-y-2 border-b border-border pb-6">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-text">
          System · Settings
        </p>
        <h1 className="font-serif text-3xl font-normal tracking-[-0.02em] text-ink sm:text-4xl">
          Diagnostics &amp; Settings
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-muted-text">
          Live backend health and read-only browser camera checks.
        </p>
      </section>

      {/* Backend API Health — preserved full Phase 1 diagnostic */}
      <section aria-labelledby="settings-api-heading" className="aw-enter aw-enter-delay-1">
        <Card className="rounded-2xl">
          <CardHeader className="flex-wrap">
            <div className="space-y-1">
              <h2 id="settings-api-heading" className="font-serif text-2xl font-normal text-ink">
                Backend API Health
              </h2>
              <p className="font-mono text-xs text-muted-text">GET {apiBaseUrl}/health</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={recheck}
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
                      onClick={recheck}
                      leadingIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
                    >
                      Retry connection
                    </Button>
                  }
                />
                <p className="font-mono text-xs text-muted-text">Error code: {health.code}</p>
              </div>
            )}

            {health.kind === 'online' && (
              <div className="space-y-4">
                <InlineAlert tone="success" title="Connected to live API">
                  All values below come directly from{' '}
                  <code className="font-mono">{apiBaseUrl}/health</code>.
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

      {/* Read-only camera environment check */}
      <section aria-labelledby="settings-camera-heading" className="aw-enter aw-enter-delay-2">
        <Card className="rounded-2xl">
          <CardHeader className="flex-wrap">
            <div className="space-y-1">
              <h2 id="settings-camera-heading" className="font-serif text-2xl font-normal text-ink">
                Camera Environment Check
              </h2>
              <p className="text-xs text-muted-text">
                Read-only capability probe. Does not call getUserMedia or activate your camera.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={refreshCamera}
              leadingIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
            >
              Refresh check
            </Button>
          </CardHeader>
          <CardBody className="space-y-4">
            {checkingCamera ? (
              <LoadingState label="Inspecting browser camera capabilities..." />
            ) : readiness ? (
              <>
                <p className="text-sm text-ink">{readiness.summary}</p>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-md border border-border bg-canvas px-3.5 py-2.5">
                    <dt className="text-xs text-muted-text">Secure context</dt>
                    <dd className="mt-0.5 font-mono text-sm text-ink">
                      {readiness.isSecureContext ? 'yes' : 'no'}
                    </dd>
                  </div>
                  <div className="rounded-md border border-border bg-canvas px-3.5 py-2.5">
                    <dt className="text-xs text-muted-text">getUserMedia API</dt>
                    <dd className="mt-0.5 font-mono text-sm text-ink">
                      {readiness.supportsMediaDevices ? 'available' : 'missing'}
                    </dd>
                  </div>
                  <div className="rounded-md border border-border bg-canvas px-3.5 py-2.5">
                    <dt className="text-xs text-muted-text">Permission query</dt>
                    <dd className="mt-0.5 font-mono text-sm text-ink">{readiness.permission}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <ErrorState
                title="Capability check unavailable"
                message="Could not inspect browser camera support in this environment."
              />
            )}
          </CardBody>
        </Card>
      </section>

      {/* Upcoming preferences (no dead toggles) */}
      <section aria-labelledby="settings-upcoming-heading" className="aw-enter aw-enter-delay-3">
        <Card className="rounded-2xl">
          <CardHeader>
            <div className="space-y-1">
              <h2 id="settings-upcoming-heading" className="font-serif text-2xl font-normal text-ink">
                Upcoming Preferences
              </h2>
              <p className="text-xs text-muted-text">
                Controls are rendered only when their underlying module is implemented.
              </p>
            </div>
          </CardHeader>
          <CardBody className="divide-y divide-border p-0">
            {UPCOMING_PREFERENCES.map((pref) => (
              <div
                key={pref.area}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-sm"
              >
                <span className="text-ink">{pref.area}</span>
                <Badge tone="neutral">{pref.phase}</Badge>
              </div>
            ))}
          </CardBody>
        </Card>
      </section>
    </div>
  );
}
