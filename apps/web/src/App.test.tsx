import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { THEME_STORAGE_KEY, ThemeProvider } from './lib/theme';

const MOCK_HEALTH_OK = {
  status: 'ok' as const,
  service: 'airwrite-api',
  version: '0.1.0',
  environment: 'development',
  timestamp: '2027-01-01T13:45:00Z',
  database: 'not_configured' as const,
  models: {
    handwriting_ocr: 'not_loaded' as const,
    math_ocr: 'not_loaded' as const,
    llm_provider: 'not_loaded' as const,
  },
};

function stubHealthyApi() {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: () => Promise.resolve(MOCK_HEALTH_OK),
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderAt(path: string) {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('AirWrite Phase 2 — Redesigned Landing, Dashboard & Navigation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.documentElement.dataset['theme'] = 'light';
    document.documentElement.classList.remove('aw-theme-switching');
  });

  it('renders the redesigned landing page with concise visual sections and CTAs', () => {
    renderAt('/');

    expect(
      screen.getByRole('heading', { level: 1, name: /YOUR HANDS ARE THE INTERFACE\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Write, create and interact without touching a screen\./i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore AirWrite/i })).toHaveAttribute(
      'href',
      '#how-it-works',
    );
    expect(screen.getAllByRole('link', { name: /Open Dashboard/i }).length).toBeGreaterThan(0);

    expect(screen.getByRole('heading', { level: 2, name: 'How it works' })).toBeInTheDocument();
    expect(screen.getByText('Detect')).toBeInTheDocument();
    expect(screen.getByText('Gesture')).toBeInTheDocument();
    expect(screen.getByText('Create')).toBeInTheDocument();

    expect(screen.getByRole('heading', { level: 3, name: 'Studio' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Intelligence' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Math' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Diagrams' })).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { level: 2, name: /Made for touchless interaction/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /Private by architecture\./i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/ILLUSTRATIVE/i).length).toBeGreaterThanOrEqual(2);
  });

  it('renders the redesigned dashboard with honest empty states, live API status, and no automatic camera prompt', async () => {
    stubHealthyApi();
    const getUserMediaMock = vi.fn();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: getUserMediaMock },
    });

    renderAt('/app');

    expect(
      screen.getByRole('heading', { level: 1, name: /Welcome to AirWrite/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/No active session yet/i)).toBeInTheDocument();
    expect(screen.getByText(/No saved documents yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /New Session/i })).toHaveAttribute(
      'href',
      '/app/studio',
    );

    await waitFor(() => {
      expect(screen.getByText('API online')).toBeInTheDocument();
    });

    expect(getUserMediaMock).not.toHaveBeenCalled();
  });

  it('preserves full API health diagnostics and offline retry on /app/settings', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(MOCK_HEALTH_OK),
      });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderAt('/app/settings');

    await waitFor(() => {
      expect(screen.getByText('Backend API is unreachable')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Retry connection/i }));

    await waitFor(() => {
      expect(screen.getByText('Connected to live API')).toBeInTheDocument();
    });
    expect(screen.getByText('airwrite-api')).toBeInTheDocument();
    expect(screen.getByText('not_configured')).toBeInTheDocument();
    expect(screen.getByText(/handwriting_ocr: not_loaded/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['/app/studio', 'AirWrite Studio', 'Phases 3–4'],
    ['/app/recognize', 'Intelligence', 'Phase 6'],
    ['/app/math', 'Math Studio', 'Phase 7'],
    ['/app/diagrams', 'Diagram Studio', 'Phase 8'],
    ['/app/control', 'Gesture Control', 'Phase 5'],
    ['/app/history', 'History', 'Phase 9'],
  ])('renders honest upcoming preview for %s', (route, heading, phase) => {
    renderAt(route);

    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getByText('Not implemented yet')).toBeInTheDocument();
    expect(screen.getByText(`Upcoming · ${phase}`)).toBeInTheDocument();
  });

  it('supports collapsing the sidebar and opening/closing the mobile navigation drawer', async () => {
    stubHealthyApi();
    const user = userEvent.setup();

    renderAt('/app');

    const collapseBtn = screen.getByRole('button', { name: /Collapse sidebar/i });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');
    await user.click(collapseBtn);
    expect(screen.getByRole('button', { name: /Expand sidebar/i })).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    const openDrawerBtn = screen.getByRole('button', { name: /Open navigation menu/i });
    await user.click(openDrawerBtn);

    const dialog = screen.getByRole('dialog', { name: /Mobile navigation/i });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /Math Studio/i })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Mobile navigation/i })).not.toBeInTheDocument();
    });
  });

  it('navigates between workspace routes and marks active route with aria-current', async () => {
    stubHealthyApi();
    const user = userEvent.setup();

    renderAt('/app');

    const sidebar = screen.getByRole('complementary', { name: /Workspace navigation/i });
    const mathLink = within(sidebar).getByRole('link', { name: /Math Studio/i });
    await user.click(mathLink);

    expect(screen.getByRole('heading', { level: 1, name: 'Math Studio' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('link', { name: /Math Studio/i })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('renders a 404 page with working recovery links for unknown routes', () => {
    renderAt('/does-not-exist');

    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Landing page/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /Open Dashboard/i })).toHaveAttribute('href', '/app');
  });

  it('defaults to light mode with Moon icon, toggles to dark mode with Sun icon, and persists in localStorage', async () => {
    const user = userEvent.setup();
    renderAt('/');

    expect(document.documentElement.dataset['theme']).toBe('light');

    const toDark = screen.getByRole('button', { name: /Switch to dark mode/i });
    expect(toDark).toHaveAttribute('aria-pressed', 'false');
    expect(toDark.querySelector('.lucide-moon')).toHaveClass('opacity-100');
    expect(toDark.querySelector('.lucide-sun')).toHaveClass('opacity-0');

    await user.click(toDark);

    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    const toLight = screen.getByRole('button', { name: /Switch to light mode/i });
    expect(toLight).toHaveAttribute('aria-pressed', 'true');
    expect(toLight.querySelector('.lucide-sun')).toHaveClass('opacity-100');
    expect(toLight.querySelector('.lucide-moon')).toHaveClass('opacity-0');

    await user.click(toLight);

    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(screen.getByRole('button', { name: /Switch to dark mode/i }).querySelector('.lucide-moon')).toHaveClass('opacity-100');
  });

  it('restores saved dark mode from localStorage on initial render with Sun icon visible', () => {
    delete document.documentElement.dataset['theme'];
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    renderAt('/');

    expect(document.documentElement.dataset['theme']).toBe('dark');
    const toggle = screen.getByRole('button', { name: /Switch to light mode/i });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(toggle.querySelector('.lucide-sun')).toHaveClass('opacity-100');
    expect(toggle.querySelector('.lucide-moon')).toHaveClass('opacity-0');
  });
});
