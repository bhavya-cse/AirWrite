import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Menu, MoreHorizontal, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { APP_NAV_ITEMS, MOBILE_BOTTOM_NAV_PATHS, type AppNavItem } from '../lib/navigation';
import { cn } from '../lib/cn';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

const SIDEBAR_STORAGE_KEY = 'airwrite:sidebar-collapsed';

function readInitialCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

const GROUP_LABELS: Record<AppNavItem['group'], string> = {
  workspace: 'Workspace',
  modules: 'Create',
  system: 'System',
};

const GROUPS: readonly AppNavItem['group'][] = ['workspace', 'modules', 'system'];

export function AppShell() {
  const [collapsed, setCollapsed] = useState<boolean>(readInitialCollapsed);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { pathname } = useLocation();

  const currentItem = APP_NAV_ITEMS.find((item) => item.path === pathname);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage write errors in restricted browser contexts.
      }
      return next;
    });
  };

  const bottomItems = MOBILE_BOTTOM_NAV_PATHS.map((path) =>
    APP_NAV_ITEMS.find((item) => item.path === path),
  ).filter((item): item is AppNavItem => item !== undefined);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:border focus:border-primary focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary"
      >
        Skip to main content
      </a>

      <div className="flex min-h-screen">
        {/* Desktop collapsible sidebar */}
        <aside
          aria-label="Workspace navigation"
          className={cn(
            'hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface',
            'transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            collapsed ? 'lg:w-[72px]' : 'lg:w-64',
          )}
        >
          <div
            className={cn(
              'flex h-16 items-center border-b border-border px-4',
              collapsed ? 'justify-center' : 'justify-between',
            )}
          >
            {!collapsed && (
              <Link
                to="/"
                className="group flex items-center gap-2.5 text-ink no-underline transition-opacity duration-150 hover:opacity-85"
              >
                <BrandMark />
                <span className="font-serif text-xl font-medium tracking-tight">AirWrite</span>
              </Link>
            )}
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              className="inline-flex size-9 items-center justify-center rounded-lg border border-transparent text-muted-text transition-colors duration-150 hover:bg-sage-tint hover:text-ink cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Primary">
            {GROUPS.map((group) => {
              const items = APP_NAV_ITEMS.filter((item) => item.group === group);
              return (
                <div key={group} className="space-y-1">
                  {!collapsed && (
                    <p className="px-3 pb-1 font-mono text-[10px] uppercase tracking-widest text-muted-text">
                      {GROUP_LABELS[group]}
                    </p>
                  )}
                  <ul className="space-y-1">
                    {items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <li key={item.path}>
                          <NavLink
                            to={item.path}
                            end={item.path === '/app'}
                            title={collapsed ? `${item.label} (${item.phase})` : undefined}
                            className={({ isActive }) =>
                              cn(
                                'group relative flex items-center rounded-xl px-3 py-2.5 text-sm no-underline transition-all duration-150',
                                collapsed ? 'justify-center px-0' : 'justify-between gap-2',
                                isActive
                                  ? 'bg-primary font-medium text-on-primary shadow-subtle'
                                  : 'text-ink hover:bg-sage-tint/70 hover:text-primary',
                              )
                            }
                          >
                            {({ isActive }) => (
                              <>
                                <span className="flex min-w-0 items-center gap-3">
                                  <Icon
                                    className={cn(
                                      'size-4 shrink-0 transition-transform duration-150 group-hover:scale-105',
                                      isActive ? 'text-on-primary' : 'text-muted-text group-hover:text-primary',
                                    )}
                                    aria-hidden="true"
                                  />
                                  {!collapsed && <span className="truncate">{item.label}</span>}
                                </span>
                                {!collapsed && item.status === 'upcoming' && (
                                  <span
                                    className={cn(
                                      'shrink-0 font-mono text-[10px]',
                                      isActive ? 'text-on-primary/80' : 'text-muted-text',
                                    )}
                                  >
                                    {item.phase.replace('Phases ', 'P').replace('Phase ', 'P')}
                                  </span>
                                )}
                              </>
                            )}
                          </NavLink>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </nav>

          <div className="border-t border-border p-3">
            {collapsed ? (
              <div className="flex flex-col items-center gap-2">
                <ThemeToggle />
                <Link
                  to="/"
                  title="Back to landing page"
                  aria-label="Back to landing page"
                  className="group flex items-center justify-center rounded-lg p-2 text-muted-text hover:bg-canvas hover:text-primary"
                >
                  <BrandMark className="size-6" />
                </Link>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <Link
                  to="/"
                  className="flex min-w-0 items-center gap-2 rounded-xl px-2.5 py-2 text-xs text-muted-text no-underline transition-colors duration-150 hover:bg-canvas hover:text-ink"
                >
                  <span className="truncate">← Overview</span>
                </Link>
                <ThemeToggle />
              </div>
            )}
          </div>
        </aside>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile / Tablet top bar */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur-xs lg:hidden">
            <Link
              to="/"
              className="group flex items-center gap-2 text-ink no-underline"
              aria-label="AirWrite home"
            >
              <BrandMark className="size-6" />
              <span className="font-serif text-lg font-medium tracking-tight">AirWrite</span>
            </Link>

            <span className="truncate text-xs font-medium text-muted-text">
              {currentItem?.label ?? 'Workspace'}
            </span>

            <div className="flex items-center gap-2">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(true);
                }}
                aria-label="Open navigation menu"
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-drawer"
                className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-canvas text-ink hover:bg-sage-tint cursor-pointer"
              >
                <Menu className="size-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Main page content with smooth route transition */}
          <main
            id="workspace-main"
            className="min-w-0 flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-10 lg:py-9"
          >
            <div key={pathname} className="aw-page-enter mx-auto max-w-5xl">
              <Outlet />
            </div>
          </main>
        </div>
      </div>

      {/* Mobile slide-over navigation drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          id="mobile-nav-drawer"
        >
          <div
            className="aw-backdrop-in aw-backdrop-tint fixed inset-0 backdrop-blur-[1px]"
            aria-hidden="true"
            onClick={() => {
              setMobileMenuOpen(false);
            }}
          />
          <div className="aw-drawer-in fixed inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col border-l border-border bg-surface shadow-stage">
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <span className="font-serif text-lg font-medium text-ink">Navigation</span>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                }}
                aria-label="Close navigation menu"
                className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-canvas text-ink hover:bg-sage-tint cursor-pointer"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Mobile routes">
              {GROUPS.map((group) => {
                const items = APP_NAV_ITEMS.filter((item) => item.group === group);
                return (
                  <div key={group} className="space-y-1">
                    <p className="px-3 pb-1 font-mono text-[10px] uppercase tracking-widest text-muted-text">
                      {GROUP_LABELS[group]}
                    </p>
                    <ul className="space-y-1">
                      {items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <li key={item.path}>
                            <NavLink
                              to={item.path}
                              end={item.path === '/app'}
                              onClick={() => {
                                setMobileMenuOpen(false);
                              }}
                              className={({ isActive }) =>
                                cn(
                                  'flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm no-underline transition-colors duration-150',
                                  isActive
                                    ? 'bg-primary font-medium text-on-primary'
                                    : 'text-ink hover:bg-sage-tint/70 hover:text-primary',
                                )
                              }
                            >
                              {({ isActive }) => (
                                <>
                                  <span className="flex items-center gap-3">
                                    <Icon
                                      className={cn(
                                        'size-4 shrink-0',
                                        isActive ? 'text-on-primary' : 'text-muted-text',
                                      )}
                                      aria-hidden="true"
                                    />
                                    <span>{item.label}</span>
                                  </span>
                                  {item.status === 'upcoming' && (
                                    <span
                                      className={cn(
                                        'font-mono text-[10px]',
                                        isActive ? 'text-on-primary/80' : 'text-muted-text',
                                      )}
                                    >
                                      {item.phase.replace('Phases ', 'P').replace('Phase ', 'P')}
                                    </span>
                                  )}
                                </>
                              )}
                            </NavLink>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </nav>

            <div className="border-t border-border p-4">
              <Link
                to="/"
                onClick={() => {
                  setMobileMenuOpen(false);
                }}
                className="inline-flex min-h-10 items-center text-sm font-medium text-primary hover:underline"
              >
                ← Landing page
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Mobile bottom quick navigation */}
      <nav
        aria-label="Quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur-xs lg:hidden"
      >
        <ul className="grid grid-cols-4">
          {bottomItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.path}>
                <NavLink
                  to={item.path}
                  end={item.path === '/app'}
                  className={({ isActive }) =>
                    cn(
                      'relative flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] no-underline transition-colors duration-150',
                      isActive ? 'bg-sage-tint font-medium text-primary' : 'text-muted-text hover:text-ink',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-primary"
                        />
                      )}
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.shortLabel}</span>
                    </>
                  )}
                </NavLink>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(true);
              }}
              aria-label="Open all navigation links"
              aria-expanded={mobileMenuOpen}
              className="flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 text-[11px] text-muted-text transition-colors duration-150 hover:text-ink cursor-pointer"
            >
              <MoreHorizontal className="size-4 shrink-0" aria-hidden="true" />
              <span>More</span>
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
