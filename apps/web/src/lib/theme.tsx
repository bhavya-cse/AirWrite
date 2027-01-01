import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'airwrite:theme';

const THEME_COLOR_HEX: Record<Theme, string> = {
  light: '#F7F7F2',
  dark: '#151A17',
};

function readInitialTheme(): Theme {
  if (typeof document !== 'undefined') {
    const preset = document.documentElement.dataset['theme'];
    if (preset === 'dark' || preset === 'light') {
      return preset;
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
    } catch {
      // Ignore storage access errors in restricted contexts.
    }
  }
  return 'light';
}

function applyThemeToDocument(theme: Theme, animate: boolean): void {
  const root = document.documentElement;
  if (animate) {
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduceMotion) {
      root.classList.add('aw-theme-switching');
    }
  }
  root.dataset['theme'] = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', THEME_COLOR_HEX[theme]);
  }
}

export interface ThemeContextValue {
  readonly theme: Theme;
  readonly setTheme: (next: Theme) => void;
  readonly toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { readonly children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readInitialTheme);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme, false);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const setTheme = useCallback((next: Theme) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    applyThemeToDocument(next, true);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors in restricted contexts.
    }
    setThemeState(next);
    timerRef.current = window.setTimeout(() => {
      document.documentElement.classList.remove('aw-theme-switching');
      timerRef.current = null;
    }, 300);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider.');
  }
  return context;
}
