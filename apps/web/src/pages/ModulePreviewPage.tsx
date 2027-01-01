import { Link } from 'react-router';
import { ArrowLeft, CircleDashed } from 'lucide-react';
import { ModuleMiniPreview } from '../components/visuals/ModuleMiniPreview';
import { Badge, InlineAlert } from '../components/ui';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export interface ModulePreviewPageProps {
  readonly routePath: string;
  readonly title: string;
  readonly phase: string;
  readonly summary: string;
  readonly deliverables: readonly string[];
  readonly boundaryNote: string;
}

export function ModulePreviewPage({
  routePath,
  title,
  phase,
  summary,
  deliverables,
  boundaryNote,
}: ModulePreviewPageProps) {
  useDocumentTitle(`${title} — AirWrite`);
  const isDarkPreview = routePath === '/app/math';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-border bg-surface p-6 shadow-subtle sm:p-8 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <Badge tone="neutral">
            <CircleDashed className="size-3" aria-hidden="true" />
            <span>Upcoming · {phase}</span>
          </Badge>
          <h1 className="font-serif text-4xl font-normal tracking-tight text-ink">
            {title}
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted-text">{summary}</p>
        </div>

        <div
          className={
            isDarkPreview
              ? 'drafting-lines-dark flex h-40 items-center justify-center rounded-xl border border-secondary/20 bg-primary-deep p-5 lg:col-span-5'
              : 'drafting-grid flex h-40 items-center justify-center rounded-xl border border-border bg-canvas p-5 lg:col-span-5'
          }
        >
          <div className="w-full max-w-[240px]">
            <ModuleMiniPreview path={routePath} />
          </div>
        </div>
      </div>

      <InlineAlert tone="info" title="Not implemented yet">
        Scheduled for {phase}. No fake controls or simulated outputs are rendered yet.
      </InlineAlert>

      <div className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 font-serif text-2xl font-normal text-ink">Scope</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {deliverables.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2.5 rounded-xl border border-border bg-canvas px-4 py-3 text-sm text-ink"
            >
              <span
                aria-hidden="true"
                className="mt-2 size-1.5 shrink-0 rounded-full bg-primary"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-xs leading-relaxed text-muted-text">
        <strong className="font-medium text-ink">Boundary: </strong>
        {boundaryNote}
      </p>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Link
          to="/app"
          className="aw-btn group inline-flex min-h-10 items-center gap-2 rounded-full border border-primary bg-primary px-5 text-sm font-medium text-on-primary no-underline hover:bg-primary-hover"
        >
          <ArrowLeft
            className="size-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
            aria-hidden="true"
          />
          <span>Dashboard</span>
        </Link>
        <Link
          to="/app/settings"
          className="aw-btn inline-flex min-h-10 items-center rounded-full border border-border-strong bg-surface px-5 text-sm font-medium text-ink no-underline hover:border-secondary hover:bg-sage-tint"
        >
          Diagnostics
        </Link>
      </div>
    </div>
  );
}
