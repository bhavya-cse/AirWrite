import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ArrowUpRight, Lock, Menu, X } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { ThemeToggle } from '../components/ThemeToggle';
import { GestureShowcase } from '../components/visuals/GestureShowcase';
import { HeroStage } from '../components/visuals/HeroStage';
import { CreateVisual, DetectVisual, GestureVisual } from '../components/visuals/StepVisuals';
import {
  DiagramsPreview,
  IntelligencePreview,
  MathPreview,
  StudioPreview,
} from '../components/visuals/WorkspaceVisuals';
import { cn } from '../lib/cn';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { useMagnetic } from '../lib/useMagnetic';
import { useRevealOnScroll } from '../lib/useRevealOnScroll';

function Reveal({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string | undefined;
}) {
  const { ref, visible } = useRevealOnScroll<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={cn('aw-reveal', visible && 'aw-reveal-visible', className)}
    >
      {children}
    </div>
  );
}

const STEPS = [
  {
    index: '01',
    title: 'Detect',
    caption: '21 live hand landmarks.',
    visual: <DetectVisual />,
    delay: 'aw-reveal-d1',
  },
  {
    index: '02',
    title: 'Gesture',
    caption: 'Steady pinch intent.',
    visual: <GestureVisual />,
    delay: 'aw-reveal-d2',
  },
  {
    index: '03',
    title: 'Create',
    caption: 'Ink, math, and diagrams.',
    visual: <CreateVisual />,
    delay: 'aw-reveal-d3',
  },
] as const;

export function LandingPage() {
  useDocumentTitle('AirWrite — Your hands are the interface');
  const [menuOpen, setMenuOpen] = useState(false);
  const magneticCta = useMagnetic<HTMLAnchorElement>(4);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:border focus:border-primary focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary"
      >
        Skip to main content
      </a>

      {/* Minimal Header */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-canvas/90 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            to="/"
            className="group flex items-center gap-2.5 text-ink no-underline transition-opacity duration-150 hover:opacity-85"
          >
            <BrandMark />
            <span className="font-serif text-xl font-medium tracking-tight">AirWrite</span>
          </Link>

          <nav aria-label="Landing navigation" className="hidden items-center gap-8 md:flex">
            <a
              href="#how-it-works"
              className="aw-nav-link text-sm text-muted-text no-underline transition-colors duration-150 hover:text-ink"
            >
              How it works
            </a>
            <a
              href="#workspace"
              className="aw-nav-link text-sm text-muted-text no-underline transition-colors duration-150 hover:text-ink"
            >
              Workspace
            </a>
            <a
              href="#gestures"
              className="aw-nav-link text-sm text-muted-text no-underline transition-colors duration-150 hover:text-ink"
            >
              Gestures
            </a>
            <a
              href="#privacy"
              className="aw-nav-link text-sm text-muted-text no-underline transition-colors duration-150 hover:text-ink"
            >
              Privacy
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              to="/app"
              className="aw-btn group hidden min-h-9 items-center gap-1.5 rounded-full border border-primary bg-primary px-4 text-sm font-medium text-on-primary no-underline hover:bg-primary-hover sm:inline-flex"
            >
              <span>Open Dashboard</span>
              <ArrowRight
                className="size-3.5 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>

            <button
              type="button"
              onClick={() => {
                setMenuOpen((prev) => !prev);
              }}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-surface text-ink hover:bg-sage-tint md:hidden cursor-pointer"
            >
              {menuOpen ? (
                <X className="size-4" aria-hidden="true" />
              ) : (
                <Menu className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav
            aria-label="Mobile landing menu"
            className="border-t border-border bg-surface px-5 py-4 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {[
                { label: 'How it works', href: '#how-it-works' },
                { label: 'Workspace', href: '#workspace' },
                { label: 'Gestures', href: '#gestures' },
                { label: 'Privacy', href: '#privacy' },
              ].map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => {
                    setMenuOpen(false);
                  }}
                  className="flex min-h-11 items-center rounded-md px-3 text-sm text-ink no-underline hover:bg-canvas"
                >
                  {link.label}
                </a>
              ))}
              <Link
                to="/app"
                onClick={() => {
                  setMenuOpen(false);
                }}
                className="mt-2 flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-on-primary no-underline hover:bg-primary-hover"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main id="landing-main">
        {/* Hero */}
        <section className="aw-hero-ambient border-b border-border">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-12 lg:gap-8 lg:py-20">
            <div className="space-y-6 lg:col-span-5">
              <p className="aw-enter inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface/85 px-3 py-1 font-mono text-[11px] tracking-wider text-muted-text uppercase shadow-subtle">
                <span aria-hidden="true" className="aw-breath size-1.5 rounded-full bg-primary" />
                Browser-native vision
              </p>

              <h1 className="font-serif text-[2.5rem] font-normal leading-[0.96] tracking-[-0.02em] text-ink sm:text-6xl lg:text-[4.25rem]">
                <span className="aw-line-mask">
                  <span className="aw-line-inner sm:whitespace-nowrap">YOUR HANDS</span>
                </span>
                <span className="aw-line-mask">
                  <span className="aw-line-inner aw-line-d1">ARE THE</span>
                </span>
                <span className="aw-line-mask">
                  <span className="aw-line-inner aw-line-d2 italic text-primary">INTERFACE.</span>
                </span>
              </h1>

              <p className="aw-enter aw-enter-delay-2 max-w-md text-lg leading-snug text-muted-text">
                Write, create and interact without touching a screen.
              </p>

              <div className="aw-enter aw-enter-delay-3 flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                <a
                  ref={magneticCta.ref}
                  onPointerMove={magneticCta.onPointerMove}
                  onPointerLeave={magneticCta.onPointerLeave}
                  href="#how-it-works"
                  className="aw-magnetic aw-btn group inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-primary bg-primary px-6 text-sm font-medium text-on-primary no-underline hover:bg-primary-hover hover:shadow-elevated"
                >
                  <span>Explore AirWrite</span>
                  <ArrowRight
                    className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </a>
                <Link
                  to="/app"
                  className="aw-btn inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border-strong bg-surface px-6 text-sm font-medium text-ink no-underline hover:border-secondary hover:bg-sage-tint"
                >
                  <span>Open Dashboard</span>
                </Link>
              </div>
            </div>

            <div className="aw-enter aw-enter-delay-2 lg:col-span-7">
              <HeroStage />
            </div>
          </div>
        </section>

        {/* 1. How it works: Detect -> Gesture -> Create */}
        <section id="how-it-works" aria-labelledby="how-heading" className="bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
            <Reveal className="mb-12 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <h2 id="how-heading" className="font-serif text-4xl font-normal tracking-tight text-ink sm:text-5xl">
                How it works
              </h2>
              <p className="font-mono text-xs uppercase tracking-widest text-muted-text">
                Detect → Gesture → Create
              </p>
            </Reveal>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {STEPS.map((step) => (
                <Reveal key={step.index} className={step.delay}>
                  <div className="aw-card-lift group flex h-full flex-col gap-5 rounded-2xl border border-border bg-canvas p-4 hover:border-secondary hover:shadow-elevated">
                    <div className="overflow-hidden rounded-xl bg-surface p-2 transition-transform duration-300 ease-out group-hover:scale-[1.015]">
                      {step.visual}
                    </div>
                    <div className="flex items-baseline justify-between gap-3 px-2 pb-2">
                      <div>
                        <p className="font-serif text-2xl tracking-tight text-ink">{step.title}</p>
                        <p className="text-sm text-muted-text">{step.caption}</p>
                      </div>
                      <span className="font-mono text-xs text-primary">{step.index}</span>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* 2. Explore the workspace — asymmetric visual bento */}
        <section id="workspace" aria-labelledby="workspace-heading" className="border-t border-border bg-canvas">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
            <Reveal className="mb-12 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <h2 id="workspace-heading" className="font-serif text-4xl font-normal tracking-tight text-ink sm:text-5xl">
                Explore the workspace
              </h2>
              <p className="text-sm text-muted-text">Illustrative previews.</p>
            </Reveal>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Studio — Wide */}
              <Reveal className="aw-reveal-d1 lg:col-span-7">
                <Link
                  to="/app/studio"
                  className="aw-card-lift group flex h-full flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-6 no-underline hover:border-secondary hover:shadow-elevated"
                >
                  <StudioPreview />
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-muted-text">
                        Phases 3–4
                      </p>
                      <h3 className="mt-1 font-serif text-3xl font-normal tracking-tight text-ink transition-colors duration-150 group-hover:text-primary">
                        Studio
                      </h3>
                      <p className="text-sm text-muted-text">Fluid vector air writing.</p>
                    </div>
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-canvas text-primary transition-all duration-200 group-hover:border-primary group-hover:bg-primary group-hover:text-on-primary">
                      <ArrowUpRight
                        className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              </Reveal>

              {/* Intelligence — Tall */}
              <Reveal className="aw-reveal-d2 lg:col-span-5">
                <Link
                  to="/app/recognize"
                  className="aw-card-lift group flex h-full flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-6 no-underline hover:border-secondary hover:shadow-elevated"
                >
                  <IntelligencePreview />
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-muted-text">
                        Phase 6
                      </p>
                      <h3 className="mt-1 font-serif text-3xl font-normal tracking-tight text-ink transition-colors duration-150 group-hover:text-primary">
                        Intelligence
                      </h3>
                      <p className="text-sm text-muted-text">Ink crops to text.</p>
                    </div>
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-canvas text-primary transition-all duration-200 group-hover:border-primary group-hover:bg-primary group-hover:text-on-primary">
                      <ArrowUpRight
                        className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              </Reveal>

              {/* Math — Dark Forest Contrast Plate */}
              <Reveal className="aw-reveal-d1 lg:col-span-5">
                <Link
                  to="/app/math"
                  className="aw-card-lift aw-forest-stage group flex h-full flex-col justify-between gap-6 rounded-2xl border p-6 text-stage-fg no-underline hover:shadow-stage"
                >
                  <MathPreview />
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-highlight">
                        Phase 7
                      </p>
                      <h3 className="mt-1 font-serif text-3xl font-normal tracking-tight text-stage-fg">
                        Math
                      </h3>
                      <p className="text-sm text-stage-muted">Verified steps &amp; graphs.</p>
                    </div>
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-highlight/40 bg-primary-deep text-highlight transition-all duration-200 group-hover:bg-highlight group-hover:text-on-highlight">
                      <ArrowUpRight
                        className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              </Reveal>

              {/* Diagrams — Wide */}
              <Reveal className="aw-reveal-d2 lg:col-span-7">
                <Link
                  to="/app/diagrams"
                  className="aw-card-lift group flex h-full flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-6 no-underline hover:border-secondary hover:shadow-elevated"
                >
                  <DiagramsPreview />
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-muted-text">
                        Phase 8
                      </p>
                      <h3 className="mt-1 font-serif text-3xl font-normal tracking-tight text-ink transition-colors duration-150 group-hover:text-primary">
                        Diagrams
                      </h3>
                      <p className="text-sm text-muted-text">Sketches to clean flowcharts.</p>
                    </div>
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-canvas text-primary transition-all duration-200 group-hover:border-primary group-hover:bg-primary group-hover:text-on-primary">
                      <ArrowUpRight
                        className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              </Reveal>
            </div>
          </div>
        </section>

        {/* 3. Made for touchless interaction — Deep Forest Stage */}
        <section id="gestures" aria-labelledby="gestures-heading" className="aw-forest-stage text-stage-fg">
          <div className="mx-auto max-w-6xl space-y-12 px-5 py-20 sm:px-8 sm:py-24">
            <Reveal className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
              <div className="space-y-2">
                <p className="font-mono text-xs uppercase tracking-widest text-highlight">
                  Phase 5 · In-app only
                </p>
                <h2
                  id="gestures-heading"
                  className="font-serif text-4xl font-normal leading-tight tracking-tight text-stage-fg sm:text-5xl"
                >
                  Made for touchless interaction
                </h2>
              </div>
              <Link
                to="/app/control"
                className="aw-btn group inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-full bg-highlight px-5 text-sm font-medium text-on-highlight no-underline sm:self-auto"
              >
                <span>Gesture Control</span>
                <ArrowRight
                  className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Reveal>

            <Reveal>
              <GestureShowcase />
            </Reveal>
          </div>
        </section>

        {/* 4. Privacy — single concise statement */}
        <section id="privacy" aria-labelledby="privacy-heading" className="border-b border-border bg-surface">
          <div className="mx-auto flex max-w-4xl flex-col items-center gap-5 px-5 py-16 text-center sm:px-8 sm:py-20">
            <span className="inline-flex size-12 items-center justify-center rounded-full border border-secondary bg-sage-tint text-primary">
              <Lock className="size-5" aria-hidden="true" />
            </span>
            <h2 id="privacy-heading" className="font-serif text-3xl font-normal text-ink sm:text-4xl">
              Private by architecture.
            </h2>
            <p className="max-w-lg text-base leading-relaxed text-muted-text">
              Camera frames stay inside your browser—never uploaded, recorded, or stored.
            </p>
          </div>
        </section>
      </main>

      {/* 5. Footer */}
      <footer className="bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-5 py-10 sm:flex-row sm:px-8">
          <div className="flex items-center gap-2.5">
            <BrandMark className="size-6" />
            <span className="font-serif text-lg font-medium text-ink">AirWrite</span>
          </div>

          <nav aria-label="Footer links" className="flex flex-wrap items-center justify-center gap-6 text-sm">
            <Link to="/app" className="text-muted-text no-underline hover:text-ink">
              Dashboard
            </Link>
            <Link to="/app/studio" className="text-muted-text no-underline hover:text-ink">
              Studio
            </Link>
            <Link to="/app/control" className="text-muted-text no-underline hover:text-ink">
              Control
            </Link>
            <Link to="/app/settings" className="text-muted-text no-underline hover:text-ink">
              Settings
            </Link>
          </nav>

          <p className="font-mono text-xs text-muted-text">Phase 2 · Preview</p>
        </div>
      </footer>
    </div>
  );
}
