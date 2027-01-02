import type { CameraDeviceInfo, CameraErrorInfo, CameraStatus } from './types';

export interface CameraStartOptions {
  readonly deviceId?: string | undefined;
  readonly width?: number | undefined;
  readonly height?: number | undefined;
}

export interface CameraManagerCallbacks {
  readonly onStatusChange?: (status: CameraStatus, error: CameraErrorInfo | null) => void;
  readonly onDevicesChange?: (devices: readonly CameraDeviceInfo[]) => void;
  readonly onStreamEnded?: () => void;
}

/**
 * Maps browser MediaDevices errors into plain-English explanations with recovery guidance.
 */
export function classifyCameraError(error: unknown): CameraErrorInfo {
  if (error instanceof DOMException || (typeof error === 'object' && error !== null && 'name' in error)) {
    const name = String((error as { name: unknown }).name);

    switch (name) {
      case 'NotAllowedError':
      case 'PermissionDeniedError':
        return {
          status: 'permission_denied',
          title: 'Camera permission denied',
          message: 'AirWrite needs camera access to track your hand locally in the browser.',
          recovery: 'Allow camera access in your browser site settings, then click Retry.',
        };
      case 'NotFoundError':
      case 'DevicesNotFoundError':
        return {
          status: 'no_camera',
          title: 'No camera found',
          message: 'No usable webcam was detected on this device.',
          recovery: 'Connect a camera and click Retry.',
        };
      case 'NotReadableError':
      case 'TrackStartError':
        return {
          status: 'camera_busy',
          title: 'Camera is busy',
          message: 'Another application or browser tab may already be using this camera.',
          recovery: 'Close other camera apps or tabs, then click Retry.',
        };
      case 'OverconstrainedError':
        return {
          status: 'error',
          title: 'Requested camera unavailable',
          message: 'The selected camera could not match the requested settings.',
          recovery: 'Switch back to the default camera and click Retry.',
        };
      case 'SecurityError':
        return {
          status: 'insecure_context',
          title: 'Secure context required',
          message: 'Camera access requires HTTPS or localhost.',
          recovery: 'Open AirWrite over https:// or http://localhost.',
        };
      case 'AbortError':
        return {
          status: 'error',
          title: 'Camera startup interrupted',
          message: 'The browser interrupted opening the camera stream.',
          recovery: 'Click Retry to open the camera again.',
        };
      default:
        break;
    }
  }

  return {
    status: 'error',
    title: 'Unable to start camera',
    message: error instanceof Error ? error.message : 'An unexpected camera error occurred.',
    recovery: 'Check your camera connection and browser permissions, then click Retry.',
  };
}

export function stopStreamTracks(stream: MediaStream | null): void {
  if (!stream) {
    return;
  }
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Ignore tracks that are already ended.
    }
  }
}

/**
 * Reusable, StrictMode-safe webcam lifecycle controller.
 * Requests permission only when start() is explicitly invoked.
 */
export class CameraManager {
  private stream: MediaStream | null = null;
  private status: CameraStatus = 'idle';
  private error: CameraErrorInfo | null = null;
  private requestToken = 0;
  private trackedTrack: MediaStreamTrack | null = null;
  private readonly callbacks: CameraManagerCallbacks;
  private deviceChangeListener: (() => void) | null = null;
  private trackEndedListener: (() => void) | null = null;

  constructor(callbacks: CameraManagerCallbacks = {}) {
    this.callbacks = callbacks;
    this.attachDeviceChangeListener();
  }

  getStatus(): CameraStatus {
    return this.status;
  }

  getError(): CameraErrorInfo | null {
    return this.error;
  }

  getStream(): MediaStream | null {
    return this.stream;
  }

  private setStatus(status: CameraStatus, error: CameraErrorInfo | null = null): void {
    this.status = status;
    this.error = error;
    this.callbacks.onStatusChange?.(status, error);
  }

  private attachDeviceChangeListener(): void {
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.mediaDevices === 'undefined' ||
      typeof navigator.mediaDevices.addEventListener !== 'function'
    ) {
      return;
    }
    this.deviceChangeListener = () => {
      void this.enumerateCameras();
    };
    navigator.mediaDevices.addEventListener('devicechange', this.deviceChangeListener);
  }

  async enumerateCameras(): Promise<readonly CameraDeviceInfo[]> {
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.mediaDevices === 'undefined' ||
      typeof navigator.mediaDevices.enumerateDevices !== 'function'
    ) {
      return [];
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices
        .filter((device) => device.kind === 'videoinput')
        .map((device, index) => ({
          deviceId: device.deviceId,
          label: device.label.trim() || `Camera ${String(index + 1)}`,
        }));
      this.callbacks.onDevicesChange?.(videoInputs);
      return videoInputs;
    } catch {
      return [];
    }
  }

  async start(options: CameraStartOptions = {}): Promise<MediaStream | null> {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      this.setStatus('insecure_context', {
        status: 'insecure_context',
        title: 'Secure context required',
        message: 'Camera access is blocked on insecure origins. Use HTTPS or localhost.',
        recovery: 'Reload AirWrite from https:// or http://localhost.',
      });
      return null;
    }

    if (
      typeof navigator === 'undefined' ||
      typeof navigator.mediaDevices === 'undefined' ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      this.setStatus('unsupported', {
        status: 'unsupported',
        title: 'Browser unsupported',
        message: 'This browser does not support webcam capture via MediaDevices.getUserMedia.',
        recovery: 'Try a current version of Chrome, Edge, Firefox, or Safari.',
      });
      return null;
    }

    // Cancel any previous stream cleanly before starting a new one.
    this.releaseStream();
    const token = ++this.requestToken;
    this.setStatus('requesting', null);

    const videoConstraints: MediaTrackConstraints = {
      width: { ideal: options.width ?? 1280 },
      height: { ideal: options.height ?? 720 },
      ...(options.deviceId
        ? { deviceId: { exact: options.deviceId } }
        : { facingMode: 'user' }),
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      });

      // If stop() or another start() ran while awaiting permission, release immediately.
      if (token !== this.requestToken) {
        stopStreamTracks(stream);
        return null;
      }

      this.stream = stream;
      const videoTrack = stream.getVideoTracks()[0] ?? null;
      if (videoTrack) {
        this.trackedTrack = videoTrack;
        this.trackEndedListener = () => {
          if (this.trackedTrack !== videoTrack) {
            return;
          }
          this.releaseStream();
          this.setStatus('disconnected', {
            status: 'disconnected',
            title: 'Camera disconnected',
            message: 'The active webcam stream ended unexpectedly or was unplugged.',
            recovery: 'Reconnect your camera or select another device, then click Retry.',
          });
          this.callbacks.onStreamEnded?.();
        };
        videoTrack.addEventListener('ended', this.trackEndedListener);
      }

      this.setStatus('active', null);
      void this.enumerateCameras();
      return stream;
    } catch (error) {
      if (token !== this.requestToken) {
        return null;
      }
      const info = classifyCameraError(error);
      this.setStatus(info.status, info);
      return null;
    }
  }

  stop(): void {
    this.requestToken += 1;
    this.releaseStream();
    if (this.status !== 'idle') {
      this.setStatus('stopped', null);
    }
  }

  dispose(): void {
    this.requestToken += 1;
    this.releaseStream();
    if (
      this.deviceChangeListener &&
      typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices !== 'undefined' &&
      typeof navigator.mediaDevices.removeEventListener === 'function'
    ) {
      navigator.mediaDevices.removeEventListener('devicechange', this.deviceChangeListener);
    }
    this.deviceChangeListener = null;
  }

  private releaseStream(): void {
    if (this.trackedTrack && this.trackEndedListener) {
      this.trackedTrack.removeEventListener('ended', this.trackEndedListener);
    }
    this.trackedTrack = null;
    this.trackEndedListener = null;
    stopStreamTracks(this.stream);
    this.stream = null;
  }
}
