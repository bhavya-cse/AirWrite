import { cn } from '../lib/cn';

export interface BrandMarkProps {
  className?: string | undefined;
}

/** Minimal geometric monogram representing a hand-drawn stroke & fingertip anchor. */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={cn('size-7 shrink-0', className)}
    >
      <rect
        x="1"
        y="1"
        width="26"
        height="26"
        rx="5"
        stroke="var(--aw-primary)"
        strokeWidth="1.5"
        fill="var(--aw-svg-paper)"
      />
      <path
        d="M6.5 19.5C9.5 11.5 13 8.5 16.5 13.5C18.2 16 19.8 14.5 21.5 9.5"
        stroke="var(--aw-svg-stroke)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="21.5"
        cy="9.5"
        r="2.2"
        fill="#C3C99B"
        stroke="var(--aw-primary)"
        strokeWidth="1.2"
        className="transition-transform duration-200 ease-out group-hover:scale-110"
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
      />
    </svg>
  );
}
