import type { HandLandmarker } from '@mediapipe/tasks-vision';
import {
  DEFAULT_CONFIDENCE_CONFIG,
  type DetectionConfidenceConfig,
  type ExecutionDelegate,
  type ExecutionMode,
  type HandDetectionResult,
  type HandednessLabel,
  type WorkerRequest,
  type WorkerResponse,
  type WorkerStatus,
} from './types';

export const MEDIAPIPE_WASM_BASE = '/mediapipe/wasm';
export const MEDIAPIPE_MODEL_PATH = '/mediapipe/hand_landmarker.task';

export interface HandTrackerClientOptions {
  readonly confidence?: DetectionConfidenceConfig;
  readonly preferredDelegate?: ExecutionDelegate;
  readonly onStatusMessage?: (message: string) => void;
  readonly onWorkerStatusChange?: (status: WorkerStatus) => void;
  readonly onReady?: (mode: ExecutionMode, delegate: ExecutionDelegate) => void;
  readonly onResult?: (result: HandDetectionResult, frameWidth: number, frameHeight: number) => void;
  readonly onError?: (message: string, fatal: boolean) => void;
}

function parseHandedness(raw: string | undefined): HandednessLabel {
  if (raw === 'Left' || raw === 'Right') {
    return raw;
  }
  return 'Unknown';
}

/**
 * Manages HandLandmarker execution in a dedicated Web Worker with automatic
 * latest-frame dropping and a resilient main-thread fallback (GPU -> CPU in both paths).
 */
export class HandTrackerClient {
  private worker: Worker | null = null;
  private fallbackLandmarker: HandLandmarker | null = null;
  private mode: ExecutionMode | null = null;
  private delegate: ExecutionDelegate | null = null;
  private workerStatus: WorkerStatus = 'idle';
  private busy = false;
  private busySinceMs = 0;
  private disposed = false;
  private lastMainThreadTs = -1;
  private droppedFrames = 0;
  private readyPromise: Promise<boolean> | null = null;
  private readonly options: HandTrackerClientOptions;

  constructor(options: HandTrackerClientOptions = {}) {
    this.options = options;
  }

  getExecutionMode(): ExecutionMode | null {
    return this.mode;
  }

  getDelegate(): ExecutionDelegate | null {
    return this.delegate;
  }

  getWorkerStatus(): WorkerStatus {
    return this.workerStatus;
  }

  getDroppedFrames(): number {
    return this.droppedFrames;
  }

  isBusy(): boolean {
    return this.busy;
  }

  private getActiveWorker(): Worker | null {
    return this.disposed ? null : this.worker;
  }

  private setWorkerStatus(status: WorkerStatus): void {
    this.workerStatus = status;
    this.options.onWorkerStatusChange?.(status);
  }

  async init(): Promise<boolean> {
    if (this.disposed) {
      return false;
    }
    if (this.readyPromise) {
      return this.readyPromise;
    }
    this.readyPromise = this.startWorkerOrFallback();
    return this.readyPromise;
  }

  private async startWorkerOrFallback(): Promise<boolean> {
    this.setWorkerStatus('initializing');
    this.options.onStatusMessage?.('Starting hand-tracking worker...');

    const workerOk = await this.tryInitWorker();
    if (this.disposed) {
      this.dispose();
      return false;
    }
    if (workerOk) {
      return true;
    }

    this.options.onStatusMessage?.('Worker unavailable — switching to main-thread tracking...');
    this.setWorkerStatus('fallback');
    return this.tryInitMainThread();
  }

  private tryInitWorker(): Promise<boolean> {
    if (typeof Worker === 'undefined' || typeof createImageBitmap !== 'function') {
      return Promise.resolve(false);
    }

    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (!settled) {
          settled = true;
          resolve(ok);
        }
      };

      let worker: Worker;
      try {
        worker = new Worker(new URL('./handTracking.worker.ts', import.meta.url), {
          type: 'module',
        });
      } catch {
        finish(false);
        return;
      }

      this.worker = worker;

      worker.onerror = () => {
        if (!settled) {
          this.terminateWorker();
          finish(false);
        } else {
          this.setWorkerStatus('error');
          this.options.onError?.('Hand-tracking worker encountered an unexpected error.', true);
        }
      };

      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const msg = event.data;
        switch (msg.type) {
          case 'STATUS':
            this.options.onStatusMessage?.(msg.message);
            break;
          case 'READY':
            this.mode = 'worker';
            this.delegate = msg.delegate;
            this.setWorkerStatus('ready');
            this.options.onReady?.('worker', msg.delegate);
            finish(true);
            break;
          case 'RESULT':
            this.busy = false;
            if (this.workerStatus === 'busy') {
              this.setWorkerStatus('ready');
            }
            this.options.onResult?.(
              {
                landmarks: msg.landmarks,
                handedness: msg.handedness,
                confidence: msg.confidence,
                timestampMs: msg.timestampMs,
                inferenceMs: msg.inferenceMs,
                handCount: msg.handCount,
              },
              msg.frameWidth,
              msg.frameHeight,
            );
            break;
          case 'ERROR':
            this.busy = false;
            if (!settled) {
              this.terminateWorker();
              finish(false);
            } else {
              if (msg.fatal) {
                this.setWorkerStatus('error');
              }
              this.options.onError?.(msg.message, msg.fatal);
            }
            break;
        }
      };

      const initMessage: WorkerRequest = {
        type: 'INIT',
        wasmBasePath: MEDIAPIPE_WASM_BASE,
        modelAssetPath: MEDIAPIPE_MODEL_PATH,
        numHands: 1,
        confidence: this.options.confidence ?? DEFAULT_CONFIDENCE_CONFIG,
        preferredDelegate: this.options.preferredDelegate ?? 'GPU',
      };
      worker.postMessage(initMessage);
    });
  }

  private async tryInitMainThread(): Promise<boolean> {
    const confidence = this.options.confidence ?? DEFAULT_CONFIDENCE_CONFIG;
    const preferred = this.options.preferredDelegate ?? 'GPU';

    const build = async (delegate: ExecutionDelegate) => {
      const { FilesetResolver, HandLandmarker: HandLandmarkerClass } = await import(
        '@mediapipe/tasks-vision'
      );
      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_BASE, false);
      return HandLandmarkerClass.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MEDIAPIPE_MODEL_PATH,
          delegate,
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: confidence.minHandDetectionConfidence,
        minHandPresenceConfidence: confidence.minHandPresenceConfidence,
        minTrackingConfidence: confidence.minTrackingConfidence,
      });
    };

    try {
      let activeDelegate: ExecutionDelegate = preferred;
      try {
        this.fallbackLandmarker = await build(activeDelegate);
      } catch (gpuError) {
        if (activeDelegate === 'GPU') {
          this.options.onStatusMessage?.('GPU delegate unavailable — falling back to CPU...');
          activeDelegate = 'CPU';
          this.fallbackLandmarker = await build('CPU');
        } else {
          throw gpuError;
        }
      }

      if (this.disposed) {
        this.dispose();
        return false;
      }

      this.mode = 'main-thread';
      this.delegate = activeDelegate;
      this.lastMainThreadTs = -1;
      this.options.onReady?.('main-thread', activeDelegate);
      return true;
    } catch (error) {
      this.setWorkerStatus('error');
      const message =
        error instanceof Error
          ? error.message
          : 'Failed to load MediaPipe model assets from /mediapipe/.';
      this.options.onError?.(message, true);
      return false;
    }
  }

  /**
   * Submits the newest video frame if idle; drops stale frames instead of queueing.
   */
  async submitFrame(video: HTMLVideoElement, timestampMs: number): Promise<void> {
    if (this.disposed || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
      return;
    }

    if (this.busy) {
      // Guard against a hung worker frame so tracking always resumes cleanly.
      if (this.busySinceMs > 0 && timestampMs - this.busySinceMs > 2000) {
        this.busy = false;
      } else {
        this.droppedFrames += 1;
        return;
      }
    }

    if (this.mode === 'worker' && this.worker) {
      this.busy = true;
      this.busySinceMs = timestampMs;
      this.setWorkerStatus('busy');
      try {
        const bitmap = await createImageBitmap(video);
        const activeWorker = this.getActiveWorker();
        if (!activeWorker) {
          bitmap.close();
          this.busy = false;
          return;
        }
        const message: WorkerRequest = {
          type: 'DETECT',
          frame: bitmap,
          timestampMs,
        };
        activeWorker.postMessage(message, [bitmap]);
      } catch {
        this.busy = false;
        this.setWorkerStatus('ready');
      }
      return;
    }

    if (this.mode === 'main-thread' && this.fallbackLandmarker) {
      this.busy = true;
      this.busySinceMs = timestampMs;
      try {
        const safeTs = timestampMs > this.lastMainThreadTs ? timestampMs : this.lastMainThreadTs + 0.01;
        this.lastMainThreadTs = safeTs;
        const start = performance.now();
        const result = this.fallbackLandmarker.detectForVideo(video, safeTs);
        const inferenceMs = performance.now() - start;

        const landmarks = result.landmarks[0] ?? [];
        const hand = result.handedness[0]?.[0];
        this.options.onResult?.(
          {
            landmarks: landmarks.map((pt) => ({ x: pt.x, y: pt.y, z: pt.z })),
            handedness: parseHandedness(hand?.categoryName),
            confidence: hand?.score ?? 0,
            timestampMs: safeTs,
            inferenceMs,
            handCount: result.landmarks.length,
          },
          video.videoWidth,
          video.videoHeight,
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Hand landmark inference failed.';
        this.options.onError?.(message, false);
      } finally {
        this.busy = false;
      }
    }
  }

  private terminateWorker(): void {
    if (this.worker) {
      try {
        const disposeMsg: WorkerRequest = { type: 'DISPOSE' };
        this.worker.postMessage(disposeMsg);
      } catch {
        // Ignore postMessage failures when worker is already terminated.
      }
      this.worker.terminate();
      this.worker = null;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.busy = false;
    this.terminateWorker();
    if (this.fallbackLandmarker) {
      try {
        this.fallbackLandmarker.close();
      } catch {
        // Ignore close errors.
      }
      this.fallbackLandmarker = null;
    }
    this.mode = null;
    this.delegate = null;
    this.setWorkerStatus('terminated');
  }
}
