import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

describe('App Phase 1 health integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('displays real API health details when the backend responds', async () => {
    const mockResponse = {
      status: 'ok',
      service: 'airwrite-api',
      version: '0.1.0',
      environment: 'development',
      timestamp: '2027-01-01T13:15:00Z',
      database: 'not_configured',
      models: {
        handwriting_ocr: 'not_loaded',
        math_ocr: 'not_loaded',
        llm_provider: 'not_loaded',
      },
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      }),
    );

    render(<App />);

    expect(screen.getByText(/Checking API/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('API online')).toBeInTheDocument();
    });

    expect(screen.getByText('airwrite-api')).toBeInTheDocument();
    expect(screen.getByText('0.1.0')).toBeInTheDocument();
    expect(screen.getByText('not_configured')).toBeInTheDocument();
    expect(screen.getByText(/handwriting_ocr: not_loaded/)).toBeInTheDocument();
  });

  it('displays an honest offline state with a working retry button on network failure', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            status: 'ok',
            service: 'airwrite-api',
            version: '0.1.0',
            environment: 'development',
            timestamp: '2027-01-01T13:16:00Z',
            database: 'not_configured',
            models: {
              handwriting_ocr: 'not_loaded',
              math_ocr: 'not_loaded',
              llm_provider: 'not_loaded',
            },
          }),
      });

    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('API offline')).toBeInTheDocument();
    });
    expect(screen.getByText('Backend API is unreachable')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Retry connection/i }));

    await waitFor(() => {
      expect(screen.getByText('API online')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
