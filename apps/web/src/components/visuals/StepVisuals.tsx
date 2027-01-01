/** Three visual plates for How It Works: Detect -> Gesture -> Create. */

export function DetectVisual() {
  return (
    <svg viewBox="0 0 260 150" aria-hidden="true" className="h-auto w-full">
      <rect
        x="20"
        y="14"
        width="220"
        height="122"
        rx="8"
        fill="var(--aw-svg-plate)"
        stroke="var(--aw-border)"
      />
      {/* Corner reticle ticks */}
      <g stroke="var(--aw-svg-stroke)" strokeWidth="1.8" strokeLinecap="round" className="aw-breath">
        <path d="M36 40 V28 H48" fill="none" />
        <path d="M212 28 H224 V40" fill="none" />
        <path d="M36 110 V122 H48" fill="none" />
        <path d="M212 122 H224 V110" fill="none" />
      </g>
      {/* Simplified hand landmark mesh */}
      <g stroke="var(--aw-svg-mesh)" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="130,116 106,82 96,58 92,40" />
        <polyline points="130,116 122,76 122,48 122,32" />
        <polyline points="130,116 140,76 146,50 150,36" />
        <polyline points="130,116 156,84 166,64 172,50" />
        <polyline points="130,116 102,98 86,84" />
      </g>
      <circle cx="122" cy="32" r="9" fill="#C3C99B" fillOpacity="0.4" className="aw-pinch-ring" />
      <g fill="var(--aw-svg-paper)" stroke="var(--aw-svg-stroke)" strokeWidth="1.6">
        <circle cx="130" cy="116" r="3.5" />
        <circle cx="106" cy="82" r="2.8" />
        <circle cx="92" cy="40" r="2.8" />
        <circle cx="122" cy="76" r="2.8" />
        <circle cx="122" cy="32" r="3.6" fill="var(--aw-svg-stroke)" />
        <circle cx="140" cy="76" r="2.8" />
        <circle cx="150" cy="36" r="2.8" />
        <circle cx="156" cy="84" r="2.8" />
        <circle cx="172" cy="50" r="2.8" />
      </g>
    </svg>
  );
}

export function GestureVisual() {
  return (
    <svg viewBox="0 0 260 150" aria-hidden="true" className="h-auto w-full">
      <rect
        x="20"
        y="14"
        width="220"
        height="122"
        rx="8"
        fill="var(--aw-svg-plate)"
        stroke="var(--aw-border)"
      />
      {/* Dwell progress arc */}
      <circle cx="130" cy="75" r="34" fill="none" stroke="var(--aw-svg-guide)" strokeWidth="4" />
      <circle
        cx="130"
        cy="75"
        r="34"
        fill="none"
        stroke="var(--aw-svg-stroke)"
        strokeWidth="4"
        strokeLinecap="round"
        transform="rotate(-90 130 75)"
        className="aw-dwell-ring"
      />
      {/* Thumb & index pinch glyph inside ring */}
      <g stroke="var(--aw-svg-stroke)" strokeWidth="2.2" fill="none" strokeLinecap="round">
        <path d="M110 95 L122 80" />
        <path d="M150 95 L136 74" />
      </g>
      <circle
        cx="122"
        cy="80"
        r="4.5"
        fill="#C3C99B"
        stroke="var(--aw-svg-stroke)"
        strokeWidth="1.6"
        className="aw-pinch-thumb"
      />
      <circle cx="136" cy="74" r="5" fill="var(--aw-svg-stroke)" />
      <text
        x="130"
        y="128"
        textAnchor="middle"
        fill="var(--aw-svg-muted)"
        fontSize="9.5"
        fontFamily="JetBrains Mono Variable, monospace"
      >
        ratio &lt; 0.30
      </text>
    </svg>
  );
}

export function CreateVisual() {
  return (
    <svg viewBox="0 0 260 150" aria-hidden="true" className="h-auto w-full">
      <rect x="20" y="14" width="220" height="122" rx="8" fill="#183328" stroke="#343E36" />
      <g opacity="0.22" stroke="#A7B9A5" strokeWidth="1">
        <line x1="20" y1="54" x2="240" y2="54" />
        <line x1="20" y1="94" x2="240" y2="94" />
        <line x1="92" y1="14" x2="92" y2="136" />
        <line x1="168" y1="14" x2="168" y2="136" />
      </g>
      <path
        d="M52 96 C 78 40, 114 42, 130 78 C 146 112, 178 96, 208 46"
        fill="none"
        stroke="#C3C99B"
        strokeWidth="4.2"
        strokeLinecap="round"
        className="aw-stroke-loop"
      />
      <circle cx="52" cy="96" r="4" fill="#F2F3EC" />
      <circle cx="208" cy="46" r="10" fill="#C3C99B" fillOpacity="0.28" className="aw-pinch-ring" />
      <circle cx="208" cy="46" r="4.5" fill="#C3C99B" />
    </svg>
  );
}
