import { useCallback, useEffect, useState } from 'react';

export type CameraPermissionSnapshot = 'granted' | 'prompt' | 'denied' | 'unsupported';

export interface CameraReadinessReport {
  readonly isSecureContext: boolean;
  readonly supportsMediaDevices: boolean;
  readonly permission: CameraPermissionSnapshot;
  readonly status: 'ready' | 'needs_permission' | 'blocked' | 'unsupported';
  readonly summary: string;
}

export interface UseCameraReadinessResult {
  readonly readiness: CameraReadinessReport | null;
  readonly isChecking: boolean;
  readonly refresh: () => void;
}

async function queryCameraPermission(): Promise<CameraPermissionSnapshot> {
  if (typeof navigator === 'undefined' || !('permissions' in navigator)) {
    return 'unsupported';
  }
  try {
    const status = await navigator.permissions.query({
      name: 'camera',
    });
    return status.state;
  } catch {
    // Some browsers (e.g., Safari or restricted contexts) reject camera permission queries.
    return 'unsupported';
  }
}

async function evaluateCameraReadiness(): Promise<CameraReadinessReport> {
  const isSecureContext = typeof window !== 'undefined' ? window.isSecureContext : false;
  const supportsMediaDevices =
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices !== 'undefined' &&
    typeof navigator.mediaDevices.getUserMedia === 'function';

  if (!isSecureContext) {
    return {
      isSecureContext,
      supportsMediaDevices,
      permission: 'unsupported',
      status: 'unsupported',
      summary: 'Insecure context detected. Camera access requires HTTPS or localhost.',
    };
  }

  if (!supportsMediaDevices) {
    return {
      isSecureContext,
      supportsMediaDevices,
      permission: 'unsupported',
      status: 'unsupported',
      summary: 'This browser does not expose MediaDevices.getUserMedia.',
    };
  }

  const permission = await queryCameraPermission();

  if (permission === 'denied') {
    return {
      isSecureContext,
      supportsMediaDevices,
      permission,
      status: 'blocked',
      summary: 'Camera permission is currently blocked in browser settings.',
    };
  }

  if (permission === 'granted') {
    return {
      isSecureContext,
      supportsMediaDevices,
      permission,
      status: 'ready',
      summary: 'Browser supports camera access and permission is already granted. Tracking arrives in Phase 3.',
    };
  }

  return {
    isSecureContext,
    supportsMediaDevices,
    permission,
    status: 'needs_permission',
    summary:
      'Browser supports camera access. Permission will be requested only after you start tracking in Phase 3.',
  };
}

/**
 * Performs a read-only browser capability check without calling getUserMedia
 * or triggering any camera permission prompt.
 */
export function useCameraReadiness(): UseCameraReadinessResult {
  const [readiness, setReadiness] = useState<CameraReadinessReport | null>(null);
  const [isChecking, setIsChecking] = useState(true);

  const run = useCallback(() => {
    let active = true;
    setIsChecking(true);
    void evaluateCameraReadiness().then((report) => {
      if (active) {
        setReadiness(report);
        setIsChecking(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return run();
  }, [run]);

  const refresh = useCallback(() => {
    void evaluateCameraReadiness().then((report) => {
      setReadiness(report);
      setIsChecking(false);
    });
  }, []);

  return { readiness, isChecking, refresh };
}
