import { Moon, Sun } from 'lucide-react';
import { cn } from '../lib/cn';
import { useTheme } from '../lib/theme';

export interface ThemeToggleProps {
  readonly className?: string | undefined;
}

/** Compact, accessible theme switcher displaying the opposite theme icon (action to take). */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={cn(
        'aw-btn inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-ink hover:border-secondary hover:bg-sage-tint cursor-pointer',
        className,
      )}
    >
      <span className="relative flex size-4 items-center justify-center">
        <Moon
          aria-hidden="true"
          className={cn(
            'absolute size-4 text-primary transition-all duration-200 ease-out',
            isDark ? 'scale-50 rotate-45 opacity-0' : 'scale-100 rotate-0 opacity-100',
          )}
        />
        <Sun
          aria-hidden="true"
          className={cn(
            'absolute size-4 text-highlight transition-all duration-200 ease-out',
            isDark ? 'scale-100 rotate-0 opacity-100' : 'scale-50 -rotate-45 opacity-0',
          )}
        />
      </span>
    </button>
  );
}
