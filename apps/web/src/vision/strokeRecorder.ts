import type { GestureEvent, GestureState, Point2D } from './types';

export type DrawingTool = 'pen' | 'eraser';

export interface StrokePoint {
  readonly x: number;
  readonly y: number;
  readonly t: number;
}

export interface NormalizedStroke {
  readonly id: string;
  readonly points: readonly StrokePoint[];
  readonly color: string;
  readonly width: number;
  readonly tool: 'pen';
}

export interface StrokeStyleOptions {
  readonly tool: DrawingTool;
  readonly color: string;
  readonly brushSize: number;
  readonly eraserSize: number;
}

export interface StrokeUpdateInput {
  readonly gestureState: GestureState;
  readonly events: readonly GestureEvent[];
  readonly normPoint: Point2D | null;
  readonly stageWidth: number;
  readonly stageHeight: number;
  readonly timestampMs: number;
  readonly style: StrokeStyleOptions;
  /** Minimum movement in stage pixels before recording a new point while moving (default 6). */
  readonly minPointDistancePx?: number;
  /** Larger breakaway radius when stationary/paused to suppress mid-air tremor clusters. */
  readonly stationaryLockRadiusPx?: number;
  /** Time (ms) without meaningful movement before re-engaging stationary lock (default 180). */
  readonly stationaryLockDelayMs?: number;
  /** Suppress appending new stroke points when pinch is already opening (prevents release hooks). */
  readonly suppressAppend?: boolean;
  /** Reject single-frame implausible jumps (fraction of stage diagonal, default 0.30). */
  readonly maxJumpFraction?: number;
}

const DEFAULT_MIN_POINT_DISTANCE_PX = 6;
const DEFAULT_STATIONARY_LOCK_MULTIPLIER = 2.2;
const DEFAULT_STATIONARY_LOCK_DELAY_MS = 180;
const DEFAULT_MAX_JUMP_FRACTION = 0.3;
const MAX_UNDO_STEPS = 40;

let strokeSeq = 0;

function nextStrokeId(): string {
  strokeSeq += 1;
  return `stroke-${String(strokeSeq)}`;
}

function pointToSegmentDistanceSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq <= 1e-6) {
    return (px - ax) * (px - ax) + (py - ay) * (py - ay);
  }
  const t = Math.min(1, Math.max(0, ((px - ax) * abx + (py - ay) * aby) / abLenSq));
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return (px - cx) * (px - cx) + (py - cy) * (py - cy);
}

/**
 * Splits a stroke around a circular eraser centered at (ex, ey) in pixel space.
 * Removes only vertices and segments touched by the eraser, preserving each
 * surviving piece's original colour, width, and tool.
 */
function splitStrokeByEraser(
  stroke: NormalizedStroke,
  ex: number,
  ey: number,
  radiusPx: number,
  stageWidth: number,
  stageHeight: number,
): { readonly pieces: NormalizedStroke[]; readonly changed: boolean } {
  if (stroke.points.length === 0) {
    return { pieces: [], changed: false };
  }

  const effectiveRadius = radiusPx + stroke.width * 0.5;
  const rSq = effectiveRadius * effectiveRadius;
  let changed = false;

  const isPointErased = (pt: StrokePoint): boolean => {
    const dx = pt.x * stageWidth - ex;
    const dy = pt.y * stageHeight - ey;
    return dx * dx + dy * dy <= rSq;
  };

  const isSegmentErased = (a: StrokePoint, b: StrokePoint): boolean =>
    pointToSegmentDistanceSq(
      ex,
      ey,
      a.x * stageWidth,
      a.y * stageHeight,
      b.x * stageWidth,
      b.y * stageHeight,
    ) <= rSq;

  const groups: StrokePoint[][] = [];
  let current: StrokePoint[] = [];

  for (let i = 0; i < stroke.points.length; i += 1) {
    const pt = stroke.points[i];
    if (!pt) {
      continue;
    }

    if (isPointErased(pt)) {
      changed = true;
      if (current.length > 0) {
        groups.push(current);
        current = [];
      }
      continue;
    }

    const prev = current[current.length - 1];
    if (prev && isSegmentErased(prev, pt)) {
      changed = true;
      groups.push(current);
      current = [pt];
      continue;
    }

    current.push(pt);
  }

  if (current.length > 0) {
    groups.push(current);
  }

  if (!changed) {
    return { pieces: [stroke], changed: false };
  }

  const pieces: NormalizedStroke[] = groups.map((pts, idx) => ({
    id: idx === 0 ? stroke.id : nextStrokeId(),
    points: pts,
    color: stroke.color,
    width: stroke.width,
    tool: stroke.tool,
  }));

  return { pieces, changed: true };
}

/**
 * Pure, framework-independent stroke recorder supporting:
 * - Per-stroke colour, width, tool, id, and timestamped normalized points [0..1]
 * - Partial circular erasing that splits touched strokes without clearing the canvas
 * - Bounded undo stack covering pen strokes, erase gestures, and clears
 * - Both webcam pinch gestures and mouse/touch pointer input
 */
export class StrokeRecorder {
  private completed: NormalizedStroke[] = [];
  private activeStroke: {
    id: string;
    points: StrokePoint[];
    color: string;
    width: number;
    tool: 'pen';
  } | null = null;
  private undoStack: NormalizedStroke[][] = [];
  private redoStack: NormalizedStroke[][] = [];
  private eraseActive = false;
  private eraseSnapshotTaken = false;
  private lastPointerEraseNorm: Point2D | null = null;
  private pointerDown = false;
  /** True while holding still (at pinch start or after pausing) to suppress tremor marks. */
  private stationaryLocked = true;
  private lastPointAddedMs = 0;

  getCompletedStrokes(): readonly NormalizedStroke[] {
    return this.completed;
  }

  getActiveStroke(): NormalizedStroke | null {
    if (!this.activeStroke || this.activeStroke.points.length === 0) {
      return null;
    }
    return {
      id: this.activeStroke.id,
      points: this.activeStroke.points,
      color: this.activeStroke.color,
      width: this.activeStroke.width,
      tool: this.activeStroke.tool,
    };
  }

  getCompletedCount(): number {
    return this.completed.length;
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  isDrawing(): boolean {
    return this.activeStroke !== null;
  }

  isErasing(): boolean {
    return this.eraseActive;
  }

  private pushUndoSnapshot(snapshot: NormalizedStroke[]): void {
    this.undoStack.push(snapshot);
    this.redoStack = [];
    if (this.undoStack.length > MAX_UNDO_STEPS) {
      this.undoStack.shift();
    }
  }

  private startStroke(normPoint: Point2D, timestampMs: number, style: StrokeStyleOptions): void {
    this.commitActive();
    this.activeStroke = {
      id: nextStrokeId(),
      points: [{ x: normPoint.x, y: normPoint.y, t: timestampMs }],
      color: style.color,
      width: style.brushSize,
      tool: 'pen',
    };
    // Lock immediately on stroke start so holding a pinch stationary adds zero extra marks.
    this.stationaryLocked = true;
    this.lastPointAddedMs = timestampMs;
  }

  private extendStroke(
    normPoint: Point2D,
    stageWidth: number,
    stageHeight: number,
    timestampMs: number,
    style: StrokeStyleOptions,
    minDistPx: number,
    stationaryLockRadiusPx: number,
    stationaryLockDelayMs: number,
    maxJumpFraction: number,
  ): void {
    if (!this.activeStroke) {
      this.startStroke(normPoint, timestampMs, style);
      return;
    }
    const last = this.activeStroke.points[this.activeStroke.points.length - 1];
    if (!last) {
      this.activeStroke.points.push({ x: normPoint.x, y: normPoint.y, t: timestampMs });
      this.lastPointAddedMs = timestampMs;
      return;
    }
    const distPx = Math.hypot(
      (normPoint.x - last.x) * stageWidth,
      (normPoint.y - last.y) * stageHeight,
    );

    // Re-engage stationary anchor lock whenever the finger pauses briefly without moving.
    if (
      !this.stationaryLocked &&
      stationaryLockDelayMs > 0 &&
      timestampMs - this.lastPointAddedMs >= stationaryLockDelayMs &&
      distPx < stationaryLockRadiusPx
    ) {
      this.stationaryLocked = true;
    }

    const activeThreshold = this.stationaryLocked ? stationaryLockRadiusPx : minDistPx;
    if (distPx < activeThreshold) {
      return;
    }

    // Reject physically implausible single-frame landmark jumps so glitches never slash lines.
    const diagPx = Math.hypot(stageWidth, stageHeight);
    if (maxJumpFraction > 0 && diagPx > 0 && distPx > diagPx * maxJumpFraction) {
      return;
    }

    this.stationaryLocked = false;
    this.lastPointAddedMs = timestampMs;
    this.activeStroke.points.push({ x: normPoint.x, y: normPoint.y, t: timestampMs });
  }

  eraseAt(
    normPoint: Point2D,
    stageWidth: number,
    stageHeight: number,
    eraserSizePx: number,
  ): boolean {
    if (stageWidth <= 0 || stageHeight <= 0 || this.completed.length === 0) {
      return false;
    }

    const ex = normPoint.x * stageWidth;
    const ey = normPoint.y * stageHeight;
    const radiusPx = Math.max(4, eraserSizePx / 2);

    const nextCompleted: NormalizedStroke[] = [];
    let anyChanged = false;

    for (const stroke of this.completed) {
      const result = splitStrokeByEraser(stroke, ex, ey, radiusPx, stageWidth, stageHeight);
      if (result.changed) {
        anyChanged = true;
      }
      nextCompleted.push(...result.pieces);
    }

    if (anyChanged) {
      if (!this.eraseSnapshotTaken) {
        this.pushUndoSnapshot([...this.completed]);
        this.eraseSnapshotTaken = true;
      }
      this.completed = nextCompleted;
    }

    return anyChanged;
  }

  /**
   * Sweeps the circular eraser continuously between two normalized points so fast
   * open-palm or mouse wipes never skip over thin strokes between frames.
   */
  eraseSegment(
    fromNorm: Point2D | null,
    toNorm: Point2D,
    stageWidth: number,
    stageHeight: number,
    eraserSizePx: number,
  ): boolean {
    if (!fromNorm || stageWidth <= 0 || stageHeight <= 0) {
      return this.eraseAt(toNorm, stageWidth, stageHeight, eraserSizePx);
    }

    const dxPx = (toNorm.x - fromNorm.x) * stageWidth;
    const dyPx = (toNorm.y - fromNorm.y) * stageHeight;
    const distPx = Math.hypot(dxPx, dyPx);
    const radiusPx = Math.max(4, eraserSizePx / 2);
    const stepPx = Math.max(4, radiusPx * 0.45);
    const steps = Math.min(48, Math.max(1, Math.ceil(distPx / stepPx)));

    let anyChanged = false;
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const sample: Point2D = {
        x: fromNorm.x + (toNorm.x - fromNorm.x) * t,
        y: fromNorm.y + (toNorm.y - fromNorm.y) * t,
      };
      if (this.eraseAt(sample, stageWidth, stageHeight, eraserSizePx)) {
        anyChanged = true;
      }
    }
    return anyChanged;
  }

  update(input: StrokeUpdateInput): void {
    // Do not let webcam state clobber an active mouse/touch stroke.
    if (this.pointerDown) {
      return;
    }

    const minDist = input.minPointDistancePx ?? DEFAULT_MIN_POINT_DISTANCE_PX;
    const lockRadius =
      input.stationaryLockRadiusPx ?? Math.max(10, minDist * DEFAULT_STATIONARY_LOCK_MULTIPLIER);
    const lockDelay = input.stationaryLockDelayMs ?? DEFAULT_STATIONARY_LOCK_DELAY_MS;
    const maxJump = input.maxJumpFraction ?? DEFAULT_MAX_JUMP_FRACTION;
    const suppressAppend = input.suppressAppend ?? false;

    for (const event of input.events) {
      if (event.type === 'pinch_started') {
        if (input.style.tool === 'eraser') {
          this.commitActive();
          this.eraseActive = true;
          this.eraseSnapshotTaken = false;
          if (input.normPoint) {
            this.eraseAt(
              input.normPoint,
              input.stageWidth,
              input.stageHeight,
              input.style.eraserSize,
            );
          }
        } else {
          this.eraseActive = false;
          this.eraseSnapshotTaken = false;
          // Register the first point of a pinch stroke exactly once.
          if (input.normPoint && !this.activeStroke) {
            this.startStroke(input.normPoint, input.timestampMs, input.style);
          }
        }
      } else if (
        event.type === 'pinch_ended' ||
        event.type === 'hand_lost' ||
        event.type === 'tracking_reset'
      ) {
        this.commitActive();
        this.eraseActive = false;
        this.eraseSnapshotTaken = false;
        this.stationaryLocked = true;
      }
    }

    if (input.gestureState === 'PINCHING' && input.normPoint) {
      if (input.style.tool === 'eraser') {
        this.commitActive();
        this.eraseActive = true;
        if (!suppressAppend) {
          this.eraseAt(
            input.normPoint,
            input.stageWidth,
            input.stageHeight,
            input.style.eraserSize,
          );
        }
      } else {
        this.eraseActive = false;
        this.eraseSnapshotTaken = false;
        // Freeze appending while finger is opening past pinchOffThreshold so release never draws a hook.
        if (!suppressAppend) {
          this.extendStroke(
            input.normPoint,
            input.stageWidth,
            input.stageHeight,
            input.timestampMs,
            input.style,
            minDist,
            lockRadius,
            lockDelay,
            maxJump,
          );
        }
      }
    } else if (input.gestureState !== 'PINCHING') {
      if (this.activeStroke !== null) {
        this.commitActive();
      }
      this.eraseActive = false;
      this.eraseSnapshotTaken = false;
      this.stationaryLocked = true;
    }
  }

  beginPointer(
    normPoint: Point2D,
    stageWidth: number,
    stageHeight: number,
    timestampMs: number,
    style: StrokeStyleOptions,
  ): void {
    this.pointerDown = true;
    this.commitActive();
    this.eraseSnapshotTaken = false;

    if (style.tool === 'eraser') {
      this.eraseActive = true;
      this.lastPointerEraseNorm = normPoint;
      this.eraseAt(normPoint, stageWidth, stageHeight, style.eraserSize);
    } else {
      this.eraseActive = false;
      this.lastPointerEraseNorm = null;
      this.startStroke(normPoint, timestampMs, style);
    }
  }

  movePointer(
    normPoint: Point2D,
    stageWidth: number,
    stageHeight: number,
    timestampMs: number,
    style: StrokeStyleOptions,
    minDistPx: number = DEFAULT_MIN_POINT_DISTANCE_PX,
  ): void {
    if (!this.pointerDown) {
      return;
    }
    if (style.tool === 'eraser') {
      this.eraseActive = true;
      this.eraseSegment(this.lastPointerEraseNorm, normPoint, stageWidth, stageHeight, style.eraserSize);
      this.lastPointerEraseNorm = normPoint;
    } else {
      this.eraseActive = false;
      this.lastPointerEraseNorm = null;
      this.extendStroke(
        normPoint,
        stageWidth,
        stageHeight,
        timestampMs,
        style,
        minDistPx,
        minDistPx, // Mouse/pen input is steady — no mid-air anchor lock needed.
        0,
        0, // Never drop legitimate fast mouse/pen drags.
      );
    }
  }

  endPointer(): void {
    this.pointerDown = false;
    this.commitActive();
    this.eraseActive = false;
    this.eraseSnapshotTaken = false;
    this.lastPointerEraseNorm = null;
  }

  /** Resets erase undo grouping when an open-palm erase gesture ends. */
  endEraseGesture(): void {
    this.eraseActive = false;
    this.eraseSnapshotTaken = false;
  }

  commitActive(): void {
    if (this.activeStroke && this.activeStroke.points.length > 0) {
      this.pushUndoSnapshot([...this.completed]);
      this.completed.push({
        id: this.activeStroke.id,
        points: [...this.activeStroke.points],
        color: this.activeStroke.color,
        width: this.activeStroke.width,
        tool: this.activeStroke.tool,
      });
    }
    this.activeStroke = null;
    this.stationaryLocked = true;
  }

  undo(): boolean {
    if (this.activeStroke) {
      this.activeStroke = null;
      return true;
    }
    const previous = this.undoStack.pop();
    if (!previous) {
      return false;
    }
    this.redoStack.push([...this.completed]);
    this.completed = previous;
    return true;
  }

  redo(): boolean {
    const next = this.redoStack.pop();
    if (!next) {
      return false;
    }
    this.undoStack.push([...this.completed]);
    this.completed = next;
    return true;
  }

  clear(): void {
    if (this.completed.length > 0 || this.activeStroke !== null) {
      this.pushUndoSnapshot([...this.completed]);
    }
    this.completed = [];
    this.activeStroke = null;
    this.eraseActive = false;
    this.eraseSnapshotTaken = false;
  }
}
