export interface NormalizedLandmark {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export type HandednessLabel = 'Left' | 'Right' | 'Unknown';

export type ExecutionDelegate = 'GPU' | 'CPU';

export type ExecutionMode = 'worker' | 'main-thread';

export type WorkerStatus =
  | 'idle'
  | 'initializing'
  | 'ready'
  | 'busy'
  | 'fallback'
  | 'error'
  | 'terminated';

export type CameraStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'stopped'
  | 'permission_denied'
  | 'no_camera'
  | 'camera_busy'
  | 'unsupported'
  | 'insecure_context'
  | 'disconnected'
  | 'error';

export type TrackingStatus =
  | 'idle'
  | 'loading_model'
  | 'ready'
  | 'tracking'
  | 'paused'
  | 'error';

export interface CameraErrorInfo {
  readonly status: CameraStatus;
  readonly title: string;
  readonly message: string;
  readonly recovery: string;
}

export interface CameraDeviceInfo {
  readonly deviceId: string;
  readonly label: string;
}

export interface ActiveRegion {
  /** Normalized left inset (0..0.4). */
  readonly left: number;
  /** Normalized top inset (0..0.4). */
  readonly top: number;
  /** Normalized right inset (0..0.4). */
  readonly right: number;
  /** Normalized bottom inset (0..0.4). */
  readonly bottom: number;
}

export type ObjectFitMode = 'cover' | 'contain';

export interface CoordinateMappingConfig {
  readonly videoWidth: number;
  readonly videoHeight: number;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly mirror: boolean;
  readonly fit: ObjectFitMode;
  readonly activeRegion: ActiveRegion;
}

export type SmoothingPreset = 'responsive' | 'balanced' | 'stable';

export interface OneEuroConfig {
  /** Minimum cutoff frequency in Hz (lower = smoother when slow). */
  readonly minCutoff: number;
  /** Speed coefficient (higher = less lag when moving fast). */
  readonly beta: number;
  /** Cutoff frequency for derivative smoothing in Hz. */
  readonly dCutoff: number;
}

export const SMOOTHING_PRESETS: Record<SmoothingPreset, OneEuroConfig> = {
  responsive: { minCutoff: 1.6, beta: 0.09, dCutoff: 1.0 },
  balanced: { minCutoff: 0.9, beta: 0.055, dCutoff: 1.0 },
  stable: { minCutoff: 0.45, beta: 0.03, dCutoff: 1.0 },
};

export interface DetectionConfidenceConfig {
  readonly minHandDetectionConfidence: number;
  readonly minHandPresenceConfidence: number;
  readonly minTrackingConfidence: number;
}

export const DEFAULT_CONFIDENCE_CONFIG: DetectionConfidenceConfig = {
  minHandDetectionConfidence: 0.55,
  minHandPresenceConfidence: 0.55,
  minTrackingConfidence: 0.5,
};

export const DEFAULT_ACTIVE_REGION: ActiveRegion = {
  left: 0.1,
  top: 0.1,
  right: 0.1,
  bottom: 0.1,
};

/** Canonical MediaPipe 21-landmark hand bone connections. */
export const HAND_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  // Thumb
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  // Index
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  // Middle
  [0, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  // Ring
  [0, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  // Pinky
  [0, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  // Palm bridge
  [5, 9],
  [9, 13],
  [13, 17],
];

export const LANDMARK_INDEX = {
  WRIST: 0,
  THUMB_CMC: 1,
  THUMB_MCP: 2,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_PIP: 6,
  INDEX_DIP: 7,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_PIP: 10,
  MIDDLE_DIP: 11,
  MIDDLE_TIP: 12,
  RING_MCP: 13,
  RING_PIP: 14,
  RING_DIP: 15,
  RING_TIP: 16,
  PINKY_MCP: 17,
  PINKY_PIP: 18,
  PINKY_DIP: 19,
  PINKY_TIP: 20,
} as const;

export interface HandDetectionResult {
  readonly landmarks: readonly NormalizedLandmark[];
  readonly handedness: HandednessLabel;
  readonly confidence: number;
  readonly timestampMs: number;
  readonly inferenceMs: number;
  readonly handCount: number;
}

export interface TrackingFrameSnapshot {
  readonly detected: boolean;
  readonly handCount: number;
  readonly landmarks: readonly NormalizedLandmark[];
  readonly handedness: HandednessLabel;
  readonly confidence: number;
  readonly rawTip: Point2D | null;
  readonly cursor: Point2D | null;
  readonly pinchRatio: number | null;
  readonly indexExtended: boolean;
  readonly gestureState: GestureState;
  readonly inferenceMs: number;
  readonly fps: number;
  readonly timestampMs: number;
  readonly frameWidth: number;
  readonly frameHeight: number;
}

export type GestureState =
  | 'NO_HAND'
  | 'HAND_DETECTED'
  | 'INDEX_EXTENDED'
  | 'PINCH_PENDING'
  | 'PINCHING'
  | 'COOLDOWN';

export interface GestureConfig {
  readonly pinchOnThreshold: number;
  readonly pinchOffThreshold: number;
  readonly pinchConfirmFrames: number;
  readonly releaseConfirmFrames: number;
  readonly cooldownMs: number;
  readonly handLossGraceMs: number;
}

export const DEFAULT_GESTURE_CONFIG: GestureConfig = {
  pinchOnThreshold: 0.34,
  pinchOffThreshold: 0.54,
  pinchConfirmFrames: 3,
  releaseConfirmFrames: 3,
  cooldownMs: 150,
  handLossGraceMs: 220,
};

export type GestureEvent =
  | { readonly type: 'hand_detected'; readonly timestampMs: number; readonly handedness: HandednessLabel }
  | { readonly type: 'hand_lost'; readonly timestampMs: number }
  | { readonly type: 'index_extended_changed'; readonly timestampMs: number; readonly extended: boolean }
  | { readonly type: 'pinch_started'; readonly timestampMs: number; readonly ratio: number; readonly cursor: Point2D | null }
  | { readonly type: 'pinch_ended'; readonly timestampMs: number; readonly ratio: number | null; readonly cursor: Point2D | null }
  | { readonly type: 'tracking_reset'; readonly timestampMs: number };

export interface TrackingDiagnostics {
  readonly cameraStatus: CameraStatus;
  readonly trackingStatus: TrackingStatus;
  readonly workerStatus: WorkerStatus;
  readonly executionMode: ExecutionMode | null;
  readonly delegate: ExecutionDelegate | null;
  readonly fps: number;
  readonly inferenceMs: number;
  readonly handCount: number;
  readonly landmarkCount: number;
  readonly confidence: number;
  readonly handedness: HandednessLabel;
  readonly pinchDistance: number | null;
  readonly pinchRatio: number | null;
  readonly pinchActive: boolean;
  readonly drawingActive: boolean;
  readonly gestureState: GestureState;
  readonly rawTip: Point2D | null;
  readonly rawThumbTip: Point2D | null;
  readonly mappedCursor: Point2D | null;
  readonly filteredCursor: Point2D | null;
  readonly cursor: Point2D | null;
  readonly filterEnabled: boolean;
  readonly dataFresh: boolean;
  readonly framesReceived: number;
  readonly strokeCount: number;
  readonly droppedFrames: number;
}

/* Worker message protocol */
export interface WorkerInitPayload {
  readonly type: 'INIT';
  readonly wasmBasePath: string;
  readonly modelAssetPath: string;
  readonly numHands: number;
  readonly confidence: DetectionConfidenceConfig;
  readonly preferredDelegate: ExecutionDelegate;
}

export interface WorkerDetectPayload {
  readonly type: 'DETECT';
  readonly frame: ImageBitmap;
  readonly timestampMs: number;
}

export interface WorkerDisposePayload {
  readonly type: 'DISPOSE';
}

export type WorkerRequest = WorkerInitPayload | WorkerDetectPayload | WorkerDisposePayload;

export type WorkerResponse =
  | { readonly type: 'STATUS'; readonly message: string }
  | { readonly type: 'READY'; readonly delegate: ExecutionDelegate }
  | {
      readonly type: 'RESULT';
      readonly timestampMs: number;
      readonly inferenceMs: number;
      readonly frameWidth: number;
      readonly frameHeight: number;
      readonly handCount: number;
      readonly landmarks: readonly NormalizedLandmark[];
      readonly handedness: HandednessLabel;
      readonly confidence: number;
    }
  | { readonly type: 'ERROR'; readonly message: string; readonly fatal: boolean };
