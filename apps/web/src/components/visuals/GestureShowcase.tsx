interface GestureCardData {
  readonly id: string;
  readonly name: string;
  readonly action: string;
  readonly visual: React.ReactNode;
}

const GESTURES: readonly GestureCardData[] = [
  {
    id: 'point',
    name: 'Point',
    action: 'Cursor',
    visual: (
      <svg viewBox="0 0 120 120" aria-hidden="true" className="size-24">
        <circle cx="60" cy="60" r="46" fill="#202522" fillOpacity="0.28" stroke="#A7B9A5" strokeOpacity="0.35" />
        <g className="aw-cursor-sweep">
          <circle cx="60" cy="40" r="10" fill="#C3C99B" fillOpacity="0.35" />
          <circle cx="60" cy="40" r="4.5" fill="#C3C99B" />
          <line x1="60" y1="88" x2="60" y2="44" stroke="#F7F7F2" strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
    ),
  },
  {
    id: 'pinch',
    name: 'Pinch',
    action: 'Write / Select',
    visual: (
      <svg viewBox="0 0 120 120" aria-hidden="true" className="size-24">
        <circle cx="60" cy="60" r="46" fill="#202522" fillOpacity="0.28" stroke="#A7B9A5" strokeOpacity="0.35" />
        <line x1="42" y1="88" x2="54" y2="62" stroke="#A7B9A5" strokeWidth="2.8" strokeLinecap="round" />
        <line x1="78" y1="88" x2="65" y2="55" stroke="#F7F7F2" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="54" cy="62" r="5" fill="#C3C99B" className="aw-pinch-thumb" />
        <circle cx="65" cy="55" r="5.5" fill="#F7F7F2" />
        <circle cx="60" cy="58" r="15" fill="none" stroke="#C3C99B" strokeWidth="1.4" className="aw-pinch-ring" />
      </svg>
    ),
  },
  {
    id: 'palm',
    name: 'Open palm',
    action: 'Pause / Resume',
    visual: (
      <svg viewBox="0 0 120 120" aria-hidden="true" className="size-24">
        <circle cx="60" cy="60" r="46" fill="#202522" fillOpacity="0.28" stroke="#A7B9A5" strokeOpacity="0.25" strokeWidth="3" />
        <circle
          cx="60"
          cy="60"
          r="22"
          fill="none"
          stroke="#C3C99B"
          strokeWidth="3.2"
          strokeLinecap="round"
          transform="rotate(-90 60 60)"
          className="aw-dwell-ring"
        />
        <g stroke="#F7F7F2" strokeWidth="2.4" strokeLinecap="round">
          <line x1="46" y1="74" x2="42" y2="52" />
          <line x1="54" y1="72" x2="52" y2="44" />
          <line x1="63" y1="72" x2="63" y2="42" />
          <line x1="72" y1="74" x2="75" y2="48" />
        </g>
        <path d="M44 74 C 46 86, 72 86, 74 74" fill="none" stroke="#F7F7F2" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'two-fingers',
    name: 'Two fingers',
    action: 'Scroll',
    visual: (
      <svg viewBox="0 0 120 120" aria-hidden="true" className="size-24">
        <circle cx="60" cy="60" r="46" fill="#202522" fillOpacity="0.28" stroke="#A7B9A5" strokeOpacity="0.35" />
        <g className="aw-scroll-hand" stroke="#F7F7F2" strokeWidth="3" strokeLinecap="round">
          <line x1="53" y1="80" x2="53" y2="44" />
          <line x1="67" y1="80" x2="67" y2="44" />
          <circle cx="53" cy="44" r="2.8" fill="#C3C99B" stroke="none" />
          <circle cx="67" cy="44" r="2.8" fill="#C3C99B" stroke="none" />
        </g>
      </svg>
    ),
  },
];

export function GestureShowcase() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {GESTURES.map((gesture, idx) => (
        <div
          key={gesture.id}
          style={{ animationDelay: `${String(idx * 140)}ms` }}
          className="aw-card-lift group flex flex-col items-center gap-4 rounded-2xl border border-secondary/25 bg-primary-deep/45 px-4 py-7 text-center hover:border-highlight/60 hover:bg-primary-deep/65"
        >
          <div className="transition-transform duration-300 ease-out group-hover:scale-[1.04]">
            {gesture.visual}
          </div>
          <div className="space-y-0.5">
            <p className="font-serif text-xl tracking-tight text-canvas">{gesture.name}</p>
            <p className="font-mono text-[11px] uppercase tracking-wider text-highlight">
              {gesture.action}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
