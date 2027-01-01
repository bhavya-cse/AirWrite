import { useCallback, useRef } from 'react';

export interface MagneticHandlers<T extends HTMLElement> {
  readonly ref: React.RefObject<T | null>;
  readonly onPointerMove: (event: React.PointerEvent<T>) => void;
  readonly onPointerLeave: () => void;
}

/**
 * Restrained desktop-only magnetic micro-interaction driven by CSS variables
 * so pointer movement never triggers React re-renders.
 */
export function useMagnetic<T extends HTMLElement = HTMLElement>(
  strength = 4,
): MagneticHandlers<T> {
  const ref = useRef<T | null>(null);

  const onPointerMove = useCallback(
    (event: React.PointerEvent<T>) => {
      if (event.pointerType !== 'mouse') {
        return;
      }
      const el = ref.current;
      if (!el) {
        return;
      }
      if (
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }
      const rect = el.getBoundingClientRect();
      const dx = ((event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)) * strength;
      const dy = ((event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)) * strength;
      el.style.setProperty('--mx', `${dx.toFixed(2)}px`);
      el.style.setProperty('--my', `${dy.toFixed(2)}px`);
    },
    [strength],
  );

  const onPointerLeave = useCallback(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    el.style.setProperty('--mx', '0px');
    el.style.setProperty('--my', '0px');
  }, []);

  return { ref, onPointerMove, onPointerLeave };
}
