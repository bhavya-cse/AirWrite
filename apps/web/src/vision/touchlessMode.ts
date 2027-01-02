import type { GestureEvent, GestureState, NormalizedLandmark } from './types';

export type TouchlessMode =
  | 'NO_HAND'
  | 'INDEX_POINTING'
  | 'READY_TO_DRAW'
  | 'OPEN_PALM_ERASING'
  | 'TWO_FINGER_GESTURE'
  | 'PALETTE_OPEN'
  | 'PINCH_DRAWING'
  | 'PINCH_SELECTING_COLOUR';

export interface TouchlessConfig {
  /** Consecutive open-palm frames required before entering OPEN_PALM_ERASING (prevents flicker). */
  readonly openPalmConfirmFrames: number;
  /** Consecutive non-open frames required before exiting OPEN_PALM_ERASING. */
  readonly openPalmReleaseFrames: number;
  /** Consecutive V-gesture frames required before opening the floating colour palette. */
  readonly twoFingerConfirmFrames: number;
  /** Continuous pinch-hold duration (ms) over a swatch required to confirm colour selection. */
  readonly palettePinchHoldMs: number;
}

export const DEFAULT_TOUCHLESS_CONFIG: TouchlessConfig = {
  openPalmConfirmFrames: 4,
  openPalmReleaseFrames: 4,
  twoFingerConfirmFrames: 4,
  palettePinchHoldMs: 600,
};

/**
 * Shared single source of truth for the palm-center eraser diameter so the
 * rendered ring and StrokeRecorder collision circle always match pixel-for-pixel.
 */
export function getPalmEraserDiameter(eraserSize: number): number {
  return Math.max(44, eraserSize * 1.6);
}

function dist2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function angle2DDeg(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  c: NormalizedLandmark,
): number {
  const bax = a.x - b.x;
  const bay = a.y - b.y;
  const bcx = c.x - b.x;
  const bcy = c.y - b.y;

  const dot = bax * bcx + bay * bcy;
  const magA = Math.hypot(bax, bay);
  const magC = Math.hypot(bcx, bcy);
  if (magA < 1e-6 || magC < 1e-6) {
    return 0;
  }
  const cos = Math.min(1, Math.max(-1, dot / (magA * magC)));
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * Determines whether a non-thumb finger is extended using 2D wrist-distance ratios
 * (immune to MediaPipe's noisy monocular z-depth estimate and works for rotated hands).
 */
export function isFingerExtended(
  landmarks: readonly NormalizedLandmark[],
  mcpIdx: number,
  pipIdx: number,
  _dipIdx: number,
  tipIdx: number,
): boolean {
  const wrist = landmarks[0];
  const mcp = landmarks[mcpIdx];
  const pip = landmarks[pipIdx];
  const tip = landmarks[tipIdx];
  if (!wrist || !mcp || !pip || !tip) {
    return false;
  }
  const tipToWrist = dist2D(tip, wrist);
  const pipToWrist = dist2D(pip, wrist);
  const mcpToWrist = dist2D(mcp, wrist);
  return tipToWrist > pipToWrist * 1.06 && tipToWrist > mcpToWrist * 1.22;
}

/**
 * Determines whether a non-thumb finger is folded/curled using 2D wrist distance
 * and 2D PIP joint angle (reliable across hand rotations and monocular z-noise).
 */
export function isFingerFolded(
  landmarks: readonly NormalizedLandmark[],
  wristIdx: number,
  mcpIdx: number,
  pipIdx: number,
  dipIdx: number,
  tipIdx: number,
): boolean {
  const wrist = landmarks[wristIdx];
  const mcp = landmarks[mcpIdx];
  const pip = landmarks[pipIdx];
  const dip = landmarks[dipIdx];
  const tip = landmarks[tipIdx];
  if (!wrist || !mcp || !pip || !dip || !tip) {
    return false;
  }
  const tipToWrist = dist2D(tip, wrist);
  const pipToWrist = dist2D(pip, wrist);
  const pipAngle2D = angle2DDeg(mcp, pip, dip);
  return tipToWrist < pipToWrist * 1.06 || pipAngle2D < 125;
}

/**
 * Determines whether the thumb is extended or relaxed away from the palm using 2D ratios.
 */
export function isThumbExtended(landmarks: readonly NormalizedLandmark[]): boolean {
  const wrist = landmarks[0];
  const ip = landmarks[3];
  const tip = landmarks[4];
  const indexMcp = landmarks[5];
  const middleMcp = landmarks[9];
  const pinkyMcp = landmarks[17];
  if (!wrist || !ip || !tip || !indexMcp || !middleMcp || !pinkyMcp) {
    return false;
  }

  const palmSize = dist2D(wrist, middleMcp);
  if (palmSize < 1e-4) {
    return false;
  }

  const awayFromPalm = dist2D(tip, pinkyMcp) > dist2D(ip, pinkyMcp) * 1.02;
  const separatedFromIndex = dist2D(tip, indexMcp) > palmSize * 0.35;
  return awayFromPalm || separatedFromIndex;
}

/**
 * Detects a clear open palm (all four fingers extended + thumb not pinched).
 * Uses 2D ratios so tilted real-world webcams with noisy z-depth detect it reliably.
 */
export function isOpenPalm(
  landmarks: readonly NormalizedLandmark[],
  pinchRatio: number | null,
): boolean {
  if (landmarks.length < 21) {
    return false;
  }
  if (pinchRatio !== null && pinchRatio < 0.48) {
    return false;
  }
  return (
    isThumbExtended(landmarks) &&
    isFingerExtended(landmarks, 5, 6, 7, 8) &&
    isFingerExtended(landmarks, 9, 10, 11, 12) &&
    isFingerExtended(landmarks, 13, 14, 15, 16) &&
    isFingerExtended(landmarks, 17, 18, 19, 20)
  );
}

/**
 * Detects an intentional V / two-finger gesture:
 * index + middle fingers extended and separated, ring + pinky folded, not pinching.
 */
export function isTwoFingerGesture(
  landmarks: readonly NormalizedLandmark[],
  pinchRatio: number | null,
): boolean {
  if (landmarks.length < 21) {
    return false;
  }
  if (pinchRatio !== null && pinchRatio < 0.42) {
    return false;
  }
  const wrist = landmarks[0];
  const indexTip = landmarks[8];
  const middleMcp = landmarks[9];
  const middleTip = landmarks[12];
  if (!wrist || !indexTip || !middleMcp || !middleTip) {
    return false;
  }
  const palmSize = dist2D(wrist, middleMcp);
  if (palmSize < 1e-4) {
    return false;
  }
  const spreadRatio = dist2D(indexTip, middleTip) / palmSize;
  return (
    spreadRatio > 0.14 &&
    isFingerExtended(landmarks, 5, 6, 7, 8) &&
    isFingerExtended(landmarks, 9, 10, 11, 12) &&
    isFingerFolded(landmarks, 0, 13, 14, 15, 16) &&
    isFingerFolded(landmarks, 0, 17, 18, 19, 20)
  );
}

/**
 * Computes the steady palm center in normalized landmark space (wrist + 4 MCP joints).
 */
export function computePalmCenter(
  landmarks: readonly NormalizedLandmark[],
): { readonly x: number; readonly y: number } | null {
  const indices = [0, 5, 9, 13, 17] as const;
  let sumX = 0;
  let sumY = 0;
  let count = 0;

  for (const idx of indices) {
    const lm = landmarks[idx];
    if (lm) {
      sumX += lm.x;
      sumY += lm.y;
      count += 1;
    }
  }
  if (count === 0) {
    return null;
  }
  return { x: sumX / count, y: sumY / count };
}

export interface TouchlessUpdateInput {
  readonly detected: boolean;
  readonly landmarks: readonly NormalizedLandmark[];
  readonly pinchRatio: number | null;
  readonly gestureState: GestureState;
  readonly gestureEvents: readonly GestureEvent[];
  /** Hex colour of the swatch currently under the index fingertip cursor, or null. */
  readonly hoveredSwatchHex: string | null;
  /** Per-frame cursor speed in stage pixels (used to pause dwell while sweeping fast). */
  readonly cursorSpeedPx: number;
  /** Monotonic timestamp in ms for accurate hover dwell duration. */
  readonly timestampMs: number;
}

export interface TouchlessUpdateOutput {
  readonly mode: TouchlessMode;
  /** Raw current-frame detector flags for honest live diagnostics. */
  readonly palmDetected: boolean;
  readonly twoFingerDetected: boolean;
  /** Whether the floating colour palette should be rendered open. */
  readonly paletteOpen: boolean;
  /** Progress (0..1) of the hover dwell ring on the currently hovered swatch. */
  readonly dwellProgress: number;
  /** Emitted once when pinch or hover dwell selects a colour swatch. */
  readonly selectedSwatchHex: string | null;
  /** True when palm eraser is active and should erase strokes touched by the eraser cursor. */
  readonly eraseActive: boolean;
  /** True when canvas pen drawing must be blocked (open palm, palette open, colour selection, or fresh pinch needed). */
  readonly suppressCanvasDraw: boolean;
  /** True when Studio should reset GestureStateMachine hysteresis/cooldown right after releasing a colour-select pinch. */
  readonly resetGestureFsm: boolean;
}

/**
 * Strict priority state machine for touchless AirWrite Studio interaction:
 *   NO_HAND > OPEN_PALM_ERASING > PALETTE_OPEN / PINCH_SELECTING_COLOUR > PINCH_DRAWING > INDEX_POINTING
 *
 * Guarantees:
 * - V gesture (TWO_FINGER_GESTURE) opens the palette ONCE until the hand returns to neutral.
 * - V gesture never activates palm erasing.
 * - While palette is open, either pinching OR holding steady 0.5s over a swatch selects it and closes palette.
 * - Selecting a colour never draws on the canvas and requires a fresh pinch afterwards.
 * - Open palm (debounced, 2D ratio check) erases continuously at palm center and closes any open palette.
 */
export class TouchlessModeController {
  private readonly config: TouchlessConfig;
  private mode: TouchlessMode = 'NO_HAND';
  private openPalmFrames = 0;
  private nonPalmFrames = 0;
  private twoFingerFrames = 0;
  private nonTwoFingerFrames = 0;
  /** Latched once a V gesture triggers so holding it cannot re-open immediately after dismiss. */
  private twoFingerLatched = false;
  private paletteOpen = false;
  private dwellSwatchHex: string | null = null;
  private dwellStartMs: number | null = null;
  private dwellProgress = 0;
  private pinchLockedToColour = false;
  private pinchLockedToDraw = false;
  private requireFreshPinch = false;
  private waitingForPostSelectRelease = false;
  private postSelectReleaseFrames = 0;

  constructor(config: TouchlessConfig = DEFAULT_TOUCHLESS_CONFIG) {
    this.config = config;
  }

  getMode(): TouchlessMode {
    return this.mode;
  }

  isPaletteOpen(): boolean {
    return this.paletteOpen;
  }

  /** Allows mouse/touch fallback button or Escape/outside-click to toggle the floating palette. */
  setPaletteOpen(open: boolean): void {
    this.paletteOpen = open;
    this.twoFingerFrames = 0;
    this.clearDwell();
    if (open) {
      this.mode = 'PALETTE_OPEN';
      this.pinchLockedToDraw = false;
      this.pinchLockedToColour = false;
    } else if (this.mode === 'PALETTE_OPEN' || this.mode === 'PINCH_SELECTING_COLOUR') {
      this.mode = 'INDEX_POINTING';
      this.requireFreshPinch = true;
    }
  }

  private clearDwell(): void {
    this.dwellSwatchHex = null;
    this.dwellStartMs = null;
    this.dwellProgress = 0;
  }

  reset(): void {
    this.mode = 'NO_HAND';
    this.openPalmFrames = 0;
    this.nonPalmFrames = 0;
    this.twoFingerFrames = 0;
    this.nonTwoFingerFrames = 0;
    this.twoFingerLatched = false;
    this.paletteOpen = false;
    this.clearDwell();
    this.pinchLockedToColour = false;
    this.pinchLockedToDraw = false;
    this.requireFreshPinch = false;
    this.waitingForPostSelectRelease = false;
    this.postSelectReleaseFrames = 0;
  }

  update(input: TouchlessUpdateInput): TouchlessUpdateOutput {
    if (!input.detected) {
      this.reset();
      return {
        mode: 'NO_HAND',
        palmDetected: false,
        twoFingerDetected: false,
        paletteOpen: false,
        dwellProgress: 0,
        selectedSwatchHex: null,
        eraseActive: false,
        suppressCanvasDraw: true,
        resetGestureFsm: false,
      };
    }

    let resetGestureFsm = false;
    const isPinching = input.gestureState === 'PINCHING';
    const pinchStarted = input.gestureEvents.some((e) => e.type === 'pinch_started');
    const pinchEnded = input.gestureEvents.some(
      (e) => e.type === 'pinch_ended' || e.type === 'hand_lost' || e.type === 'tracking_reset',
    );

    // After colour selection, accept even a small natural thumb-index separation (> 0.38)
    // as releasing the selection pinch — no wide hand expansion required!
    if (this.waitingForPostSelectRelease) {
      const slightRelease =
        pinchEnded || !isPinching || (input.pinchRatio !== null && input.pinchRatio > 0.38);
      if (slightRelease) {
        this.postSelectReleaseFrames += 1;
      } else {
        this.postSelectReleaseFrames = 0;
      }
      if (pinchEnded || !isPinching || this.postSelectReleaseFrames >= 2) {
        this.waitingForPostSelectRelease = false;
        this.postSelectReleaseFrames = 0;
        this.pinchLockedToColour = false;
        this.pinchLockedToDraw = false;
        this.requireFreshPinch = false;
        this.mode = 'READY_TO_DRAW';
        resetGestureFsm = true;
        return {
          mode: 'READY_TO_DRAW',
          palmDetected: false,
          twoFingerDetected: false,
          paletteOpen: false,
          dwellProgress: 0,
          selectedSwatchHex: null,
          eraseActive: false,
          suppressCanvasDraw: true,
          resetGestureFsm,
        };
      }
    }

    if (pinchEnded || !isPinching) {
      this.pinchLockedToColour = false;
      this.pinchLockedToDraw = false;
      this.requireFreshPinch = false;
    }

    const twoFingerDetected = isTwoFingerGesture(input.landmarks, input.pinchRatio);
    // Mutual exclusion: a V gesture must never activate palm erasing.
    const palmDetected = !twoFingerDetected && isOpenPalm(input.landmarks, input.pinchRatio);

    if (palmDetected) {
      this.openPalmFrames += 1;
      this.nonPalmFrames = 0;
    } else {
      this.nonPalmFrames += 1;
      this.openPalmFrames = 0;
    }

    const wasOpenPalm = this.mode === 'OPEN_PALM_ERASING';
    const isConfirmedOpenPalm = wasOpenPalm
      ? this.nonPalmFrames < this.config.openPalmReleaseFrames
      : this.openPalmFrames >= this.config.openPalmConfirmFrames;

    // Priority 1: Confirmed OPEN_PALM_ERASING takes priority over cursor, palette, and drawing.
    if (isConfirmedOpenPalm) {
      this.mode = 'OPEN_PALM_ERASING';
      this.paletteOpen = false;
      this.twoFingerFrames = 0;
      this.clearDwell();
      this.pinchLockedToColour = false;
      this.pinchLockedToDraw = false;
      this.waitingForPostSelectRelease = false;
      this.postSelectReleaseFrames = 0;
      return {
        mode: 'OPEN_PALM_ERASING',
        palmDetected,
        twoFingerDetected,
        paletteOpen: false,
        dwellProgress: 0,
        selectedSwatchHex: null,
        eraseActive: true,
        suppressCanvasDraw: true,
        resetGestureFsm: false,
      };
    }

    // Track V-gesture one-shot latch: must return to neutral before triggering again.
    if (twoFingerDetected) {
      this.nonTwoFingerFrames = 0;
      if (!this.twoFingerLatched && !this.paletteOpen && !this.pinchLockedToDraw) {
        this.twoFingerFrames += 1;
      }
    } else {
      this.twoFingerFrames = 0;
      this.nonTwoFingerFrames += 1;
      if (this.nonTwoFingerFrames >= 2) {
        this.twoFingerLatched = false;
      }
    }

    if (this.twoFingerFrames >= this.config.twoFingerConfirmFrames) {
      this.paletteOpen = true;
      this.twoFingerLatched = true;
      this.twoFingerFrames = 0;
      this.clearDwell();
      this.pinchLockedToDraw = false;
      this.mode = 'TWO_FINGER_GESTURE';
      return {
        mode: 'TWO_FINGER_GESTURE',
        palmDetected,
        twoFingerDetected,
        paletteOpen: true,
        dwellProgress: 0,
        selectedSwatchHex: null,
        eraseActive: false,
        suppressCanvasDraw: true,
        resetGestureFsm: false,
      };
    }

    // Priority 2: Locked in PINCH_SELECTING_COLOUR until selection pinch releases (never bleeds into drawing).
    if (this.pinchLockedToColour) {
      this.mode = 'PINCH_SELECTING_COLOUR';
      return {
        mode: 'PINCH_SELECTING_COLOUR',
        palmDetected,
        twoFingerDetected,
        paletteOpen: false,
        dwellProgress: 0,
        selectedSwatchHex: null,
        eraseActive: false,
        suppressCanvasDraw: true,
        resetGestureFsm: false,
      };
    }

    // Priority 3: Floating colour palette open — hovering ONLY highlights; deliberate pinch hold confirms selection.
    if (this.paletteOpen) {
      this.mode = 'PALETTE_OPEN';
      this.pinchLockedToDraw = false;

      if (input.hoveredSwatchHex === null || !isPinching) {
        this.clearDwell();
        return {
          mode: 'PALETTE_OPEN',
          palmDetected,
          twoFingerDetected,
          paletteOpen: true,
          dwellProgress: 0,
          selectedSwatchHex: null,
          eraseActive: false,
          suppressCanvasDraw: true,
          resetGestureFsm: false,
        };
      }

      if (
        this.dwellSwatchHex !== input.hoveredSwatchHex ||
        this.dwellStartMs === null
      ) {
        this.dwellSwatchHex = input.hoveredSwatchHex;
        this.dwellStartMs = input.timestampMs;
        this.dwellProgress = 0;
        return {
          mode: 'PINCH_SELECTING_COLOUR',
          palmDetected,
          twoFingerDetected,
          paletteOpen: true,
          dwellProgress: 0,
          selectedSwatchHex: null,
          eraseActive: false,
          suppressCanvasDraw: true,
          resetGestureFsm: false,
        };
      }

      const elapsed = Math.max(0, input.timestampMs - this.dwellStartMs);
      this.dwellProgress = Math.min(1, elapsed / this.config.palettePinchHoldMs);

      if (this.dwellProgress >= 1) {
        const chosen = input.hoveredSwatchHex;
        this.paletteOpen = false;
        this.clearDwell();
        this.mode = 'PINCH_SELECTING_COLOUR';
        this.pinchLockedToColour = true;
        this.requireFreshPinch = true;
        this.waitingForPostSelectRelease = true;
        this.postSelectReleaseFrames = 0;
        return {
          mode: 'PINCH_SELECTING_COLOUR',
          palmDetected,
          twoFingerDetected,
          paletteOpen: false,
          dwellProgress: 0,
          selectedSwatchHex: chosen,
          eraseActive: false,
          suppressCanvasDraw: true,
          resetGestureFsm: false,
        };
      }

      this.mode = 'PINCH_SELECTING_COLOUR';
      return {
        mode: 'PINCH_SELECTING_COLOUR',
        palmDetected,
        twoFingerDetected,
        paletteOpen: true,
        dwellProgress: this.dwellProgress,
        selectedSwatchHex: null,
        eraseActive: false,
        suppressCanvasDraw: true,
        resetGestureFsm: false,
      };
    }

    // Priority 4: Pinch drawing on canvas (blocked while requireFreshPinch is active).
    if (!this.requireFreshPinch && (this.pinchLockedToDraw || pinchStarted)) {
      this.pinchLockedToDraw = true;
      this.mode = 'PINCH_DRAWING';
      return {
        mode: 'PINCH_DRAWING',
        palmDetected,
        twoFingerDetected,
        paletteOpen: false,
        dwellProgress: 0,
        selectedSwatchHex: null,
        eraseActive: false,
        suppressCanvasDraw: false,
        resetGestureFsm: false,
      };
    }

    // Priority 5: Normal index pointing / ready-to-draw cursor.
    this.mode = this.mode === 'READY_TO_DRAW' ? 'READY_TO_DRAW' : 'INDEX_POINTING';
    return {
      mode: this.mode,
      palmDetected,
      twoFingerDetected,
      paletteOpen: false,
      dwellProgress: 0,
      selectedSwatchHex: null,
      eraseActive: false,
      suppressCanvasDraw: this.requireFreshPinch,
      resetGestureFsm,
    };
  }
}

export function formatTouchlessMode(
  mode: TouchlessMode,
  hoveringSwatch: boolean,
  toolbarEraserActive: boolean,
): 'DRAWING' | 'ERASING' | 'COLOUR SELECTION' | 'CURSOR' | 'HAND NOT DETECTED' {
  switch (mode) {
    case 'NO_HAND':
      return 'HAND NOT DETECTED';
    case 'OPEN_PALM_ERASING':
      return 'ERASING';
    case 'TWO_FINGER_GESTURE':
    case 'PALETTE_OPEN':
    case 'PINCH_SELECTING_COLOUR':
      return 'COLOUR SELECTION';
    case 'PINCH_DRAWING':
      return toolbarEraserActive ? 'ERASING' : 'DRAWING';
    case 'INDEX_POINTING':
    case 'READY_TO_DRAW':
      if (hoveringSwatch) {
        return 'COLOUR SELECTION';
      }
      return toolbarEraserActive ? 'ERASING' : 'CURSOR';
  }
}
