/** Compact visual previews for Dashboard module tiles and honest empty states. */

export function ModuleMiniPreview({ path }: { readonly path: string }) {
  switch (path) {
    case '/app/studio':
      return (
        <svg viewBox="0 0 180 76" aria-hidden="true" className="h-auto w-full">
          <path
            d="M18 54 C 46 14, 72 64, 102 34 C 122 14, 142 36, 162 22"
            fill="none"
            stroke="var(--aw-svg-stroke)"
            strokeWidth="3"
            strokeLinecap="round"
            className="aw-stroke-loop"
          />
          <circle cx="162" cy="22" r="4" fill="#C3C99B" stroke="var(--aw-svg-stroke)" strokeWidth="1.4" />
        </svg>
      );
    case '/app/recognize':
      return (
        <div className="flex flex-col gap-1.5 px-1">
          <div className="h-1.5 w-20 rounded-full bg-ink/75" />
          <div className="h-1.5 w-28 rounded-full bg-secondary" />
          <div className="h-1.5 w-16 rounded-full bg-highlight" />
        </div>
      );
    case '/app/math':
      return (
        <svg viewBox="0 0 180 76" aria-hidden="true" className="h-auto w-full">
          <line x1="16" y1="54" x2="164" y2="54" stroke="#A7B9A5" strokeWidth="1" opacity="0.55" />
          <line x1="90" y1="8" x2="90" y2="68" stroke="#A7B9A5" strokeWidth="1" opacity="0.55" />
          <path
            d="M36 12 Q90 96 144 12"
            fill="none"
            stroke="#C3C99B"
            strokeWidth="2.6"
            strokeLinecap="round"
            className="aw-stroke-loop"
          />
          <circle cx="63" cy="54" r="3" fill="#F2F3EC" className="aw-node-pop" />
          <circle cx="117" cy="54" r="3" fill="#F2F3EC" className="aw-node-pop" />
        </svg>
      );
    case '/app/diagrams':
      return (
        <svg viewBox="0 0 180 76" aria-hidden="true" className="h-auto w-full">
          <line
            x1="56"
            y1="38"
            x2="78"
            y2="38"
            stroke="var(--aw-svg-stroke)"
            strokeWidth="1.6"
            className="aw-connector-flow"
          />
          <line
            x1="120"
            y1="38"
            x2="136"
            y2="38"
            stroke="var(--aw-svg-stroke)"
            strokeWidth="1.6"
            className="aw-connector-flow"
          />
          <rect
            x="16"
            y="25"
            width="40"
            height="26"
            rx="13"
            fill="var(--aw-svg-paper)"
            stroke="var(--aw-svg-stroke)"
            strokeWidth="1.5"
            className="aw-node-pop"
          />
          <rect
            x="78"
            y="24"
            width="42"
            height="28"
            rx="5"
            fill="#244B3B"
            stroke="#343E36"
            strokeWidth="1"
            className="aw-node-pop"
            style={{ animationDelay: '180ms' }}
          />
          <polygon
            points="152,20 170,38 152,56 134,38"
            fill="#C3C99B"
            fillOpacity="0.82"
            stroke="#244B3B"
            strokeWidth="1.4"
            className="aw-node-pop"
            style={{ animationDelay: '360ms' }}
          />
        </svg>
      );
    case '/app/control':
      return (
        <svg viewBox="0 0 180 76" aria-hidden="true" className="h-auto w-full">
          <circle cx="90" cy="38" r="22" fill="none" stroke="var(--aw-svg-guide)" strokeWidth="3" />
          <circle
            cx="90"
            cy="38"
            r="22"
            fill="none"
            stroke="var(--aw-svg-stroke)"
            strokeWidth="3"
            strokeLinecap="round"
            transform="rotate(-90 90 38)"
            className="aw-dwell-ring"
          />
          <circle cx="90" cy="38" r="5" fill="#C3C99B" stroke="var(--aw-svg-stroke)" strokeWidth="1.5" />
        </svg>
      );
    case '/app/history':
    default:
      return (
        <div className="flex flex-col gap-2 px-1">
          <div className="flex items-center gap-2 rounded border border-border bg-surface px-2.5 py-1.5">
            <span className="size-2 rounded-full bg-secondary" />
            <span className="h-1.5 w-20 rounded-full bg-border-strong" />
          </div>
          <div className="flex items-center gap-2 rounded border border-border bg-surface px-2.5 py-1.5 opacity-75">
            <span className="size-2 rounded-full bg-highlight" />
            <span className="h-1.5 w-14 rounded-full bg-border-strong" />
          </div>
        </div>
      );
  }
}

export function EmptyCanvasGraphic() {
  return (
    <svg viewBox="0 0 120 72" aria-hidden="true" className="h-16 w-28 shrink-0">
      <rect
        x="8"
        y="8"
        width="104"
        height="56"
        rx="8"
        fill="var(--aw-svg-paper)"
        stroke="var(--aw-svg-border)"
        strokeDasharray="4 4"
      />
      <path
        d="M32 46 C 46 24, 62 52, 84 26"
        fill="none"
        stroke="var(--aw-svg-mesh)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray="3 4"
      />
      <circle cx="84" cy="26" r="3.5" fill="#C3C99B" stroke="var(--aw-svg-stroke)" strokeWidth="1.2" />
    </svg>
  );
}

export function EmptyDocsGraphic() {
  return (
    <svg viewBox="0 0 120 72" aria-hidden="true" className="h-16 w-28 shrink-0">
      <rect
        x="26"
        y="10"
        width="72"
        height="46"
        rx="6"
        fill="var(--aw-svg-plate)"
        stroke="var(--aw-border)"
        transform="rotate(4 62 33)"
      />
      <rect
        x="18"
        y="14"
        width="72"
        height="46"
        rx="6"
        fill="var(--aw-svg-paper)"
        stroke="var(--aw-svg-border)"
      />
      <line x1="30" y1="28" x2="66" y2="28" stroke="var(--aw-svg-border)" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="30" y1="38" x2="78" y2="38" stroke="var(--aw-svg-guide)" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="30" y1="48" x2="54" y2="48" stroke="var(--aw-svg-guide)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
