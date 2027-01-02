import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CameraManager, classifyCameraError } from '../cameraManager';

function createMockStream() {
  const listeners = new Map<string, Array<() => void>>();
  const track = {
    kind: 'video',
    stop: vi.fn(),
    addEventListener: vi.fn((event: string, cb: () => void) => {
      const list = listeners.get(event) ?? [];
      list.push(cb);
      listeners.set(event, list);
    }),
    removeEventListener: vi.fn((event: string, cb: () => void) => {
      const list = (listeners.get(event) ?? []).filter((fn) => fn !== cb);
      listeners.set(event, list);
    }),
    triggerEnded: () => {
      for (const cb of listeners.get('ended') ?? []) {
        cb();
      }
    },
  };
  const stream = {
    getTracks: () => [track],
    getVideoTracks: () => [track],
  } as unknown as MediaStream;

  return { stream, track };
}

describe('CameraManager', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('classifies permission denied, missing camera, and busy errors clearly', () => {
    expect(classifyCameraError({ name: 'NotAllowedError' }).status).toBe('permission_denied');
    expect(classifyCameraError({ name: 'NotFoundError' }).status).toBe('no_camera');
    expect(classifyCameraError({ name: 'NotReadableError' }).status).toBe('camera_busy');
  });

  it('starts a stream, enumerates cameras, detects disconnect, and stops tracks on cleanup', async () => {
    const { stream, track } = createMockStream();
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    const enumerateDevices = vi.fn().mockResolvedValue([
      { kind: 'videoinput', deviceId: 'cam-1', label: 'FaceTime HD' },
      { kind: 'audioinput', deviceId: 'mic-1', label: 'Mic' },
    ]);

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia,
        enumerateDevices,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });

    const statuses: string[] = [];
    const onDevices = vi.fn();
    const manager = new CameraManager({
      onStatusChange: (status) => {
        statuses.push(status);
      },
      onDevicesChange: onDevices,
    });

    const active = await manager.start();
    expect(active).toBe(stream);
    expect(manager.getStatus()).toBe('active');
    expect(statuses).toContain('requesting');
    expect(statuses).toContain('active');

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onDevices).toHaveBeenCalledWith([{ deviceId: 'cam-1', label: 'FaceTime HD' }]);

    // Simulate camera unplugging
    track.triggerEnded();
    expect(manager.getStatus()).toBe('disconnected');
    expect(track.stop).toHaveBeenCalled();

    manager.dispose();
  });

  it('releases late-resolving streams if stop() runs while permission prompt is pending (StrictMode safety)', async () => {
    const { stream, track } = createMockStream();
    let resolveMedia: ((value: MediaStream) => void) | null = null;
    const getUserMedia = vi.fn(
      () =>
        new Promise<MediaStream>((resolve) => {
          resolveMedia = resolve;
        }),
    );

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia,
        enumerateDevices: vi.fn().mockResolvedValue([]),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });

    const manager = new CameraManager();
    const pendingStart = manager.start();
    manager.stop();
    (resolveMedia as ((value: MediaStream) => void) | null)?.(stream);

    const result = await pendingStart;
    expect(result).toBeNull();
    expect(track.stop).toHaveBeenCalledTimes(1);
    manager.dispose();
  });

  it('reports permission_denied error when getUserMedia rejects with NotAllowedError', async () => {
    const getUserMedia = vi.fn().mockRejectedValue(Object.assign(new Error('Denied'), { name: 'NotAllowedError' }));
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia,
        enumerateDevices: vi.fn().mockResolvedValue([]),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });

    const manager = new CameraManager();
    const result = await manager.start();
    expect(result).toBeNull();
    expect(manager.getStatus()).toBe('permission_denied');
    expect(manager.getError()?.title).toMatch(/denied/i);
    manager.dispose();
  });
});
