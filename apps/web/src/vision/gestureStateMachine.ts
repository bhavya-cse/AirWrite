import {
  DEFAULT_GESTURE_CONFIG,
  type GestureConfig,
  type GestureEvent,
  type GestureState,
  type HandednessLabel,
  type NormalizedLandmark,
  type Point2D,
} from './types';

function angleAtVertexDeg(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  c: NormalizedLandmark,
): number {
  const bax = a.x - b.x;
  const bay = a.y - b.y;
  const baz = a.z - b.z;
  const bcx = c.x - b.x;
  const bcy = c.y - b.y;
  const bcz = c.z - b.z;

  const dot = bax * bcx + bay * bcy + baz * bcz;
  const magA = Math.hypot(bax, bay, baz);
  const magC = Math.hypot(bcx, bcy, bcz);
  if (magA < 1e-6 || magC < 1e-6) {
    return 0;
  }
  const cos = Math.min(1, Math.max(-1, dot / (magA * magC)));
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * Determines whether the index finger is extended using joint angles at PIP and DIP
 * (landmarks 5-6-7-8), so rotated hands work accurately regardless of orientation.
 */
export function isIndexFingerExtended(landmarks: readonly NormalizedLandmark[]): boolean {
  const mcp = landmarks[5];
  const pip = landmarks[6];
  const dip = landmarks[7];
  const tip = landmarks[8];
  if (!mcp || !pip || !dip || !tip) {
    return false;
  }
  const pipAngle = angleAtVertexDeg(mcp, pip, dip);
  const dipAngle = angleAtVertexDeg(pip, dip, tip);
  return pipAngle > 145 && dipAngle > 145;
}

export interface GestureUpdateInput {
  readonly detected: boolean;
  readonly landmarks: readonly NormalizedLandmark[];
  readonly handedness: HandednessLabel;
  readonly pinchRatio: number | null;
  readonly cursor: Point2D | null;
  readonly timestampMs: number;
}

export interface GestureUpdateOutput {
  readonly state: GestureState;
  readonly indexExtended: boolean;
  readonly events: readonly GestureEvent[];
}

/**
 * Phase 3 gesture state machine foundation.
 * Emits typed interaction events without starting any canvas drawing.
 */
export class GestureStateMachine {
  private config: GestureConfig;
  private state: GestureState = 'NO_HAND';
  private handPresent = false;
  private indexExtended = false;
  private pinchFrameCount = 0;
  private releaseFrameCount = 0;
  private lastSeenMs: number | null = null;
  private cooldownUntilMs = 0;

  constructor(config: GestureConfig = DEFAULT_GESTURE_CONFIG) {
    this.config = config;
  }

  getState(): GestureState {
    return this.state;
  }

  updateConfig(config: Partial<GestureConfig>): void {
    this.config = { ...this.config, ...config };
  }

  update(input: GestureUpdateInput): GestureUpdateOutput {
    const events: GestureEvent[] = [];

    if (!input.detected) {
      // Tolerate a brief dropout (handLossGraceMs) before emitting hand_lost.
      if (this.handPresent && this.lastSeenMs !== null) {
        const elapsed = input.timestampMs - this.lastSeenMs;
        if (elapsed < this.config.handLossGraceMs) {
          return { state: this.state, indexExtended: this.indexExtended, events };
        }
      }

      if (this.state === 'PINCHING') {
        events.push({
          type: 'pinch_ended',
          timestampMs: input.timestampMs,
          ratio: null,
          cursor: null,
        });
      }
      if (this.handPresent) {
        events.push({ type: 'hand_lost', timestampMs: input.timestampMs });
      }
      if (this.indexExtended) {
        events.push({
          type: 'index_extended_changed',
          timestampMs: input.timestampMs,
          extended: false,
        });
      }

      this.handPresent = false;
      this.indexExtended = false;
      this.pinchFrameCount = 0;
      this.releaseFrameCount = 0;
      this.lastSeenMs = null;
      this.state = 'NO_HAND';
      return { state: this.state, indexExtended: false, events };
    }

    // Hand is detected in this frame.
    this.lastSeenMs = input.timestampMs;
    if (!this.handPresent) {
      this.handPresent = true;
      events.push({
        type: 'hand_detected',
        timestampMs: input.timestampMs,
        handedness: input.handedness,
      });
    }

    const extendedNow = isIndexFingerExtended(input.landmarks);
    if (extendedNow !== this.indexExtended) {
      this.indexExtended = extendedNow;
      events.push({
        type: 'index_extended_changed',
        timestampMs: input.timestampMs,
        extended: extendedNow,
      });
    }

    const ratio = input.pinchRatio;

    if (this.state === 'COOLDOWN') {
      if (input.timestampMs >= this.cooldownUntilMs) {
        this.state = extendedNow ? 'INDEX_EXTENDED' : 'HAND_DETECTED';
      } else {
        return { state: this.state, indexExtended: this.indexExtended, events };
      }
    }

    if (this.state === 'PINCHING') {
      if (ratio !== null && ratio > this.config.pinchOffThreshold) {
        this.releaseFrameCount += 1;
        if (this.releaseFrameCount >= this.config.releaseConfirmFrames) {
          this.releaseFrameCount = 0;
          this.pinchFrameCount = 0;
          this.state = 'COOLDOWN';
          this.cooldownUntilMs = input.timestampMs + this.config.cooldownMs;
          events.push({
            type: 'pinch_ended',
            timestampMs: input.timestampMs,
            ratio,
            cursor: input.cursor,
          });
        }
      } else {
        this.releaseFrameCount = 0;
      }
      return { state: this.state, indexExtended: this.indexExtended, events };
    }

    // Check pinch onset with hysteresis and consecutive frame confirmation.
    if (ratio !== null && ratio < this.config.pinchOnThreshold) {
      this.pinchFrameCount += 1;
      if (this.pinchFrameCount >= this.config.pinchConfirmFrames) {
        this.pinchFrameCount = 0;
        this.releaseFrameCount = 0;
        this.state = 'PINCHING';
        events.push({
          type: 'pinch_started',
          timestampMs: input.timestampMs,
          ratio,
          cursor: input.cursor,
        });
      } else {
        this.state = 'PINCH_PENDING';
      }
      return { state: this.state, indexExtended: this.indexExtended, events };
    }

    this.pinchFrameCount = 0;
    this.state = extendedNow ? 'INDEX_EXTENDED' : 'HAND_DETECTED';
    return { state: this.state, indexExtended: this.indexExtended, events };
  }

  reset(timestampMs: number): GestureEvent {
    this.state = 'NO_HAND';
    this.handPresent = false;
    this.indexExtended = false;
    this.pinchFrameCount = 0;
    this.releaseFrameCount = 0;
    this.lastSeenMs = null;
    this.cooldownUntilMs = 0;
    return { type: 'tracking_reset', timestampMs };
  }
}
