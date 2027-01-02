import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  CameraOff,
  Check,
  ChevronDown,
  ChevronUp,
  Eraser,
  FlipHorizontal2,
  Hand,
  Lock,
  Palette,
  PenLine,
  Redo2,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  ErrorState,
  InlineAlert,
  StatusIndicator,
} from '../components/ui';
import { cn } from '../lib/cn';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import {
  CameraManager,
  DEFAULT_ACTIVE_REGION,
  DEFAULT_GESTURE_CONFIG,
  GestureStateMachine,
  HandTrackerClient,
  LANDMARK_INDEX,
  OneEuroFilter2D,
  SMOOTHING_PRESETS,
  StrokeRecorder,
  TouchlessModeController,
  computeActiveRegionFromCorners,
  computePalmCenter,
  computePinchDistance,
  computePinchRatio,
  formatTouchlessMode,
  getPalmEraserDiameter,
  mapLandmarkToCursor,
  renderTrackingOverlay,
  type ActiveRegion,
  type CalibrationCorners,
  type CameraDeviceInfo,
  type CameraErrorInfo,
  type CameraStatus,
  type DrawingTool,
  type ExecutionDelegate,
  type ExecutionMode,
  type GestureEvent,
  type GestureState,
  type HandednessLabel,
  type NormalizedLandmark,
  type Point2D,
  type SmoothingPreset,
  type TouchlessMode,
  type TrackingDiagnostics,
  type TrackingStatus,
  type WorkerStatus,
} from '../vision';

const ZERO_ACTIVE_REGION = { left: 0, top: 0, right: 0, bottom: 0 } as const;
const CALIBRATION_STORAGE_KEY = 'airwrite:edge-calibration:v1';
const CALIBRATION_STEPS = [
  { key: 'topLeft', label: 'top-left' },
  { key: 'topRight', label: 'top-right' },
  { key: 'bottomRight', label: 'bottom-right' },
  { key: 'bottomLeft', label: 'bottom-left' },
] as const;

function loadSavedCalibration(): ActiveRegion | null {
  try {
    const raw = window.localStorage.getItem(CALIBRATION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<ActiveRegion>;
    if (
      typeof parsed.left === 'number' &&
      typeof parsed.right === 'number' &&
      typeof parsed.top === 'number' &&
      typeof parsed.bottom === 'number'
    ) {
      return {
        left: parsed.left,
        right: parsed.right,
        top: parsed.top,
        bottom: parsed.bottom,
      };
    }
  } catch {
    // Ignore storage errors or invalid JSON.
  }
  return null;
}

// Refined pigment ink swatches for user drawing (UI chrome stays strictly in AirWrite's editorial palette).
const INK_COLOR_PRESETS = [
  { label: 'Black', hex: '#1C1F1D' },
  { label: 'White', hex: '#F5F5F0' },
  { label: 'Red', hex: '#B83B32' },
  { label: 'Orange', hex: '#C96A2B' },
  { label: 'Yellow', hex: '#D4A92A' },
  { label: 'Green', hex: '#2E6B47' },
  { label: 'Teal', hex: '#2A7A76' },
  { label: 'Blue', hex: '#2D5D8A' },
  { label: 'Purple', hex: '#6B4E8A' },
  { label: 'Pink', hex: '#B85A78' },
  { label: 'Brown', hex: '#6E4C36' },
  { label: 'Grey', hex: '#7A807A' },
] as const;

const SWATCH_RING_RADIUS = 20;
const SWATCH_RING_CIRCUMFERENCE = 2 * Math.PI * SWATCH_RING_RADIUS;

const INITIAL_DIAGNOSTICS: TrackingDiagnostics = {
  cameraStatus: 'idle',
  trackingStatus: 'idle',
  workerStatus: 'idle',
  executionMode: null,
  delegate: null,
  fps: 0,
  inferenceMs: 0,
  handCount: 0,
  landmarkCount: 0,
  confidence: 0,
  handedness: 'Unknown',
  pinchDistance: null,
  pinchRatio: null,
  pinchActive: false,
  drawingActive: false,
  gestureState: 'NO_HAND',
  rawTip: null,
  rawThumbTip: null,
  mappedCursor: null,
  filteredCursor: null,
  cursor: null,
  filterEnabled: true,
  dataFresh: false,
  framesReceived: 0,
  strokeCount: 0,
  droppedFrames: 0,
};

function formatMediaPipeStatus(status: TrackingStatus): string {
  switch (status) {
    case 'idle':
      return 'Idle';
    case 'loading_model':
      return 'Loading';
    case 'ready':
    case 'tracking':
      return 'Ready';
    case 'paused':
      return 'Paused';
    case 'error':
      return 'Error';
  }
}

function formatGestureState(state: GestureState): string {
  switch (state) {
    case 'NO_HAND':
      return 'No hand';
    case 'HAND_DETECTED':
      return 'Hand detected';
    case 'INDEX_EXTENDED':
      return 'Pointing';
    case 'PINCH_PENDING':
      return 'Pinch pending';
    case 'PINCHING':
      return 'Pinching';
    case 'COOLDOWN':
      return 'Cooldown';
  }
}

export function StudioPage() {
  useDocumentTitle('AirWrite Studio — Hand Tracking');

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [cameraError, setCameraError] = useState<CameraErrorInfo | null>(null);
  const [trackingStatus, setTrackingStatus] = useState<TrackingStatus>('idle');
  const [trackingMessage, setTrackingMessage] = useState<string>('');
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [devices, setDevices] = useState<readonly CameraDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  const [mirror, setMirror] = useState(true);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [showActiveRegion, setShowActiveRegion] = useState(false);
  const [filterEnabled, setFilterEnabled] = useState(true);
  const [smoothingPreset, setSmoothingPreset] = useState<SmoothingPreset>('balanced');
  const [pinchOnThreshold, setPinchOnThreshold] = useState<number>(
    DEFAULT_GESTURE_CONFIG.pinchOnThreshold,
  );
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [diagnostics, setDiagnostics] = useState<TrackingDiagnostics>(INITIAL_DIAGNOSTICS);
  const [recentEvents, setRecentEvents] = useState<readonly GestureEvent[]>([]);
  const [strokeCount, setStrokeCount] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [activeTool, setActiveTool] = useState<DrawingTool>('pen');
  const [inkColor, setInkColor] = useState<string>('#F5F5F0');
  const [brushSize, setBrushSize] = useState<number>(4);
  const [eraserSize, setEraserSize] = useState<number>(28);
  const [deadZonePx, setDeadZonePx] = useState<number>(6);
  const [strokeSmoothing, setStrokeSmoothing] = useState<number>(0.5);
  const [stabilityOpen, setStabilityOpen] = useState(false);
  const [touchlessMode, setTouchlessMode] = useState<TouchlessMode>('NO_HAND');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [hoveredSwatchHex, setHoveredSwatchHex] = useState<string | null>(null);
  const [dwellProgress, setDwellProgress] = useState<number>(0);
  const [colorFlashLabel, setColorFlashLabel] = useState<string | null>(null);

  // High-frequency mutable refs (never trigger per-frame React re-renders).
  const stageRef = useRef<HTMLDivElement | null>(null);
  const stageSwatchRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const palettePanelRef = useRef<HTMLDivElement | null>(null);
  const paletteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraManagerRef = useRef<CameraManager | null>(null);
  const trackerRef = useRef<HandTrackerClient | null>(null);
  const filterRef = useRef<OneEuroFilter2D>(new OneEuroFilter2D(SMOOTHING_PRESETS.balanced));
  const fsmRef = useRef<GestureStateMachine>(new GestureStateMachine(DEFAULT_GESTURE_CONFIG));
  const touchlessRef = useRef<TouchlessModeController>(new TouchlessModeController());
  const strokeRecorderRef = useRef<StrokeRecorder>(new StrokeRecorder());
  const touchlessModeRef = useRef<TouchlessMode>('NO_HAND');
  const paletteOpenRef = useRef(false);
  const hoveredSwatchRef = useRef<string | null>(null);
  const dwellProgressRef = useRef(0);
  const prevCursorRef = useRef<Point2D | null>(null);
  const palmEraseActiveRef = useRef(false);
  const prevPalmNormRef = useRef<Point2D | null>(null);
  const palmDetectedRef = useRef(false);
  const twoFingerDetectedRef = useRef(false);
  const colorFlashTimerRef = useRef<number | null>(null);
  const [palmDetectedLive, setPalmDetectedLive] = useState(false);
  const [twoFingerDetectedLive, setTwoFingerDetectedLive] = useState(false);
  const [calibratedRegion, setCalibratedRegion] = useState<ActiveRegion | null>(() =>
    loadSavedCalibration(),
  );
  const [calibrationStepIdx, setCalibrationStepIdx] = useState<number | null>(null);
  const [calibrationMessage, setCalibrationMessage] = useState<string | null>(null);
  const calibratedRegionRef = useRef<ActiveRegion | null>(calibratedRegion);
  const calibrationCornersRef = useRef<Partial<CalibrationCorners>>({});
  const calibrationStepRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const tabHiddenRef = useRef(false);
  const mirrorRef = useRef(mirror);
  const showLandmarksRef = useRef(showLandmarks);
  const showActiveRegionRef = useRef(showActiveRegion);
  const filterEnabledRef = useRef(filterEnabled);
  const activeToolRef = useRef<DrawingTool>(activeTool);
  const inkColorRef = useRef<string>(inkColor);
  const brushSizeRef = useRef<number>(brushSize);
  const eraserSizeRef = useRef<number>(eraserSize);
  const deadZonePxRef = useRef<number>(deadZonePx);
  const strokeSmoothingRef = useRef<number>(strokeSmoothing);
  const pinchOnThresholdRef = useRef<number>(pinchOnThreshold);
  const pointerCursorRef = useRef<Point2D | null>(null);

  const liveRef = useRef<{
    cameraStatus: CameraStatus;
    trackingStatus: TrackingStatus;
    workerStatus: WorkerStatus;
    executionMode: ExecutionMode | null;
    delegate: ExecutionDelegate | null;
    landmarks: readonly NormalizedLandmark[];
    handCount: number;
    confidence: number;
    handedness: HandednessLabel;
    rawTip: Point2D | null;
    rawThumbTip: Point2D | null;
    mappedCursor: Point2D | null;
    filteredCursor: Point2D | null;
    cursor: Point2D | null;
    pinchDistance: number | null;
    pinchRatio: number | null;
    indexExtended: boolean;
    gestureState: GestureState;
    inferenceMs: number;
    fps: number;
    frameWidth: number;
    frameHeight: number;
    lastResultTimeMs: number;
    lastReceivedWallMs: number;
    framesReceived: number;
    events: GestureEvent[];
  }>({
    cameraStatus: 'idle',
    trackingStatus: 'idle',
    workerStatus: 'idle',
    executionMode: null,
    delegate: null,
    landmarks: [],
    handCount: 0,
    confidence: 0,
    handedness: 'Unknown',
    rawTip: null,
    rawThumbTip: null,
    mappedCursor: null,
    filteredCursor: null,
    cursor: null,
    pinchDistance: null,
    pinchRatio: null,
    indexExtended: false,
    gestureState: 'NO_HAND',
    inferenceMs: 0,
    fps: 0,
    frameWidth: 0,
    frameHeight: 0,
    lastResultTimeMs: 0,
    lastReceivedWallMs: 0,
    framesReceived: 0,
    events: [],
  });

  // Sync UI option toggles into refs for the animation loop.
  useEffect(() => {
    mirrorRef.current = mirror;
  }, [mirror]);

  useEffect(() => {
    showLandmarksRef.current = showLandmarks;
  }, [showLandmarks]);

  useEffect(() => {
    showActiveRegionRef.current = showActiveRegion;
  }, [showActiveRegion]);

  useEffect(() => {
    filterEnabledRef.current = filterEnabled;
    if (filterEnabled) {
      filterRef.current.reset();
    }
  }, [filterEnabled]);

  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

  useEffect(() => {
    inkColorRef.current = inkColor;
  }, [inkColor]);

  useEffect(() => {
    brushSizeRef.current = brushSize;
  }, [brushSize]);

  useEffect(() => {
    eraserSizeRef.current = eraserSize;
  }, [eraserSize]);

  useEffect(() => {
    deadZonePxRef.current = deadZonePx;
  }, [deadZonePx]);

  useEffect(() => {
    strokeSmoothingRef.current = strokeSmoothing;
  }, [strokeSmoothing]);

  useEffect(() => {
    pinchOnThresholdRef.current = pinchOnThreshold;
  }, [pinchOnThreshold]);

  useEffect(() => {
    calibratedRegionRef.current = calibratedRegion;
  }, [calibratedRegion]);

  useEffect(() => {
    calibrationStepRef.current = calibrationStepIdx;
  }, [calibrationStepIdx]);

  useEffect(() => {
    filterRef.current.updateConfig(SMOOTHING_PRESETS[smoothingPreset]);
  }, [smoothingPreset]);

  useEffect(() => {
    fsmRef.current.updateConfig({
      pinchOnThreshold,
      pinchOffThreshold: Math.min(0.85, pinchOnThreshold + 0.2),
    });
  }, [pinchOnThreshold]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const clearOverlayCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  const syncStrokeUi = useCallback(() => {
    const recorder = strokeRecorderRef.current;
    const totalVisible =
      recorder.getCompletedCount() + (recorder.isDrawing() ? 1 : 0);
    setStrokeCount((prev) => (prev === totalVisible ? prev : totalVisible));
    const undoAvailable = recorder.canUndo();
    setCanUndo((prev) => (prev === undoAvailable ? prev : undoAvailable));
    const redoAvailable = recorder.canRedo();
    setCanRedo((prev) => (prev === redoAvailable ? prev : redoAvailable));
  }, []);

  const commitActiveStroke = useCallback(() => {
    strokeRecorderRef.current.commitActive();
    syncStrokeUi();
  }, [syncStrokeUi]);

  const clearStrokes = useCallback(() => {
    strokeRecorderRef.current.clear();
    syncStrokeUi();
  }, [syncStrokeUi]);

  const undoLastStroke = useCallback(() => {
    strokeRecorderRef.current.undo();
    syncStrokeUi();
  }, [syncStrokeUi]);

  const redoLastStroke = useCallback(() => {
    strokeRecorderRef.current.redo();
    syncStrokeUi();
  }, [syncStrokeUi]);

  const resetTrackingState = useCallback(() => {
    commitActiveStroke();
    strokeRecorderRef.current.endEraseGesture();
    touchlessRef.current.reset();
    touchlessModeRef.current = 'NO_HAND';
    paletteOpenRef.current = false;
    hoveredSwatchRef.current = null;
    dwellProgressRef.current = 0;
    prevCursorRef.current = null;
    palmEraseActiveRef.current = false;
    prevPalmNormRef.current = null;
    setPaletteOpen(false);
    setHoveredSwatchHex(null);
    setDwellProgress(0);
    filterRef.current.reset();
    const resetEvent = fsmRef.current.reset(performance.now());
    liveRef.current.landmarks = [];
    liveRef.current.handCount = 0;
    liveRef.current.confidence = 0;
    liveRef.current.handedness = 'Unknown';
    liveRef.current.rawTip = null;
    liveRef.current.rawThumbTip = null;
    liveRef.current.mappedCursor = null;
    liveRef.current.filteredCursor = null;
    liveRef.current.cursor = null;
    liveRef.current.pinchDistance = null;
    liveRef.current.pinchRatio = null;
    liveRef.current.indexExtended = false;
    liveRef.current.gestureState = 'NO_HAND';
    liveRef.current.fps = 0;
    liveRef.current.inferenceMs = 0;
    liveRef.current.lastResultTimeMs = 0;
    liveRef.current.lastReceivedWallMs = 0;
    liveRef.current.framesReceived = 0;
    liveRef.current.events = [resetEvent, ...liveRef.current.events].slice(0, 6);
    if (strokeRecorderRef.current.getCompletedCount() === 0) {
      clearOverlayCanvas();
    }
  }, [clearOverlayCanvas, commitActiveStroke]);

  const resizeCanvasToStage = useCallback((): {
    width: number;
    height: number;
    dpr: number;
  } | null => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) {
      return null;
    }
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Derive exact X/Y scales from the rounded backing store to prevent sub-pixel edge drift.
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    }
    return { width: rect.width, height: rect.height, dpr };
  }, []);

  const resolveActiveRegion = useCallback((): ActiveRegion => {
    if (calibratedRegionRef.current) {
      return calibratedRegionRef.current;
    }
    return showActiveRegionRef.current ? DEFAULT_ACTIVE_REGION : ZERO_ACTIVE_REGION;
  }, []);

  const renderOverlayFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas) {
      return;
    }
    const stageSize = resizeCanvasToStage();
    const ctx = canvas.getContext('2d');
    if (!ctx || !stageSize) {
      return;
    }
    const activeRegion = resolveActiveRegion();
    const activeStep =
      calibrationStepRef.current !== null ? CALIBRATION_STEPS[calibrationStepRef.current] : null;
    renderTrackingOverlay(ctx, {
      landmarks: liveRef.current.landmarks,
      cursor: liveRef.current.cursor,
      gestureState: liveRef.current.gestureState,
      indexExtended: liveRef.current.indexExtended,
      showActiveRegion: showActiveRegionRef.current || calibratedRegionRef.current !== null,
      showLandmarks: showLandmarksRef.current,
      strokes: strokeRecorderRef.current.getCompletedStrokes(),
      activeStroke: strokeRecorderRef.current.getActiveStroke(),
      tool: activeToolRef.current,
      inkColor: inkColorRef.current,
      eraserSize: eraserSizeRef.current,
      pointerCursor: pointerCursorRef.current,
      strokeSmoothing: strokeSmoothingRef.current,
      palmEraserActive: palmEraseActiveRef.current,
      hoveringSwatch:
        paletteOpenRef.current && hoveredSwatchRef.current !== null && !palmEraseActiveRef.current,
      hoveredSwatchColor: hoveredSwatchRef.current,
      dwellProgress: dwellProgressRef.current,
      calibrationTarget: activeStep ? activeStep.key : null,
      mapping: {
        videoWidth: liveRef.current.frameWidth || video?.videoWidth || stageSize.width,
        videoHeight: liveRef.current.frameHeight || video?.videoHeight || stageSize.height,
        canvasWidth: stageSize.width,
        canvasHeight: stageSize.height,
        mirror: mirrorRef.current,
        fit: 'cover',
        activeRegion,
      },
    });
  }, [resizeCanvasToStage, resolveActiveRegion]);

  const startLoop = useCallback(() => {
    stopLoop();

    const tick = () => {
      if (!mountedRef.current) {
        return;
      }

      const video = videoRef.current;
      const tracker = trackerRef.current;

      if (
        !tabHiddenRef.current &&
        video &&
        tracker &&
        liveRef.current.cameraStatus === 'active' &&
        (liveRef.current.trackingStatus === 'ready' || liveRef.current.trackingStatus === 'tracking')
      ) {
        void tracker.submitFrame(video, performance.now());
      }

      if (!tabHiddenRef.current) {
        renderOverlayFrame();
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [renderOverlayFrame, stopLoop]);

  const stopSession = useCallback(() => {
    stopLoop();
    cameraManagerRef.current?.stop();
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    trackerRef.current?.dispose();
    trackerRef.current = null;
    liveRef.current.workerStatus = 'terminated';
    liveRef.current.executionMode = null;
    liveRef.current.delegate = null;
    liveRef.current.trackingStatus = 'idle';
    resetTrackingState();
    if (mountedRef.current) {
      setTrackingStatus('idle');
      setTrackingMessage('');
      setTrackingError(null);
    }
  }, [resetTrackingState, stopLoop]);

  const isMounted = useCallback(() => mountedRef.current, []);

  const startSession = useCallback(
    async (overrideDeviceId?: string) => {
      const manager = cameraManagerRef.current;
      if (!manager) {
        return;
      }

      setTrackingError(null);
      setCameraError(null);
      resetTrackingState();

      const deviceId = overrideDeviceId !== undefined ? overrideDeviceId : selectedDeviceId;
      const stream = await manager.start({
        ...(deviceId ? { deviceId } : {}),
        width: 1280,
        height: 720,
      });

      if (!stream) {
        return;
      }

      if (!isMounted()) {
        manager.stop();
        return;
      }

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        try {
          await video.play();
        } catch {
          // Autoplay might be interrupted; metadata listener keeps preview ready.
        }
      }

      if (!isMounted()) {
        manager.stop();
        return;
      }

      resizeCanvasToStage();

      // Dispose any prior tracker cleanly before initializing a fresh one.
      trackerRef.current?.dispose();
      liveRef.current.trackingStatus = 'loading_model';
      setTrackingStatus('loading_model');
      setTrackingMessage('Initializing local MediaPipe HandLandmarker...');

      const tracker = new HandTrackerClient({
        preferredDelegate: 'GPU',
        onStatusMessage: (msg) => {
          if (mountedRef.current) {
            setTrackingMessage(msg);
          }
        },
        onWorkerStatusChange: (status) => {
          liveRef.current.workerStatus = status;
        },
        onReady: (mode, delegate) => {
          if (!mountedRef.current) {
            return;
          }
          liveRef.current.executionMode = mode;
          liveRef.current.delegate = delegate;
          liveRef.current.trackingStatus = 'ready';
          setTrackingStatus('ready');
          setTrackingMessage(
            `Ready (${mode === 'worker' ? 'Web Worker' : 'main-thread fallback'} · ${delegate})`,
          );
          startLoop();
        },
        onResult: (result, frameWidth, frameHeight) => {
          if (!mountedRef.current) {
            return;
          }

          const now = result.timestampMs;
          const prev = liveRef.current.lastResultTimeMs;
          if (prev > 0) {
            const instFps = 1000 / Math.max(1, now - prev);
            liveRef.current.fps =
              liveRef.current.fps === 0
                ? instFps
                : liveRef.current.fps * 0.8 + instFps * 0.2;
          }
          liveRef.current.lastResultTimeMs = now;
          liveRef.current.lastReceivedWallMs = performance.now();
          liveRef.current.framesReceived += 1;
          liveRef.current.inferenceMs = result.inferenceMs;
          liveRef.current.frameWidth = frameWidth;
          liveRef.current.frameHeight = frameHeight;
          liveRef.current.handCount = result.handCount;

          const detected = result.landmarks.length >= 21;
          const stageRect = stageRef.current?.getBoundingClientRect() ?? null;
          let rawTip: Point2D | null = null;
          let rawThumbTip: Point2D | null = null;
          let mappedCursor: Point2D | null = null;
          let filteredCursor: Point2D | null = null;
          let activeCursor: Point2D | null = null;
          let pinchDistance: number | null = null;
          let pinchRatio: number | null = null;

          if (detected) {
            const indexTip = result.landmarks[LANDMARK_INDEX.INDEX_TIP];
            const thumbTip = result.landmarks[LANDMARK_INDEX.THUMB_TIP];

            if (indexTip) {
              rawTip = { x: indexTip.x, y: indexTip.y };
            }
            if (thumbTip) {
              rawThumbTip = { x: thumbTip.x, y: thumbTip.y };
            }

            if (indexTip && stageRect && stageRect.width > 0 && stageRect.height > 0) {
              const activeRegion = resolveActiveRegion();
              mappedCursor = mapLandmarkToCursor(indexTip, {
                videoWidth: frameWidth,
                videoHeight: frameHeight,
                canvasWidth: stageRect.width,
                canvasHeight: stageRect.height,
                mirror: mirrorRef.current,
                fit: 'cover',
                activeRegion,
              });
              filteredCursor = filterRef.current.filter(mappedCursor, now);
              activeCursor = filterEnabledRef.current ? filteredCursor : mappedCursor;
            }

            pinchDistance = computePinchDistance(result.landmarks);
            pinchRatio = computePinchRatio(result.landmarks, frameWidth, frameHeight);
            liveRef.current.trackingStatus = 'tracking';
          } else {
            // Reset One Euro Filter when tracking drops so reacquisition never snaps from stale coords.
            filterRef.current.reset();
            liveRef.current.trackingStatus = 'ready';
          }

          const gestureOutput = fsmRef.current.update({
            detected,
            landmarks: result.landmarks,
            handedness: result.handedness,
            pinchRatio,
            cursor: activeCursor,
            timestampMs: now,
          });

          // Compute per-frame cursor speed for hover-dwell velocity guard.
          let cursorSpeedPx = 0;
          if (activeCursor && prevCursorRef.current) {
            cursorSpeedPx = Math.hypot(
              activeCursor.x - prevCursorRef.current.x,
              activeCursor.y - prevCursorRef.current.y,
            );
          }
          prevCursorRef.current = activeCursor;

          // Hit-test floating palette swatches only while the floating palette is open.
          let hoveredHex: string | null = null;
          if (
            paletteOpenRef.current &&
            activeCursor &&
            stageRect &&
            stageRect.width > 0 &&
            stageRect.height > 0
          ) {
            const HIT_PAD_PX = 10;
            const cursorClientX = stageRect.left + activeCursor.x;
            const cursorClientY = stageRect.top + activeCursor.y;
            for (const [hex, btn] of stageSwatchRefs.current.entries()) {
              const r = btn.getBoundingClientRect();
              if (
                r.width > 0 &&
                r.height > 0 &&
                cursorClientX >= r.left - HIT_PAD_PX &&
                cursorClientX <= r.right + HIT_PAD_PX &&
                cursorClientY >= r.top - HIT_PAD_PX &&
                cursorClientY <= r.bottom + HIT_PAD_PX
              ) {
                hoveredHex = hex;
                break;
              }
            }
          }

          const touchlessOutput = touchlessRef.current.update({
            detected,
            landmarks: result.landmarks,
            pinchRatio,
            gestureState: gestureOutput.state,
            gestureEvents: gestureOutput.events,
            hoveredSwatchHex: hoveredHex,
            cursorSpeedPx,
            timestampMs: now,
          });

          touchlessModeRef.current = touchlessOutput.mode;
          paletteOpenRef.current = touchlessOutput.paletteOpen;
          hoveredSwatchRef.current = touchlessOutput.paletteOpen ? hoveredHex : null;
          dwellProgressRef.current = touchlessOutput.dwellProgress;
          palmDetectedRef.current = touchlessOutput.palmDetected;
          twoFingerDetectedRef.current = touchlessOutput.twoFingerDetected;

          if (touchlessOutput.resetGestureFsm) {
            // Clear stale pinch hysteresis/cooldown immediately after the selection pinch releases
            // so the very next pinch starts drawing without needing a wide open-palm reset.
            fsmRef.current.reset(now);
            strokeRecorderRef.current.endEraseGesture();
          }

          if (touchlessOutput.selectedSwatchHex) {
            const chosenHex = touchlessOutput.selectedSwatchHex;
            inkColorRef.current = chosenHex;
            activeToolRef.current = 'pen';
            setInkColor(chosenHex);
            setActiveTool('pen');
            const presetLabel =
              INK_COLOR_PRESETS.find((s) => s.hex.toLowerCase() === chosenHex.toLowerCase())
                ?.label ?? chosenHex;
            setColorFlashLabel(`${presetLabel} selected`);
            if (colorFlashTimerRef.current !== null) {
              window.clearTimeout(colorFlashTimerRef.current);
            }
            colorFlashTimerRef.current = window.setTimeout(() => {
              setColorFlashLabel(null);
              colorFlashTimerRef.current = null;
            }, 1200);
          }

          // When OPEN_PALM_ERASING is confirmed, anchor the eraser strictly to steady palm center.
          const wasPalmErasing = palmEraseActiveRef.current;
          palmEraseActiveRef.current = touchlessOutput.eraseActive;
          if (touchlessOutput.eraseActive && detected && stageRect && stageRect.width > 0 && stageRect.height > 0) {
            commitActiveStroke();
            if (!wasPalmErasing) {
              // Reset filter on index-tip -> palm-center transition so the eraser starts cleanly under the palm.
              filterRef.current.reset();
            }
            const palmCenter = computePalmCenter(result.landmarks);
            if (palmCenter) {
              const activeRegion = resolveActiveRegion();
              const palmCursor = mapLandmarkToCursor(palmCenter, {
                videoWidth: frameWidth,
                videoHeight: frameHeight,
                canvasWidth: stageRect.width,
                canvasHeight: stageRect.height,
                mirror: mirrorRef.current,
                fit: 'cover',
                activeRegion,
              });
              activeCursor = filterEnabledRef.current
                ? filterRef.current.filter(palmCursor, now)
                : palmCursor;
              const palmNorm = {
                x: activeCursor.x / stageRect.width,
                y: activeCursor.y / stageRect.height,
              };
              const palmEraserDiameter = getPalmEraserDiameter(eraserSizeRef.current);
              strokeRecorderRef.current.eraseSegment(
                prevPalmNormRef.current,
                palmNorm,
                stageRect.width,
                stageRect.height,
                palmEraserDiameter,
              );
              prevPalmNormRef.current = palmNorm;
            }
          } else {
            if (wasPalmErasing) {
              strokeRecorderRef.current.endEraseGesture();
              prevPalmNormRef.current = null;
              filterRef.current.reset();
            }

            // Drive continuous pinch-to-write strokes in normalized stage coordinates so resizes preserve ink.
            const normPoint =
              activeCursor && stageRect && stageRect.width > 0 && stageRect.height > 0
                ? { x: activeCursor.x / stageRect.width, y: activeCursor.y / stageRect.height }
                : null;

            const pinchOffThreshold = Math.min(0.85, pinchOnThresholdRef.current + 0.2);
            const isCalibrating = calibrationStepRef.current !== null;
            const suppressAppend =
              isCalibrating ||
              touchlessOutput.suppressCanvasDraw ||
              (pinchRatio !== null && pinchRatio > pinchOffThreshold);

            if (touchlessOutput.suppressCanvasDraw || isCalibrating) {
              commitActiveStroke();
            }

            strokeRecorderRef.current.update({
              gestureState:
                touchlessOutput.suppressCanvasDraw || isCalibrating
                  ? 'INDEX_EXTENDED'
                  : gestureOutput.state,
              events:
                touchlessOutput.suppressCanvasDraw || isCalibrating
                  ? []
                  : gestureOutput.events,
              normPoint,
              stageWidth: stageRect?.width ?? 0,
              stageHeight: stageRect?.height ?? 0,
              timestampMs: now,
              minPointDistancePx: deadZonePxRef.current,
              suppressAppend,
              style: {
                tool: activeToolRef.current,
                color: inkColorRef.current,
                brushSize: brushSizeRef.current,
                eraserSize: eraserSizeRef.current,
              },
            });
          }

          liveRef.current.landmarks = detected ? result.landmarks : [];
          liveRef.current.handedness = detected ? result.handedness : 'Unknown';
          liveRef.current.confidence = detected ? result.confidence : 0;
          liveRef.current.rawTip = rawTip;
          liveRef.current.rawThumbTip = rawThumbTip;
          liveRef.current.mappedCursor = mappedCursor;
          liveRef.current.filteredCursor = filteredCursor;
          liveRef.current.cursor = activeCursor;
          liveRef.current.pinchDistance = pinchDistance;
          liveRef.current.pinchRatio = pinchRatio;
          liveRef.current.indexExtended = gestureOutput.indexExtended;
          liveRef.current.gestureState = gestureOutput.state;

          if (gestureOutput.events.length > 0) {
            liveRef.current.events = [...gestureOutput.events, ...liveRef.current.events].slice(0, 6);
          }
        },
        onError: (message, fatal) => {
          if (!mountedRef.current) {
            return;
          }
          if (fatal) {
            liveRef.current.trackingStatus = 'error';
            setTrackingStatus('error');
            setTrackingError(message);
          }
        },
      });

      trackerRef.current = tracker;
      await tracker.init();
    },
    [
      commitActiveStroke,
      isMounted,
      resetTrackingState,
      resizeCanvasToStage,
      resolveActiveRegion,
      selectedDeviceId,
      startLoop,
    ],
  );

  // Camera manager lifecycle & strict teardown on unmount / route leave.
  useEffect(() => {
    mountedRef.current = true;
    const manager = new CameraManager({
      onStatusChange: (status, err) => {
        liveRef.current.cameraStatus = status;
        if (!mountedRef.current) {
          return;
        }
        setCameraStatus(status);
        setCameraError(err);
        if (status === 'disconnected') {
          stopLoop();
          trackerRef.current?.dispose();
          trackerRef.current = null;
          resetTrackingState();
          setTrackingStatus('idle');
        }
      },
      onDevicesChange: (list) => {
        if (mountedRef.current) {
          setDevices(list);
        }
      },
    });
    cameraManagerRef.current = manager;

    // Throttled diagnostics snapshot (~10 Hz) — zero per-frame React re-renders.
    const diagTimer = window.setInterval(() => {
      if (!mountedRef.current) {
        return;
      }
      const live = liveRef.current;
      const recorder = strokeRecorderRef.current;
      const dataFresh =
        live.handCount > 0 &&
        live.lastReceivedWallMs > 0 &&
        performance.now() - live.lastReceivedWallMs < 250;
      const completedStrokes = recorder.getCompletedCount();
      const drawingActive = recorder.isDrawing();
      setTrackingStatus((prev) => (prev === live.trackingStatus ? prev : live.trackingStatus));
      setDiagnostics({
        cameraStatus: live.cameraStatus,
        trackingStatus: live.trackingStatus,
        workerStatus: live.workerStatus,
        executionMode: live.executionMode,
        delegate: live.delegate,
        fps: live.fps,
        inferenceMs: live.inferenceMs,
        handCount: live.handCount,
        landmarkCount: live.landmarks.length,
        confidence: live.confidence,
        handedness: live.handedness,
        pinchDistance: live.pinchDistance,
        pinchRatio: live.pinchRatio,
        pinchActive: live.gestureState === 'PINCHING',
        drawingActive,
        gestureState: live.gestureState,
        rawTip: live.rawTip,
        rawThumbTip: live.rawThumbTip,
        mappedCursor: live.mappedCursor,
        filteredCursor: live.filteredCursor,
        cursor: live.cursor,
        filterEnabled: filterEnabledRef.current,
        dataFresh,
        framesReceived: live.framesReceived,
        strokeCount: completedStrokes,
        droppedFrames: trackerRef.current?.getDroppedFrames() ?? 0,
      });
      setStrokeCount((prev) => {
        const next = completedStrokes + (drawingActive ? 1 : 0);
        return prev === next ? prev : next;
      });
      const undoAvailable = recorder.canUndo();
      setCanUndo((prev) => (prev === undoAvailable ? prev : undoAvailable));
      const redoAvailable = recorder.canRedo();
      setCanRedo((prev) => (prev === redoAvailable ? prev : redoAvailable));
      const modeNow = touchlessModeRef.current;
      setTouchlessMode((prev) => (prev === modeNow ? prev : modeNow));
      const paletteNow = paletteOpenRef.current;
      setPaletteOpen((prev) => (prev === paletteNow ? prev : paletteNow));
      const hoveredNow = hoveredSwatchRef.current;
      setHoveredSwatchHex((prev) => (prev === hoveredNow ? prev : hoveredNow));
      const dwellNow = dwellProgressRef.current;
      setDwellProgress((prev) => (Math.abs(prev - dwellNow) < 0.01 ? prev : dwellNow));
      const palmNow = palmDetectedRef.current;
      setPalmDetectedLive((prev) => (prev === palmNow ? prev : palmNow));
      const twoNow = twoFingerDetectedRef.current;
      setTwoFingerDetectedLive((prev) => (prev === twoNow ? prev : twoNow));
      setRecentEvents(live.events);
    }, 100);

    const handleVisibilityChange = () => {
      tabHiddenRef.current = document.hidden;
      if (document.hidden && liveRef.current.cameraStatus === 'active') {
        liveRef.current.trackingStatus = 'paused';
        setTrackingStatus('paused');
      } else if (!document.hidden && trackerRef.current && liveRef.current.cameraStatus === 'active') {
        liveRef.current.trackingStatus = 'ready';
        setTrackingStatus('ready');
      }
    };

    const handleResize = () => {
      resizeCanvasToStage();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      mountedRef.current = false;
      window.clearInterval(diagTimer);
      if (colorFlashTimerRef.current !== null) {
        window.clearTimeout(colorFlashTimerRef.current);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      stopLoop();
      trackerRef.current?.dispose();
      trackerRef.current = null;
      manager.dispose();
      cameraManagerRef.current = null;
    };
  }, [resetTrackingState, resizeCanvasToStage, stopLoop]);

  const closePalette = useCallback(() => {
    touchlessRef.current.setPaletteOpen(false);
    paletteOpenRef.current = false;
    hoveredSwatchRef.current = null;
    dwellProgressRef.current = 0;
    setPaletteOpen(false);
    setHoveredSwatchHex(null);
    setDwellProgress(0);
  }, []);

  const selectInkColor = useCallback(
    (hex: string, label?: string, closeAfter = true) => {
      const normalized = hex.toUpperCase();
      inkColorRef.current = normalized;
      activeToolRef.current = 'pen';
      setInkColor(normalized);
      setActiveTool('pen');
      if (closeAfter) {
        closePalette();
      }
      const resolvedLabel =
        label ??
        INK_COLOR_PRESETS.find((s) => s.hex.toLowerCase() === normalized.toLowerCase())?.label ??
        normalized;
      setColorFlashLabel(`${resolvedLabel} selected`);
      if (colorFlashTimerRef.current !== null) {
        window.clearTimeout(colorFlashTimerRef.current);
      }
      colorFlashTimerRef.current = window.setTimeout(() => {
        setColorFlashLabel(null);
        colorFlashTimerRef.current = null;
      }, 1200);
    },
    [closePalette],
  );

  const startEdgeCalibration = useCallback(() => {
    calibrationCornersRef.current = {};
    setCalibrationMessage(null);
    setCalibrationStepIdx(0);
    calibrationStepRef.current = 0;
  }, []);

  const cancelEdgeCalibration = useCallback(() => {
    calibrationCornersRef.current = {};
    setCalibrationStepIdx(null);
    calibrationStepRef.current = null;
    setCalibrationMessage(null);
  }, []);

  const resetEdgeCalibration = useCallback(() => {
    try {
      window.localStorage.removeItem(CALIBRATION_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
    setCalibratedRegion(null);
    calibratedRegionRef.current = null;
    setCalibrationStepIdx(null);
    calibrationStepRef.current = null;
    setCalibrationMessage('Edge calibration reset to 1:1 full frame.');
    filterRef.current.reset();
  }, []);

  const captureCalibrationCorner = useCallback(() => {
    const stepIdx = calibrationStepRef.current;
    if (stepIdx === null) {
      return;
    }
    const step = CALIBRATION_STEPS[stepIdx];
    const tip = liveRef.current.rawTip;
    if (!step || !tip) {
      setCalibrationMessage('Show your index finger clearly before capturing this corner.');
      return;
    }

    const updated: Partial<CalibrationCorners> = {
      ...calibrationCornersRef.current,
      [step.key]: { x: tip.x, y: tip.y },
    };
    calibrationCornersRef.current = updated;

    if (stepIdx < CALIBRATION_STEPS.length - 1) {
      setCalibrationStepIdx(stepIdx + 1);
      calibrationStepRef.current = stepIdx + 1;
      setCalibrationMessage(null);
      return;
    }

    const stage = stageRef.current;
    const rect = stage?.getBoundingClientRect();
    if (
      !updated.topLeft ||
      !updated.topRight ||
      !updated.bottomRight ||
      !updated.bottomLeft ||
      !rect ||
      rect.width <= 0 ||
      rect.height <= 0
    ) {
      cancelEdgeCalibration();
      setCalibrationMessage('Could not finish calibration. Try again.');
      return;
    }

    const region = computeActiveRegionFromCorners(
      {
        topLeft: updated.topLeft,
        topRight: updated.topRight,
        bottomRight: updated.bottomRight,
        bottomLeft: updated.bottomLeft,
      },
      {
        videoWidth: liveRef.current.frameWidth || rect.width,
        videoHeight: liveRef.current.frameHeight || rect.height,
        canvasWidth: rect.width,
        canvasHeight: rect.height,
        mirror: mirrorRef.current,
        fit: 'cover',
      },
    );

    if (!region) {
      setCalibrationMessage('Corners were too close together — please recalibrate wider.');
      calibrationCornersRef.current = {};
      setCalibrationStepIdx(0);
      calibrationStepRef.current = 0;
      return;
    }

    setCalibratedRegion(region);
    calibratedRegionRef.current = region;
    setShowActiveRegion(true);
    setCalibrationStepIdx(null);
    calibrationStepRef.current = null;
    setCalibrationMessage('Edge calibration saved.');
    filterRef.current.reset();
    try {
      window.localStorage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify(region));
    } catch {
      // Ignore storage errors.
    }
  }, [cancelEdgeCalibration]);

  // Allow pressing Space to capture the active corner during 4-corner calibration.
  useEffect(() => {
    if (calibrationStepIdx === null) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        cancelEdgeCalibration();
      } else if (event.code === 'Space') {
        event.preventDefault();
        captureCalibrationCorner();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [calibrationStepIdx, cancelEdgeCalibration, captureCalibrationCorner]);

  // Close floating colour palette on Escape key or clicking outside.
  useEffect(() => {
    if (!paletteOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closePalette();
        paletteTriggerRef.current?.focus();
      }
    };

    const handleOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) {
        return;
      }
      if (
        palettePanelRef.current?.contains(target) ||
        paletteTriggerRef.current?.contains(target)
      ) {
        return;
      }
      closePalette();
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handleOutsidePointer);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handleOutsidePointer);
    };
  }, [closePalette, paletteOpen]);

  // Redraw immediately when tool/colour/size/undo/clear changes (even while camera is off).
  useEffect(() => {
    renderOverlayFrame();
  }, [
    activeTool,
    brushSize,
    canUndo,
    eraserSize,
    inkColor,
    renderOverlayFrame,
    strokeCount,
    strokeSmoothing,
  ]);

  // Keep canvas sized cleanly and redraw existing strokes when container resizes.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => {
      renderOverlayFrame();
    });
    observer.observe(stage);
    return () => {
      observer.disconnect();
    };
  }, [renderOverlayFrame]);

  const getPointerStagePoint = (
    event: React.PointerEvent<HTMLDivElement>,
  ): { normPoint: Point2D; stageWidth: number; stageHeight: number; localX: number; localY: number } | null => {
    const stage = stageRef.current;
    if (!stage) {
      return null;
    }
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const localX = Math.min(rect.width, Math.max(0, event.clientX - rect.left));
    const localY = Math.min(rect.height, Math.max(0, event.clientY - rect.top));
    return {
      normPoint: { x: localX / rect.width, y: localY / rect.height },
      stageWidth: rect.width,
      stageHeight: rect.height,
      localX,
      localY,
    };
  };

  const getCurrentStyle = () => ({
    tool: activeToolRef.current,
    color: inkColorRef.current,
    brushSize: brushSizeRef.current,
    eraserSize: eraserSizeRef.current,
  });

  const handleStagePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button, select, input')) {
      return;
    }
    const pt = getPointerStagePoint(event);
    if (!pt) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerCursorRef.current = { x: pt.localX, y: pt.localY };
    strokeRecorderRef.current.beginPointer(
      pt.normPoint,
      pt.stageWidth,
      pt.stageHeight,
      performance.now(),
      getCurrentStyle(),
    );
    syncStrokeUi();
    renderOverlayFrame();
  };

  const handleStagePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const pt = getPointerStagePoint(event);
    if (!pt) {
      return;
    }
    pointerCursorRef.current = { x: pt.localX, y: pt.localY };
    strokeRecorderRef.current.movePointer(
      pt.normPoint,
      pt.stageWidth,
      pt.stageHeight,
      performance.now(),
      getCurrentStyle(),
    );
    syncStrokeUi();
    renderOverlayFrame();
  };

  const handleStagePointerEnd = () => {
    strokeRecorderRef.current.endPointer();
    syncStrokeUi();
    renderOverlayFrame();
  };

  const handleStagePointerLeave = () => {
    pointerCursorRef.current = null;
    strokeRecorderRef.current.endPointer();
    syncStrokeUi();
    renderOverlayFrame();
  };

  const handleDeviceChange = (newId: string) => {
    setSelectedDeviceId(newId);
    if (cameraStatus === 'active') {
      void startSession(newId);
    }
  };

  const isActive = cameraStatus === 'active';
  const isBusyStarting = cameraStatus === 'requesting' || trackingStatus === 'loading_model';
  const hasCameraError = cameraError !== null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="primary">Phase 3 · Active</Badge>
            {isActive ? (
              <StatusIndicator status="online" label="Camera active · Local only" />
            ) : (
              <StatusIndicator status="pending" label="Camera off" />
            )}
          </div>
          <h1 className="font-serif text-3xl font-normal tracking-[-0.02em] text-ink sm:text-4xl">
            AirWrite Studio
          </h1>
          <p className="max-w-xl text-sm text-muted-text">
            Real-time MediaPipe hand tracking and smoothed virtual cursor. Vector drawing arrives in Phase 4.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isActive ? (
            <Button
              variant="primary"
              size="md"
              onClick={() => void startSession()}
              isLoading={isBusyStarting}
              leadingIcon={<Camera className="size-4" aria-hidden="true" />}
              className="rounded-full px-5"
            >
              {hasCameraError ? 'Retry Camera' : 'Enable Camera'}
            </Button>
          ) : (
            <Button
              variant="danger"
              size="md"
              onClick={stopSession}
              leadingIcon={<CameraOff className="size-4" aria-hidden="true" />}
              className="rounded-full px-5"
            >
              Stop Camera
            </Button>
          )}
        </div>
      </section>

      {/* Camera error state */}
      {cameraError && (
        <ErrorState
          title={cameraError.title}
          message={`${cameraError.message} ${cameraError.recovery}`}
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => void startSession()}
              leadingIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
            >
              Retry
            </Button>
          }
        />
      )}

      {/* Model / tracking error state */}
      {trackingError && (
        <ErrorState
          title="Hand-tracking initialization failed"
          message={trackingError}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void startSession()}
              leadingIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
            >
              Retry tracking
            </Button>
          }
        />
      )}

      {/* Main camera preview stage & overlay */}
      <section className="overflow-hidden rounded-2xl border border-border-strong bg-surface shadow-elevated">
        {/* Stage chrome bar */}
        <div className="aw-chrome-highlight flex flex-wrap items-center justify-between gap-3 border-b border-chrome-border bg-chrome px-4 py-2.5 text-stage-fg">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className={cn(
                'size-2 rounded-full',
                isActive && diagnostics.handCount > 0
                  ? 'bg-highlight'
                  : isActive
                    ? 'bg-secondary aw-breath'
                    : 'bg-stage-muted/45',
              )}
            />
            <span className="font-mono text-[11px] tracking-wide">
              {trackingStatus === 'loading_model'
                ? trackingMessage || 'Loading model...'
                : trackingStatus === 'paused'
                  ? 'Paused (tab hidden)'
                  : isActive
                    ? diagnostics.handCount > 0
                      ? `${diagnostics.handedness} hand · ${String(Math.round(diagnostics.confidence * 100))}% · ${formatGestureState(diagnostics.gestureState)}`
                      : 'Show one hand to the camera'
                    : 'Preview idle'}
            </span>
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px] text-stage-muted">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-wider',
                touchlessMode === 'OPEN_PALM_ERASING'
                  ? 'border-error/60 bg-error/20 text-stage-fg'
                  : touchlessMode === 'TWO_FINGER_GESTURE' ||
                      touchlessMode === 'PALETTE_OPEN' ||
                      touchlessMode === 'PINCH_SELECTING_COLOUR' ||
                      (hoveredSwatchHex !== null && touchlessMode !== 'PINCH_DRAWING')
                    ? 'border-highlight/70 bg-highlight/20 text-highlight'
                    : touchlessMode === 'PINCH_DRAWING'
                      ? 'border-highlight/60 bg-primary/40 text-stage-fg'
                      : 'border-secondary/30 bg-chrome/60 text-stage-muted',
              )}
            >
              {formatTouchlessMode(
                touchlessMode,
                hoveredSwatchHex !== null,
                activeTool === 'eraser',
              )}
            </span>
            {isActive && (
              <>
                <span>{diagnostics.fps.toFixed(0)} FPS</span>
                <span>{diagnostics.inferenceMs.toFixed(1)} ms</span>
                <span>{diagnostics.delegate ?? '—'}</span>
              </>
            )}
            <span className="inline-flex items-center gap-1 text-highlight">
              <Lock className="size-3" aria-hidden="true" />
              <span>Local</span>
            </span>
          </div>
        </div>

        {/* Video + synchronized landmark overlay canvas */}
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerEnd}
          onPointerCancel={handleStagePointerEnd}
          onPointerLeave={handleStagePointerLeave}
          className={cn(
            'drafting-grid-dark relative aspect-[4/3] w-full overflow-hidden bg-primary-deep touch-none select-none sm:aspect-[16/9]',
            activeTool === 'eraser' ? 'cursor-none' : 'cursor-crosshair',
          )}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            aria-label="Live webcam preview for local hand tracking"
            className={cn(
              'h-full w-full object-cover transition-opacity duration-200',
              mirror && '-scale-x-100',
              isActive ? 'opacity-100' : 'opacity-0',
            )}
          />

          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          />

          {/* Honest empty / permission prompt overlay when camera is off */}
          {!isActive && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center text-stage-fg">
              <span className="inline-flex size-14 items-center justify-center rounded-full border border-secondary/35 bg-chrome/60 text-highlight">
                <Hand className="size-6" aria-hidden="true" />
              </span>
              <div className="max-w-md space-y-1.5">
                <h2 className="font-serif text-2xl font-normal text-stage-fg">
                  {cameraStatus === 'requesting'
                    ? 'Waiting for camera permission'
                    : 'Enable your camera to start tracking'}
                </h2>
                <p className="text-xs leading-relaxed text-stage-muted">
                  Webcam frames never leave this browser. MediaPipe WASM and the hand-landmark model
                  load locally from this site only after you click Enable Camera. You can also test
                  pen, colours, and eraser with your mouse.
                </p>
              </div>
              {cameraStatus !== 'requesting' && (
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => void startSession()}
                  leadingIcon={<Camera className="size-4" aria-hidden="true" />}
                  className="pointer-events-auto rounded-full border-highlight bg-highlight px-6 text-on-highlight hover:bg-highlight/90"
                >
                  {hasCameraError ? 'Retry Camera' : 'Enable Camera'}
                </Button>
              )}
            </div>
          )}

          {/* Floating on-demand colour palette (click icon, two-finger gesture, Escape/outside closes) */}
          {paletteOpen && (
            <div
              ref={palettePanelRef}
              role="dialog"
              aria-label="Floating colour palette"
              className="aw-enter absolute top-4 left-1/2 z-20 w-[min(calc(100%-24px),436px)] -translate-x-1/2 rounded-2xl border border-border-strong bg-surface/95 p-4 text-ink shadow-elevated backdrop-blur-sm"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <p className="font-serif text-base font-normal text-ink">Ink colour</p>
                  <p className="font-mono text-[10px] text-muted-text">
                    Point to highlight · hold pinch 0.6s (or click) to select
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close colour palette"
                  onClick={closePalette}
                  className="inline-flex h-7 items-center gap-1 rounded-full border border-border-strong bg-canvas px-2.5 text-[11px] font-medium text-ink transition-colors hover:bg-sage-tint cursor-pointer"
                >
                  <X className="size-3.5" aria-hidden="true" />
                  <span>Close</span>
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {INK_COLOR_PRESETS.map((swatch) => {
                  const isSelected = inkColor.toLowerCase() === swatch.hex.toLowerCase();
                  const isHovered = hoveredSwatchHex?.toLowerCase() === swatch.hex.toLowerCase();
                  const ringOffset =
                    SWATCH_RING_CIRCUMFERENCE * (1 - (isHovered ? dwellProgress : 0));
                  const isLight =
                    swatch.hex.toUpperCase() === '#F5F5F0' ||
                    swatch.hex.toUpperCase() === '#D4A92A';

                  return (
                    <button
                      key={swatch.hex}
                      ref={(el) => {
                        if (el) {
                          stageSwatchRefs.current.set(swatch.hex, el);
                        } else {
                          stageSwatchRefs.current.delete(swatch.hex);
                        }
                      }}
                      type="button"
                      title={`${swatch.label} (${swatch.hex})`}
                      aria-label={`Palette colour ${swatch.label}`}
                      aria-pressed={isSelected}
                      onClick={() => {
                        selectInkColor(swatch.hex, swatch.label, true);
                      }}
                      className="group relative flex flex-col items-center gap-1 cursor-pointer"
                    >
                      <span className="relative inline-flex size-11 items-center justify-center">
                        <svg
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 size-11 -rotate-90"
                          viewBox="0 0 44 44"
                        >
                          <circle
                            cx="22"
                            cy="22"
                            r={SWATCH_RING_RADIUS}
                            fill="none"
                            stroke={isHovered ? 'var(--aw-border-strong)' : 'transparent'}
                            strokeWidth="2.5"
                          />
                          {isHovered && dwellProgress > 0 && (
                            <circle
                              cx="22"
                              cy="22"
                              r={SWATCH_RING_RADIUS}
                              fill="none"
                              stroke="var(--aw-primary)"
                              strokeWidth="3.2"
                              strokeLinecap="round"
                              strokeDasharray={SWATCH_RING_CIRCUMFERENCE}
                              strokeDashoffset={ringOffset}
                            />
                          )}
                        </svg>
                        <span
                          className={cn(
                            'inline-flex size-8 items-center justify-center rounded-full border transition-transform',
                            isHovered
                              ? 'scale-110 border-primary'
                              : isSelected
                                ? 'border-primary ring-2 ring-primary/40 ring-offset-1 ring-offset-surface'
                                : 'border-border-strong group-hover:scale-105',
                          )}
                          style={{ backgroundColor: swatch.hex }}
                        >
                          {isSelected && (
                            <Check
                              className={cn('size-4', isLight ? 'text-[#1C1F1D]' : 'text-[#F5F5F0]')}
                              aria-hidden="true"
                            />
                          )}
                        </span>
                      </span>
                      <span className="text-[10px] text-muted-text">{swatch.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Symmetrical custom colour picker row */}
              <div className="mt-3 border-t border-border pt-3">
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border-strong bg-canvas px-3 py-2 transition-colors hover:bg-sage-tint">
                  <span className="text-xs font-medium text-ink">Custom colour</span>
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-muted-text">
                      {inkColor.toUpperCase()}
                    </span>
                    <input
                      type="color"
                      aria-label="Palette custom colour"
                      value={inkColor}
                      onChange={(event) => {
                        selectInkColor(event.target.value, undefined, false);
                      }}
                      className="size-6 cursor-pointer rounded border border-border-strong bg-transparent p-0"
                    />
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* 4-corner edge calibration prompt overlay */}
          {calibrationStepIdx !== null && (
            <div
              role="dialog"
              aria-label="Edge calibration"
              className="aw-enter absolute bottom-14 left-1/2 z-20 flex w-[min(calc(100%-24px),420px)] -translate-x-1/2 flex-col items-center gap-2.5 rounded-2xl border border-border-strong bg-surface/95 px-4 py-3 text-center text-ink shadow-elevated backdrop-blur-sm"
            >
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-text">
                Step {calibrationStepIdx + 1} of 4 · Edge calibration
              </p>
              <p className="text-xs text-ink">
                Point your index finger at the highlighted{' '}
                <strong className="font-semibold">
                  {CALIBRATION_STEPS[calibrationStepIdx]?.label ?? 'corner'}
                </strong>{' '}
                target, then capture.
              </p>
              {calibrationMessage && (
                <p className="text-[11px] text-error">{calibrationMessage}</p>
              )}
              <div className="flex items-center gap-2">
                <Button variant="primary" size="sm" onClick={captureCalibrationCorner}>
                  Capture corner (Space)
                </Button>
                <Button variant="secondary" size="sm" onClick={cancelEdgeCalibration}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {/* Brief colour-selected confirmation toast */}
          {(colorFlashLabel ?? (calibrationStepIdx === null ? calibrationMessage : null)) && !paletteOpen && (
            <div className="pointer-events-none absolute top-3 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-highlight/60 bg-chrome/90 px-3 py-1 font-mono text-[11px] text-highlight backdrop-blur-xs">
              {colorFlashLabel && (
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full border border-stage-fg/50"
                  style={{ backgroundColor: inkColor }}
                />
              )}
              <span>{colorFlashLabel ?? calibrationMessage}</span>
            </div>
          )}

          {/* Live fingertip readout pill in corner when tracking */}
          {isActive && diagnostics.cursor && (
            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2 rounded-full border border-secondary/30 bg-chrome/85 px-3 py-1 font-mono text-[11px] text-stage-fg backdrop-blur-xs">
              <span
                aria-hidden="true"
                className={cn(
                  'size-1.5 rounded-full',
                  touchlessMode === 'OPEN_PALM_ERASING' ||
                  (diagnostics.pinchActive && activeTool === 'eraser')
                    ? 'bg-error'
                    : touchlessMode === 'TWO_FINGER_GESTURE' ||
                        touchlessMode === 'PALETTE_OPEN' ||
                        touchlessMode === 'PINCH_SELECTING_COLOUR' ||
                        hoveredSwatchHex !== null
                      ? 'bg-highlight'
                      : diagnostics.drawingActive
                        ? 'bg-highlight'
                        : diagnostics.dataFresh
                          ? 'bg-secondary'
                          : 'bg-stage-muted/60',
                )}
              />
              <span>
                {formatTouchlessMode(
                  touchlessMode,
                  hoveredSwatchHex !== null,
                  activeTool === 'eraser',
                )}
              </span>
              <span>
                x: {Math.round(diagnostics.cursor.x)} · y: {Math.round(diagnostics.cursor.y)}
              </span>
              {!diagnostics.filterEnabled && (
                <span className="text-highlight">RAW</span>
              )}
              {diagnostics.pinchRatio !== null && (
                <span className="text-highlight">
                  ratio: {diagnostics.pinchRatio.toFixed(2)} / &lt;{pinchOnThreshold.toFixed(2)}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Compact drawing toolbar */}
        <div
          role="toolbar"
          aria-label="Drawing tools"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface px-4 py-2.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            {/* Pen / Eraser toggle */}
            <div
              role="group"
              aria-label="Active tool"
              className="inline-flex items-center rounded-full border border-border bg-canvas p-0.5"
            >
              <button
                type="button"
                onClick={() => {
                  setActiveTool('pen');
                }}
                aria-pressed={activeTool === 'pen'}
                className={cn(
                  'inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors cursor-pointer',
                  activeTool === 'pen'
                    ? 'bg-primary text-on-primary'
                    : 'text-muted-text hover:text-ink',
                )}
              >
                <PenLine className="size-3.5" aria-hidden="true" />
                <span>Pen</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTool('eraser');
                }}
                aria-pressed={activeTool === 'eraser'}
                className={cn(
                  'inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors cursor-pointer',
                  activeTool === 'eraser'
                    ? 'bg-primary text-on-primary'
                    : 'text-muted-text hover:text-ink',
                )}
              >
                <Eraser className="size-3.5" aria-hidden="true" />
                <span>Eraser</span>
              </button>
            </div>

            {/* Dedicated always-visible Colour button (opens floating 12-colour palette + custom picker) */}
            <button
              ref={paletteTriggerRef}
              type="button"
              aria-label={`Colour (${inkColor.toUpperCase()})`}
              aria-expanded={paletteOpen}
              aria-haspopup="dialog"
              onClick={() => {
                if (paletteOpen) {
                  closePalette();
                } else {
                  touchlessRef.current.setPaletteOpen(true);
                  paletteOpenRef.current = true;
                  hoveredSwatchRef.current = null;
                  dwellProgressRef.current = 0;
                  setPaletteOpen(true);
                  setHoveredSwatchHex(null);
                  setDwellProgress(0);
                }
              }}
              className={cn(
                'inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.98]',
                paletteOpen
                  ? 'border-primary bg-sage-tint text-primary ring-2 ring-primary/20'
                  : 'border-border-strong bg-canvas text-ink hover:border-primary/60 hover:bg-sage-tint',
              )}
            >
              <Palette className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Colour</span>
              <span
                aria-hidden="true"
                className="size-3.5 shrink-0 rounded-full border border-border-strong"
                style={{ backgroundColor: inkColor }}
              />
            </button>
          </div>

          {/* Brush / Eraser size + Undo + Redo + Clear */}
          <div className="flex flex-wrap items-center gap-3">
            {activeTool === 'eraser' || touchlessMode === 'OPEN_PALM_ERASING' ? (
              <label className="flex items-center gap-2 text-xs text-muted-text">
                <span>Eraser</span>
                <input
                  type="range"
                  aria-label="Eraser size"
                  min="10"
                  max="60"
                  step="2"
                  value={eraserSize}
                  onChange={(event) => {
                    setEraserSize(Number(event.target.value));
                  }}
                  className="h-1.5 w-20 cursor-pointer accent-primary"
                />
                <span className="w-8 font-mono text-[11px] text-ink">{eraserSize}px</span>
              </label>
            ) : (
              <label className="flex items-center gap-2 text-xs text-muted-text">
                <span>Brush</span>
                <input
                  type="range"
                  aria-label="Brush size"
                  min="2"
                  max="18"
                  step="1"
                  value={brushSize}
                  onChange={(event) => {
                    setBrushSize(Number(event.target.value));
                  }}
                  className="h-1.5 w-20 cursor-pointer accent-primary"
                />
                <span className="w-8 font-mono text-[11px] text-ink">{brushSize}px</span>
              </label>
            )}

            {canUndo && (
              <button
                type="button"
                onClick={undoLastStroke}
                aria-label="Undo last stroke"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border-strong bg-canvas px-3 text-xs font-medium text-ink transition-colors hover:bg-sage-tint cursor-pointer"
              >
                <Undo2 className="size-3.5" aria-hidden="true" />
                <span>Undo</span>
              </button>
            )}

            {canRedo && (
              <button
                type="button"
                onClick={redoLastStroke}
                aria-label="Redo last stroke"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border-strong bg-canvas px-3 text-xs font-medium text-ink transition-colors hover:bg-sage-tint cursor-pointer"
              >
                <Redo2 className="size-3.5" aria-hidden="true" />
                <span>Redo</span>
              </button>
            )}

            {strokeCount > 0 && (
              <button
                type="button"
                onClick={clearStrokes}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border-strong bg-canvas px-3 text-xs font-medium text-ink transition-colors hover:bg-sage-tint cursor-pointer"
              >
                <Trash2 className="size-3.5 text-error" aria-hidden="true" />
                <span>Clear ({strokeCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Compact control bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-canvas px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {devices.length > 1 && (
              <label className="inline-flex items-center gap-2 text-xs text-muted-text">
                <span className="sr-only">Select camera</span>
                <select
                  value={selectedDeviceId}
                  onChange={(event) => {
                    handleDeviceChange(event.target.value);
                  }}
                  aria-label="Select camera device"
                  className="h-8 rounded-md border border-border-strong bg-surface px-2.5 text-xs text-ink"
                >
                  <option value="">Default camera</option>
                  {devices.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={() => {
                setMirror((prev) => !prev);
              }}
              aria-pressed={mirror}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer',
                mirror
                  ? 'border-primary bg-sage-tint text-primary'
                  : 'border-border bg-surface text-muted-text hover:text-ink',
              )}
            >
              <FlipHorizontal2 className="size-3.5" aria-hidden="true" />
              <span>Mirror</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowLandmarks((prev) => !prev);
              }}
              aria-pressed={showLandmarks}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer',
                showLandmarks
                  ? 'border-primary bg-sage-tint text-primary'
                  : 'border-border bg-surface text-muted-text hover:text-ink',
              )}
            >
              <span>Landmarks</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowActiveRegion((prev) => !prev);
              }}
              aria-pressed={showActiveRegion}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer',
                showActiveRegion
                  ? 'border-primary bg-sage-tint text-primary'
                  : 'border-border bg-surface text-muted-text hover:text-ink',
              )}
            >
              <span>Active zone</span>
            </button>

            <button
              type="button"
              onClick={startEdgeCalibration}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer',
                calibratedRegion
                  ? 'border-primary bg-sage-tint text-primary'
                  : 'border-border bg-surface text-ink hover:bg-sage-tint',
              )}
            >
              <span>{calibratedRegion ? 'Recalibrate' : 'Calibrate edges'}</span>
            </button>

            {calibratedRegion && (
              <button
                type="button"
                onClick={resetEdgeCalibration}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-medium text-muted-text transition-colors hover:bg-sage-tint hover:text-ink cursor-pointer"
              >
                <span>Reset edges</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setDiagnosticsOpen((prev) => !prev);
            }}
            aria-expanded={diagnosticsOpen}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-sage-tint cursor-pointer"
          >
            <Activity className="size-3.5 text-primary" aria-hidden="true" />
            <span>Diagnostics</span>
            {diagnosticsOpen ? (
              <ChevronUp className="size-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="size-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </section>

      {/* Filtering & Pinch calibration strip */}
      <section
        aria-label="Tracking sensitivity controls"
        className="grid grid-cols-1 gap-4 rounded-2xl border border-border bg-surface p-5 md:grid-cols-2"
      >
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-medium text-ink">
              <SlidersHorizontal className="size-3.5 text-primary" aria-hidden="true" />
              <span>One Euro smoothing</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setFilterEnabled((prev) => !prev);
              }}
              aria-pressed={!filterEnabled}
              className={cn(
                'inline-flex h-6 items-center rounded-full border px-2.5 font-mono text-[11px] transition-colors cursor-pointer',
                !filterEnabled
                  ? 'border-primary bg-sage-tint text-primary'
                  : 'border-border bg-canvas text-muted-text hover:text-ink',
              )}
            >
              {filterEnabled ? 'Filter: On' : 'Filter: Raw'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Smoothing preset">
            {(['responsive', 'balanced', 'stable'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setSmoothingPreset(preset);
                  if (!filterEnabled) {
                    setFilterEnabled(true);
                  }
                }}
                aria-pressed={filterEnabled && smoothingPreset === preset}
                className={cn(
                  'h-8 rounded-full border px-3.5 text-xs font-medium capitalize transition-colors cursor-pointer',
                  filterEnabled && smoothingPreset === preset
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-border bg-canvas text-ink hover:bg-sage-tint',
                  !filterEnabled && 'opacity-70',
                )}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="pinch-threshold-slider" className="font-medium text-ink">
              Pinch threshold
            </label>
            <span className="font-mono text-muted-text">
              ON &lt; {pinchOnThreshold.toFixed(2)} · OFF &gt;{' '}
              {Math.min(0.85, pinchOnThreshold + 0.2).toFixed(2)}
            </span>
          </div>
          <input
            id="pinch-threshold-slider"
            type="range"
            min="0.18"
            max="0.6"
            step="0.01"
            value={pinchOnThreshold}
            onChange={(event) => {
              setPinchOnThreshold(Number(event.target.value));
            }}
            className="h-2 w-full cursor-pointer accent-primary"
          />
        </div>

        <div className="md:col-span-2 border-t border-border pt-3">
          <button
            type="button"
            onClick={() => {
              setStabilityOpen((prev) => !prev);
            }}
            aria-expanded={stabilityOpen}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-text transition-colors hover:text-ink cursor-pointer"
          >
            {stabilityOpen ? (
              <ChevronUp className="size-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="size-3.5" aria-hidden="true" />
            )}
            <span>Fine-tune stability</span>
          </button>

          {stabilityOpen && (
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="dead-zone-slider" className="font-medium text-ink">
                    Movement dead zone
                  </label>
                  <span className="font-mono text-muted-text">
                    {deadZonePx}px (lock {Math.round(Math.max(10, deadZonePx * 2.2))}px)
                  </span>
                </div>
                <input
                  id="dead-zone-slider"
                  type="range"
                  min="2"
                  max="12"
                  step="1"
                  value={deadZonePx}
                  onChange={(event) => {
                    setDeadZonePx(Number(event.target.value));
                  }}
                  className="h-2 w-full cursor-pointer accent-primary"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="stroke-smoothing-slider" className="font-medium text-ink">
                    Stroke smoothing
                  </label>
                  <span className="font-mono text-muted-text">
                    {Math.round(strokeSmoothing * 100)}%
                  </span>
                </div>
                <input
                  id="stroke-smoothing-slider"
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={Math.round(strokeSmoothing * 100)}
                  onChange={(event) => {
                    setStrokeSmoothing(Number(event.target.value) / 100);
                  }}
                  className="h-2 w-full cursor-pointer accent-primary"
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Collapsible Diagnostics Panel */}
      {diagnosticsOpen && (
        <section
          aria-labelledby="diagnostics-heading"
          className="aw-enter space-y-4 rounded-2xl border border-border bg-surface p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="diagnostics-heading" className="font-serif text-2xl font-normal text-ink">
              Tracking Diagnostics
            </h2>
            <span className="font-mono text-xs text-muted-text">
              Live telemetry · self-hosted MediaPipe
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: 'Hand detected', value: diagnostics.handCount > 0 ? 'YES' : 'NO' },
              {
                label: 'Index tip (8)',
                value: diagnostics.rawTip
                  ? `${diagnostics.rawTip.x.toFixed(3)}, ${diagnostics.rawTip.y.toFixed(3)}`
                  : '—',
              },
              {
                label: 'Thumb tip (4)',
                value: diagnostics.rawThumbTip
                  ? `${diagnostics.rawThumbTip.x.toFixed(3)}, ${diagnostics.rawThumbTip.y.toFixed(3)}`
                  : '—',
              },
              {
                label: 'Pinch distance',
                value: diagnostics.pinchDistance !== null ? diagnostics.pinchDistance.toFixed(3) : '—',
              },
              {
                label: 'Pinch ratio',
                value: diagnostics.pinchRatio !== null ? diagnostics.pinchRatio.toFixed(3) : '—',
              },
              { label: 'Pinch state', value: diagnostics.pinchActive ? 'PINCHED' : 'OPEN' },
              { label: 'Drawing state', value: diagnostics.drawingActive ? 'ACTIVE' : 'INACTIVE' },
              {
                label: 'Canvas pointer',
                value: diagnostics.cursor
                  ? `${String(Math.round(diagnostics.cursor.x))}, ${String(Math.round(diagnostics.cursor.y))}`
                  : '—',
              },
              { label: 'Completed strokes', value: String(diagnostics.strokeCount) },
              { label: 'Gesture mode', value: touchlessMode },
              { label: 'Open palm', value: palmDetectedLive ? 'YES' : 'NO' },
              { label: 'V gesture', value: twoFingerDetectedLive ? 'YES' : 'NO' },
              { label: 'Camera', value: diagnostics.cameraStatus },
              { label: 'MediaPipe', value: formatMediaPipeStatus(diagnostics.trackingStatus) },
              { label: 'Inference', value: diagnostics.workerStatus },
              { label: 'Mode', value: diagnostics.executionMode ?? '—' },
              { label: 'Delegate', value: diagnostics.delegate ?? '—' },
              { label: 'FPS', value: diagnostics.fps > 0 ? diagnostics.fps.toFixed(1) : '0.0' },
              {
                label: 'Latency',
                value: diagnostics.inferenceMs > 0 ? `${diagnostics.inferenceMs.toFixed(1)} ms` : '—',
              },
              { label: 'Hands', value: String(diagnostics.handCount) },
              { label: 'Landmarks', value: String(diagnostics.landmarkCount) },
              {
                label: 'Confidence',
                value:
                  diagnostics.confidence > 0
                    ? `${String(Math.round(diagnostics.confidence * 100))}%`
                    : '—',
              },
              { label: 'Handedness', value: diagnostics.handedness },
              { label: 'Gesture', value: formatGestureState(diagnostics.gestureState) },
              {
                label: 'Mapped X / Y',
                value: diagnostics.mappedCursor
                  ? `${String(Math.round(diagnostics.mappedCursor.x))}, ${String(Math.round(diagnostics.mappedCursor.y))}`
                  : '—',
              },
              {
                label: 'Filtered X / Y',
                value: diagnostics.filteredCursor
                  ? `${String(Math.round(diagnostics.filteredCursor.x))}, ${String(Math.round(diagnostics.filteredCursor.y))}`
                  : '—',
              },
              {
                label: 'Filter',
                value: diagnostics.filterEnabled ? 'One Euro' : 'Raw (bypassed)',
              },
              {
                label: 'Data',
                value:
                  diagnostics.cameraStatus !== 'active'
                    ? '—'
                    : diagnostics.dataFresh
                      ? 'Fresh'
                      : diagnostics.handCount > 0
                        ? 'Stale'
                        : 'No hand',
              },
              { label: 'Frames', value: String(diagnostics.framesReceived) },
              { label: 'Dropped', value: String(diagnostics.droppedFrames) },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-border bg-canvas px-3 py-2"
              >
                <dt className="text-[11px] text-muted-text">{item.label}</dt>
                <dd className="mt-0.5 truncate font-mono text-xs text-ink">{item.value}</dd>
              </div>
            ))}
          </dl>

          <div className="space-y-2 border-t border-border pt-3">
            <h3 className="text-xs font-medium text-ink">Recent gesture events</h3>
            {recentEvents.length === 0 ? (
              <p className="text-xs text-muted-text">No events emitted yet.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {recentEvents.map((event, idx) => (
                  <li key={`${event.type}-${String(event.timestampMs)}-${String(idx)}`}>
                    <Badge tone={event.type === 'pinch_started' ? 'highlight' : 'neutral'}>
                      <span className="font-mono">{event.type}</span>
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* Privacy & Phase boundary note */}
      <InlineAlert tone="info" title="Privacy boundary">
        All landmark inference runs locally inside your browser using self-hosted MediaPipe WASM and
        model files. Camera frames are never uploaded, recorded, or stored.
      </InlineAlert>
    </div>
  );
}
