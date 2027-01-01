/** Bespoke animated product preview compositions for the landing bento showcase. */

export function StudioPreview() {
  return (
    <div className="drafting-grid relative overflow-hidden rounded-xl border border-border bg-canvas p-4 sm:p-6">
      <div className="mx-auto max-w-md rounded-xl border border-border-strong bg-elevated p-4 shadow-elevated transition-shadow duration-300 group-hover:shadow-stage">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-primary" />
            <span className="size-2.5 rounded-full bg-ink" />
            <span className="size-2.5 rounded-full border border-border-strong bg-highlight" />
          </div>
          <span className="font-mono text-[10px] tracking-wider text-muted-text">vector_ink</span>
        </div>
        <svg viewBox="0 0 360 150" aria-hidden="true" className="h-auto w-full">
          <path
            d="M26 108 C 60 28, 98 122, 136 62 C 166 16, 198 118, 240 68 C 268 34, 304 56, 334 40"
            fill="none"
            stroke="var(--aw-svg-guide)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeDasharray="4 6"
          />
          <path
            d="M26 108 C 60 28, 98 122, 136 62 C 166 16, 198 118, 240 68 C 268 34, 304 56, 334 40"
            fill="none"
            stroke="#C3C99B"
            strokeWidth="11"
            strokeLinecap="round"
            opacity="0.28"
            className="aw-stroke-loop"
          />
          <path
            d="M26 108 C 60 28, 98 122, 136 62 C 166 16, 198 118, 240 68 C 268 34, 304 56, 334 40"
            fill="none"
            stroke="var(--aw-svg-stroke)"
            strokeWidth="3.4"
            strokeLinecap="round"
            className="aw-stroke-loop"
          />
          <circle cx="334" cy="40" r="9" fill="#C3C99B" fillOpacity="0.4" className="aw-pinch-ring" />
          <circle cx="334" cy="40" r="4" fill="var(--aw-svg-stroke)" />
        </svg>
      </div>
    </div>
  );
}

export function IntelligencePreview() {
  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-canvas p-5">
      <div className="space-y-3">
        <div className="rounded-lg border border-border bg-elevated px-4 py-3 shadow-subtle">
          <p className="mb-1.5 font-mono text-[10px] tracking-wider text-muted-text">INK CROP</p>
          <svg viewBox="0 0 260 44" aria-hidden="true" className="h-10 w-full">
            <line
              x1="6"
              y1="32"
              x2="254"
              y2="32"
              stroke="var(--aw-svg-guide)"
              strokeWidth="1"
              strokeDasharray="3 5"
            />
            <path
              d="M8 32 C 18 8, 30 8, 32 30 M46 28 C 46 16, 62 16, 62 28 M76 32 L80 12 L94 30 L100 12 M116 26 C 122 14, 138 14, 134 28 C 130 34, 118 32, 120 22 M152 12 V32 M168 24 H192 M208 32 C 216 12, 232 14, 246 26"
              fill="none"
              stroke="var(--aw-svg-ink)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="aw-stroke-loop"
            />
          </svg>
        </div>
        <div className="aw-type-reveal rounded-lg border border-secondary bg-sage-tint px-4 py-3 shadow-subtle">
          <p className="mb-1 font-mono text-[10px] tracking-wider text-primary">EDITABLE TEXT</p>
          <p className="font-serif text-xl text-ink">&ldquo;AirWrite notes.&rdquo;</p>
        </div>
      </div>
    </div>
  );
}

export function MathPreview() {
  return (
    <div className="drafting-lines-dark relative overflow-hidden rounded-xl border border-secondary/20 bg-primary-deep p-5 text-stage-fg">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-xs text-highlight">y = x² − 4</span>
        <span className="font-mono text-[10px] text-stage-muted">SymPy · SVG</span>
      </div>
      <svg viewBox="0 0 320 165" aria-hidden="true" className="h-auto w-full">
        {/* Axes */}
        <line x1="20" y1="108" x2="300" y2="108" stroke="#A7B9A5" strokeWidth="1.2" opacity="0.55" />
        <line x1="160" y1="16" x2="160" y2="152" stroke="#A7B9A5" strokeWidth="1.2" opacity="0.55" />
        {/* Parabola */}
        <path
          d="M 62 20 Q 160 264 258 20"
          fill="none"
          stroke="#C3C99B"
          strokeWidth="3.2"
          strokeLinecap="round"
          className="aw-stroke-loop"
        />
        {/* Roots */}
        <circle cx="104" cy="108" r="4.5" fill="#F2F3EC" stroke="#183328" strokeWidth="1.5" className="aw-node-pop" style={{ animationDelay: '180ms' }} />
        <circle cx="216" cy="108" r="4.5" fill="#F2F3EC" stroke="#183328" strokeWidth="1.5" className="aw-node-pop" style={{ animationDelay: '360ms' }} />
        <circle cx="160" cy="142" r="4" fill="#C3C99B" className="aw-node-pop" style={{ animationDelay: '260ms' }} />
        <text x="84" y="126" fill="#F2F3EC" fontSize="10" fontFamily="JetBrains Mono Variable, monospace">
          -2
        </text>
        <text x="218" y="126" fill="#F2F3EC" fontSize="10" fontFamily="JetBrains Mono Variable, monospace">
          +2
        </text>
      </svg>
    </div>
  );
}

export function DiagramsPreview() {
  return (
    <div className="drafting-grid relative overflow-hidden rounded-xl border border-border bg-canvas p-4 sm:p-6">
      <svg viewBox="0 0 420 150" aria-hidden="true" className="h-auto w-full">
        {/* Connectors */}
        <path
          d="M116 75 H158"
          fill="none"
          stroke="var(--aw-svg-stroke)"
          strokeWidth="2"
          strokeLinecap="round"
          className="aw-connector-flow"
        />
        <path
          d="M256 75 H296"
          fill="none"
          stroke="var(--aw-svg-stroke)"
          strokeWidth="2"
          strokeLinecap="round"
          className="aw-connector-flow"
        />
        <path
          d="M346 42 V24 H207 V42"
          fill="none"
          stroke="var(--aw-svg-mesh)"
          strokeWidth="1.8"
          strokeDasharray="5 4"
          className="aw-connector-flow"
        />

        {/* Node 1: Sketch */}
        <g className="aw-node-pop" style={{ animationDelay: '0ms' }}>
          <rect
            x="20"
            y="48"
            width="96"
            height="54"
            rx="27"
            fill="var(--aw-svg-paper)"
            stroke="var(--aw-svg-stroke)"
            strokeWidth="1.8"
          />
          <text
            x="68"
            y="79"
            textAnchor="middle"
            fill="var(--aw-svg-ink)"
            fontSize="12"
            fontFamily="Instrument Sans Variable, sans-serif"
          >
            Sketch
          </text>
        </g>

        {/* Node 2: Convert */}
        <g className="aw-node-pop" style={{ animationDelay: '220ms' }}>
          <rect x="158" y="46" width="98" height="58" rx="8" fill="#244B3B" stroke="#343E36" strokeWidth="1" />
          <text
            x="207"
            y="79"
            textAnchor="middle"
            fill="#F2F3EC"
            fontSize="12"
            fontFamily="Instrument Sans Variable, sans-serif"
          >
            Convert
          </text>
        </g>

        {/* Node 3: Decision diamond */}
        <g className="aw-node-pop" style={{ animationDelay: '440ms' }}>
          <polygon
            points="346,38 398,75 346,112 294,75"
            fill="#C3C99B"
            fillOpacity="0.82"
            stroke="#244B3B"
            strokeWidth="1.8"
          />
          <text
            x="346"
            y="79"
            textAnchor="middle"
            fill="#151A17"
            fontSize="11.5"
            fontFamily="Instrument Sans Variable, sans-serif"
          >
            Accept?
          </text>
        </g>
      </svg>
    </div>
  );
}
