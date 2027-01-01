import { useEffect, useRef, useState } from 'react';

export interface RevealResult<T extends HTMLElement> {
  readonly ref: React.RefObject<T | null>;
  readonly visible: boolean;
}

/**
 * Triggers a one-time CSS reveal when an element enters the viewport.
 * Falls back immediately to visible when IntersectionObserver is unavailable
 * or when the user prefers reduced motion.
 */
export function useRevealOnScroll<T extends HTMLElement = HTMLElement>(): RevealResult<T> {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') {
      return true;
    }
    if (!('IntersectionObserver' in window)) {
      return true;
    }
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return true;
    }
    return false;
  });

  useEffect(() => {
    if (visible) {
      return;
    }
    const element = ref.current;
    if (!element) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.14, rootMargin: '0px 0px -36px 0px' },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [visible]);

  return { ref, visible };
}
