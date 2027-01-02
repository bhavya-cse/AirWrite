/// <reference lib="webworker" />
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type {
  ExecutionDelegate,
  HandednessLabel,
  WorkerInitPayload,
  WorkerRequest,
  WorkerResponse,
} from './types';

let landmarker: HandLandmarker | null = null;
let lastTimestampMs = -1;
let initializing = false;
let cachedModuleFactory: unknown = null;

type WorkerScopeWithImport = typeof self & {
  import?: (url: string) => Promise<unknown>;
  ModuleFactory?: unknown;
};

const workerScope = self as WorkerScopeWithImport;

// MediaPipe's ES module worker loader tries `importScripts()` first (which throws TypeError in module workers),
// then calls `self.import(url)` if defined, otherwise falling back to an unannotated `import(url)` inside
// node_modules that Vite rewrites with `?import` (causing Vite to reject the `/public/mediapipe/wasm/*` file).
// Providing `self.import` with `/* @vite-ignore */` loads the public ES module directly from `/mediapipe/wasm/`.
if (typeof workerScope.import !== 'function') {
  workerScope.import = async (url: string): Promise<unknown> => {
    const resolvedUrl = new URL(url, self.location.origin).href;
    const mod = (await import(/* @vite-ignore */ resolvedUrl)) as { default?: unknown };
    if (workerScope.ModuleFactory) {
      cachedModuleFactory = workerScope.ModuleFactory;
    } else if (mod.default ?? cachedModuleFactory) {
      // Restore ModuleFactory on retries (e.g. GPU -> CPU fallback) because MediaPipe clears it after read
      // and ES module caching will not re-execute the file's top-level global assignment.
      workerScope.ModuleFactory = mod.default ?? cachedModuleFactory;
    }
    return mod;
  };
}

function post(message: WorkerResponse): void {
  self.postMessage(message);
}

function parseHandedness(raw: string | undefined): HandednessLabel {
  if (raw === 'Left' || raw === 'Right') {
    return raw;
  }
  return 'Unknown';
}

async function createLandmarkerWithDelegate(
  wasmBasePath: string,
  modelAssetPath: string,
  payload: WorkerInitPayload,
  delegate: ExecutionDelegate,
): Promise<HandLandmarker> {
  // Second argument `true` selects MediaPipe's ES6 module WASM loader (`vision_wasm_module_internal.*`)
  // so module workers work without importScripts().
  const vision = await FilesetResolver.forVisionTasks(wasmBasePath, true);
  return HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath,
      delegate,
    },
    runningMode: 'VIDEO',
    numHands: payload.numHands,
    minHandDetectionConfidence: payload.confidence.minHandDetectionConfidence,
    minHandPresenceConfidence: payload.confidence.minHandPresenceConfidence,
    minTrackingConfidence: payload.confidence.minTrackingConfidence,
  });
}

async function handleInit(payload: WorkerInitPayload): Promise<void> {
  if (initializing) {
    return;
  }
  initializing = true;
  disposeLandmarker();

  try {
    post({ type: 'STATUS', message: 'Loading MediaPipe WASM and model (GPU)...' });
    let activeDelegate: ExecutionDelegate = payload.preferredDelegate;

    try {
      landmarker = await createLandmarkerWithDelegate(
        payload.wasmBasePath,
        payload.modelAssetPath,
        payload,
        activeDelegate,
      );
    } catch (gpuError) {
      if (activeDelegate === 'GPU') {
        post({
          type: 'STATUS',
          message: 'GPU delegate unavailable — falling back to CPU...',
        });
        activeDelegate = 'CPU';
        landmarker = await createLandmarkerWithDelegate(
          payload.wasmBasePath,
          payload.modelAssetPath,
          payload,
          'CPU',
        );
      } else {
        throw gpuError;
      }
    }

    lastTimestampMs = -1;
    post({ type: 'READY', delegate: activeDelegate });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to initialize MediaPipe HandLandmarker.';
    post({ type: 'ERROR', message, fatal: true });
  } finally {
    initializing = false;
  }
}

function handleDetect(frame: ImageBitmap, timestampMs: number): void {
  const frameWidth = frame.width;
  const frameHeight = frame.height;

  try {
    if (!landmarker) {
      return;
    }

    // MediaPipe VIDEO mode requires strictly monotonically increasing timestamps.
    const safeTimestamp = timestampMs > lastTimestampMs ? timestampMs : lastTimestampMs + 0.01;
    lastTimestampMs = safeTimestamp;

    const startMs = performance.now();
    const result = landmarker.detectForVideo(frame, safeTimestamp);
    const inferenceMs = performance.now() - startMs;

    const primaryLandmarks = result.landmarks[0] ?? [];
    const primaryHandedness = result.handedness[0]?.[0];

    post({
      type: 'RESULT',
      timestampMs: safeTimestamp,
      inferenceMs,
      frameWidth,
      frameHeight,
      handCount: result.landmarks.length,
      landmarks: primaryLandmarks.map((pt) => ({ x: pt.x, y: pt.y, z: pt.z })),
      handedness: parseHandedness(primaryHandedness?.categoryName),
      confidence: primaryHandedness?.score ?? 0,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Hand landmark inference failed.';
    post({ type: 'ERROR', message, fatal: false });
  } finally {
    // Always release transferred ImageBitmap memory immediately after inference.
    frame.close();
  }
}

function disposeLandmarker(): void {
  if (landmarker) {
    try {
      landmarker.close();
    } catch {
      // Ignore close errors during teardown.
    }
    landmarker = null;
  }
  lastTimestampMs = -1;
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const payload = event.data;
  switch (payload.type) {
    case 'INIT':
      void handleInit(payload);
      break;
    case 'DETECT':
      handleDetect(payload.frame, payload.timestampMs);
      break;
    case 'DISPOSE':
      disposeLandmarker();
      break;
  }
};
