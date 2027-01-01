import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { ThemeToggle } from '../components/ThemeToggle';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page not found — AirWrite');

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-canvas px-5 py-16 text-center text-ink">
      <div className="fixed top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="aw-enter max-w-md space-y-5">
        <div className="flex justify-center">
          <BrandMark className="size-9" />
        </div>
        <p className="font-mono text-xs uppercase tracking-widest text-muted-text">Error 404</p>
        <h1 className="font-serif text-4xl font-normal tracking-[-0.02em] text-ink">
          Page not found
        </h1>
        <p className="text-sm leading-relaxed text-muted-text">
          That route does not exist in AirWrite.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="aw-btn group inline-flex min-h-10 items-center gap-2 rounded-full border border-primary bg-primary px-5 text-sm font-medium text-on-primary no-underline hover:bg-primary-hover"
          >
            <ArrowLeft
              className="size-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            <span>Landing page</span>
          </Link>
          <Link
            to="/app"
            className="aw-btn inline-flex min-h-10 items-center rounded-full border border-border-strong bg-surface px-5 text-sm font-medium text-ink no-underline hover:border-secondary hover:bg-sage-tint"
          >
            Open Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
