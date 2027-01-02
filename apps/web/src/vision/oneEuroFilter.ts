import type { OneEuroConfig, Point2D } from './types';

function smoothingFactor(teSeconds: number, cutoffHz: number): number {
  const r = 2 * Math.PI * cutoffHz * teSeconds;
  return r / (r + 1);
}

function exponentialSmoothing(alpha: number, current: number, previous: number): number {
  return alpha * current + (1 - alpha) * previous;
}

const MIN_DT_SECONDS = 1 / 240;
const MAX_GAP_SECONDS = 0.5;

/**
 * 1D One Euro Filter (Casiez et al., CHI 2012).
 * Adapts cutoff frequency dynamically based on motion speed:
 * heavy smoothing when still (low jitter), fast response when moving (low lag).
 */
export class OneEuroFilter1D {
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;
  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrevMs: number | null = null;

  constructor(config: OneEuroConfig) {
    this.minCutoff = Math.max(0.01, config.minCutoff);
    this.beta = Math.max(0, config.beta);
    this.dCutoff = Math.max(0.01, config.dCutoff);
  }

  updateConfig(config: OneEuroConfig): void {
    this.minCutoff = Math.max(0.01, config.minCutoff);
    this.beta = Math.max(0, config.beta);
    this.dCutoff = Math.max(0.01, config.dCutoff);
  }

  filter(value: number, timestampMs: number): number {
    if (!Number.isFinite(value)) {
      return this.xPrev ?? 0;
    }
    if (!Number.isFinite(timestampMs)) {
      return value;
    }

    if (this.xPrev === null || this.tPrevMs === null) {
      this.xPrev = value;
      this.dxPrev = 0;
      this.tPrevMs = timestampMs;
      return value;
    }

    const rawDtSeconds = (timestampMs - this.tPrevMs) / 1000;

    // Treat large gaps (e.g. tab hidden or tracking pause) as a fresh start to prevent lag.
    if (rawDtSeconds > MAX_GAP_SECONDS) {
      this.xPrev = value;
      this.dxPrev = 0;
      this.tPrevMs = timestampMs;
      return value;
    }

    // Reject duplicate/non-monotonic timestamps without collapsing alpha toward zero.
    if (rawDtSeconds <= 0) {
      return this.xPrev;
    }

    // Clamp extremely small positive dt so alpha never collapses and freezes the cursor.
    const dtSeconds = Math.max(MIN_DT_SECONDS, rawDtSeconds);

    const aD = smoothingFactor(dtSeconds, this.dCutoff);
    const dx = (value - this.xPrev) / dtSeconds;
    const dxHat = exponentialSmoothing(aD, dx, this.dxPrev);

    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const a = smoothingFactor(dtSeconds, cutoff);
    const xHat = exponentialSmoothing(a, value, this.xPrev);

    this.xPrev = xHat;
    this.dxPrev = dxHat;
    this.tPrevMs = timestampMs;
    return xHat;
  }

  reset(): void {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrevMs = null;
  }
}

/**
 * Independent 2D One Euro Filter for fingertip cursor coordinates (X and Y filtered separately).
 */
export class OneEuroFilter2D {
  private readonly filterX: OneEuroFilter1D;
  private readonly filterY: OneEuroFilter1D;

  constructor(config: OneEuroConfig) {
    this.filterX = new OneEuroFilter1D(config);
    this.filterY = new OneEuroFilter1D(config);
  }

  updateConfig(config: OneEuroConfig): void {
    this.filterX.updateConfig(config);
    this.filterY.updateConfig(config);
  }

  filter(point: Point2D, timestampMs: number): Point2D {
    return {
      x: this.filterX.filter(point.x, timestampMs),
      y: this.filterY.filter(point.y, timestampMs),
    };
  }

  reset(): void {
    this.filterX.reset();
    this.filterY.reset();
  }
}
