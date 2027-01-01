import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, fetchApiHealth, type HealthResponse } from './api';

export type HealthState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'online'; readonly data: HealthResponse }
  | { readonly kind: 'offline'; readonly message: string; readonly code: string };

export interface UseApiHealthResult {
  readonly health: HealthState;
  readonly recheck: () => void;
}

export function useApiHealth(): UseApiHealthResult {
  const [health, setHealth] = useState<HealthState>({ kind: 'loading' });
  const abortRef = useRef<AbortController | null>(null);

  const runCheck = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setHealth({ kind: 'loading' });

    try {
      const data = await fetchApiHealth(controller.signal);
      if (!controller.signal.aborted) {
        setHealth({ kind: 'online', data });
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      if (!controller.signal.aborted) {
        if (error instanceof ApiError) {
          setHealth({ kind: 'offline', message: error.message, code: error.code });
        } else {
          setHealth({
            kind: 'offline',
            message: 'An unexpected error occurred while checking the API.',
            code: 'unknown_error',
          });
        }
      }
    }
  }, []);

  useEffect(() => {
    void runCheck();
    return () => {
      abortRef.current?.abort();
    };
  }, [runCheck]);

  const recheck = useCallback(() => {
    void runCheck();
  }, [runCheck]);

  return { health, recheck };
}
