import { useCallback, useRef } from 'react';
import { cn } from '../../lib/cn';

/**
 * Large layered hero visual illustrating real-time air writing with hand landmarks.
 * Uses CSS custom properties for smooth pointer parallax with zero React re-renders.
 * Clearly marked as an illustrative preview (no live webcam frame).
 */
export function HeroStage({ className }: { readonly className?: string | undefined }) {
  const stageRef = useRef<HTMLDivElement | null>(null);

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) {
      return;
    }
    const rect = el.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    el.style.setProperty('--px', nx.toFixed(3));
    el.style.setProperty('--py', ny.toFixed(3));
  }, []);

  const handlePointerLeave = useCallback(() => {
    const el = stageRef.current;
    if (!el) {
      return;
    }
    el.style.setProperty('--px', '0');
    el.style.setProperty('--py', '0');
  }, []);

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn('relative mx-auto w-full max-w-[600px] select-none py-6 sm:py-8', className)}
    >
      {/* Ambient offset backplate */}
      <div
        aria-hidden="true"
        style={{ '--depth': -5 } as React.CSSProperties}
        className="aw-parallax-layer absolute inset-x-5 top-11 bottom-3 rounded-2xl border border-secondary/40 bg-highlight/20 sm:inset-x-7"
      />

      {/* Main layered Studio window */}
      <figure
        style={{ '--depth': 4 } as React.CSSProperties}
        className="aw-parallax-layer relative overflow-hidden rounded-2xl border border-border-strong bg-surface shadow-stage"
      >
        {/* Minimal dark studio chrome with subtle milled top highlight */}
        <div className="aw-chrome-highlight flex items-center justify-between border-b border-chrome-border bg-chrome px-4 py-2.5 text-stage-fg">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-secondary/50" />
            <span aria-hidden="true" className="size-2.5 rounded-full bg-highlight/80" />
            <span aria-hidden="true" className="size-2.5 rounded-full bg-stage-fg/25" />
            <span className="ml-2 font-mono text-[11px] tracking-wide text-stage-fg/85">
              studio.canvas
            </span>
          </div>
          <span className="rounded-full border border-highlight/35 bg-primary-deep px-2.5 py-0.5 font-mono text-[10px] tracking-wider text-highlight">
            ILLUSTRATIVE
          </span>
        </div>

        {/* Drawing surface */}
        <div className="drafting-grid relative bg-surface">
          {/* Slim vertical tool rail with gentle independent parallax depth */}
          <div
            aria-hidden="true"
            style={{ '--depth': 7 } as React.CSSProperties}
            className="aw-parallax-layer absolute top-4 left-3 z-10 hidden flex-col gap-2 rounded-lg border border-border-strong/80 bg-elevated/95 p-1.5 shadow-float sm:flex"
          >
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-[10px] font-mono text-on-primary">
              P
            </span>
            <span className="flex size-7 items-center justify-center rounded-md bg-canvas text-[10px] font-mono text-muted-text">
              E
            </span>
            <span className="h-px bg-border" />
            <span className="mx-auto size-3.5 rounded-full bg-primary" />
            <span className="mx-auto size-3.5 rounded-full bg-ink" />
            <span className="mx-auto size-3.5 rounded-full border border-border-strong bg-highlight" />
          </div>

          <svg
            viewBox="0 0 560 360"
            role="img"
            aria-label="Animated preview of a stylized hand pinching to write the cursive word air across a digital canvas."
            className="h-auto w-full"
          >
            {/* Subtle active region frame */}
            <rect
              x="74"
              y="34"
              width="444"
              height="292"
              rx="10"
              fill="none"
              stroke="var(--aw-svg-mesh)"
              strokeWidth="1.2"
              strokeDasharray="6 6"
            />
            <text
              x="88"
              y="54"
              fill="var(--aw-svg-muted)"
              fontSize="10"
              fontFamily="JetBrains Mono Variable, monospace"
            >
              ACTIVE REGION
            </text>

            {/* Baseline rule for writing */}
            <line x1="100" y1="226" x2="430" y2="226" stroke="var(--aw-svg-guide)" strokeWidth="1.2" />

            {/* Subtle ghost calligraphy guide visible at every frame */}
            <path
              d="M 118 214 C 110 162, 164 134, 174 182 C 178 202, 152 222, 132 214 C 166 206, 176 172, 184 214 C 194 226, 214 196, 224 166 C 228 198, 228 220, 244 218 C 262 214, 268 178, 286 168 C 304 158, 304 190, 294 218 C 314 216, 336 196, 356 176"
              fill="none"
              stroke="var(--aw-svg-guide)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="4 6"
            />

            {/* Soft highlight under stroke */}
            <path
              d="M 118 214 C 110 162, 164 134, 174 182 C 178 202, 152 222, 132 214 C 166 206, 176 172, 184 214 C 194 226, 214 196, 224 166 C 228 198, 228 220, 244 218 C 262 214, 268 178, 286 168 C 304 158, 304 190, 294 218 C 314 216, 336 196, 356 176"
              fill="none"
              stroke="#C3C99B"
              strokeWidth="11"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.28"
              className="aw-draw-loop"
            />

            {/* Main calligraphic ink stroke */}
            <path
              d="M 118 214 C 110 162, 164 134, 174 182 C 178 202, 152 222, 132 214 C 166 206, 176 172, 184 214 C 194 226, 214 196, 224 166 C 228 198, 228 220, 244 218 C 262 214, 268 178, 286 168 C 304 158, 304 190, 294 218 C 314 216, 336 196, 356 176"
              fill="none"
              stroke="var(--aw-svg-stroke)"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="aw-draw-loop"
            />

            {/* Dot over the i synchronized to pop as the stroke passes */}
            <circle cx="225" cy="144" r="3.6" fill="var(--aw-svg-stroke)" className="aw-idot-pop" />

            {/* Stylized 21-landmark hand tracking skeleton */}
            <g stroke="var(--aw-svg-mesh)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
              <polyline points="424,296 388,242 374,208 356,176" />
              <polyline points="424,296 416,228 420,186 418,144" />
              <polyline points="424,296 442,232 452,190 456,154" />
              <polyline points="424,296 462,244 474,212 480,184" />
              <polyline points="388,242 416,228 442,232 462,244" stroke="var(--aw-svg-border)" strokeWidth="1.5" />
            </g>

            {/* Animated thumb approaching pinch */}
            <g className="aw-pinch-thumb">
              <polyline
                points="424,296 392,266 370,226 354,192"
                fill="none"
                stroke="var(--aw-svg-mesh)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="354" cy="192" r="4.5" fill="#C3C99B" stroke="var(--aw-svg-stroke)" strokeWidth="1.6" />
            </g>

            {/* Active fingertip anchor & pulsing pinch halo */}
            <circle
              cx="356"
              cy="176"
              r="20"
              fill="#C3C99B"
              fillOpacity="0.4"
              stroke="var(--aw-svg-stroke)"
              strokeWidth="1.2"
              className="aw-pinch-ring"
            />
            <circle cx="356" cy="176" r="5.5" fill="var(--aw-svg-stroke)" />

            {/* Secondary landmark joints */}
            <g fill="var(--aw-svg-paper)" stroke="var(--aw-svg-stroke)" strokeWidth="1.6">
              <circle cx="424" cy="296" r="4.5" />
              <circle cx="388" cy="242" r="3.2" />
              <circle cx="374" cy="208" r="3.2" />
              <circle cx="416" cy="228" r="3.2" />
              <circle cx="420" cy="186" r="3.2" />
              <circle cx="418" cy="144" r="3.2" />
              <circle cx="442" cy="232" r="3.2" />
              <circle cx="452" cy="190" r="3.2" />
              <circle cx="456" cy="154" r="3.2" />
              <circle cx="462" cy="244" r="3.2" />
              <circle cx="474" cy="212" r="3.2" />
              <circle cx="480" cy="184" r="3.2" />
            </g>
          </svg>
        </div>

        {/* Minimal caption bar */}
        <figcaption className="flex items-center justify-between border-t border-border bg-canvas px-4 py-2 text-[11px] text-muted-text">
          <span className="font-mono">pinch_to_write</span>
          <span>Live tracking starts in Phase 3</span>
        </figcaption>
      </figure>

      {/* Floating top-right chip */}
      <div
        aria-hidden="true"
        style={{ '--depth': 12 } as React.CSSProperties}
        className="aw-parallax-layer aw-float-slow absolute top-2 right-0 hidden rounded-xl border border-border-strong/90 bg-elevated/95 px-3.5 py-2 shadow-float backdrop-blur-xs sm:block lg:-right-4"
      >
        <div className="flex items-center gap-2">
          <span className="aw-breath size-2 rounded-full bg-primary" />
          <span className="font-mono text-[11px] font-medium text-ink">21 landmarks</span>
        </div>
      </div>

      {/* Floating bottom-left chip */}
      <div
        aria-hidden="true"
        style={{ '--depth': 9 } as React.CSSProperties}
        className="aw-parallax-layer aw-float-alt aw-forest-stage absolute bottom-2 left-0 hidden rounded-xl border border-highlight/30 px-3.5 py-2 text-stage-fg shadow-float sm:block lg:-left-4"
      >
        <p className="font-mono text-[11px] tracking-wide text-highlight">One Euro · Smooth</p>
      </div>
    </div>
  );
}
