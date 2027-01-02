import type { ActiveRegion, CoordinateMappingConfig, NormalizedLandmark, Point2D } from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export interface CoverCropRect {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly renderWidth: number;
  readonly renderHeight: number;
}

/**
 * Computes how a video frame is laid out inside a canvas under CSS object-fit cover/contain.
 */
export function computeFittedVideoRect(
  videoWidth: number,
  videoHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  fit: 'cover' | 'contain',
): CoverCropRect {
  if (videoWidth <= 0 || videoHeight <= 0 || canvasWidth <= 0 || canvasHeight <= 0) {
    return { offsetX: 0, offsetY: 0, renderWidth: canvasWidth, renderHeight: canvasHeight };
  }

  const videoAspect = videoWidth / videoHeight;
  const canvasAspect = canvasWidth / canvasHeight;

  let renderWidth: number;
  let renderHeight: number;

  if (fit === 'cover') {
    if (videoAspect > canvasAspect) {
      renderHeight = canvasHeight;
      renderWidth = canvasHeight * videoAspect;
    } else {
      renderWidth = canvasWidth;
      renderHeight = canvasWidth / videoAspect;
    }
  } else {
    if (videoAspect > canvasAspect) {
      renderWidth = canvasWidth;
      renderHeight = canvasWidth / videoAspect;
    } else {
      renderHeight = canvasHeight;
      renderWidth = canvasHeight * videoAspect;
    }
  }

  return {
    offsetX: (canvasWidth - renderWidth) / 2,
    offsetY: (canvasHeight - renderHeight) / 2,
    renderWidth,
    renderHeight,
  };
}

/**
 * Maps a normalized MediaPipe landmark [0..1] onto the rendered video preview overlay
 * (matching mirroring and object-fit cropping exactly once, without active-region stretching).
 * Use this for drawing all 21 landmarks directly over the live video feed.
 */
export function mapLandmarkToPreview(
  landmark: Pick<NormalizedLandmark, 'x' | 'y'>,
  config: CoordinateMappingConfig,
): Point2D {
  const rect = computeFittedVideoRect(
    config.videoWidth,
    config.videoHeight,
    config.canvasWidth,
    config.canvasHeight,
    config.fit,
  );
  const mx = config.mirror ? 1 - landmark.x : landmark.x;
  return {
    x: rect.offsetX + mx * rect.renderWidth,
    y: rect.offsetY + landmark.y * rect.renderHeight,
  };
}

/**
 * Maps a normalized fingertip landmark [0..1] onto the full usable canvas/screen area,
 * applying mirroring exactly once, accounting for active region margins so all four corners
 * are comfortably reachable, and clamping strictly to canvas boundaries.
 */
export function mapLandmarkToCursor(
  landmark: Pick<NormalizedLandmark, 'x' | 'y'>,
  config: CoordinateMappingConfig,
): Point2D {
  const { canvasWidth, canvasHeight, activeRegion } = config;
  if (canvasWidth <= 0 || canvasHeight <= 0) {
    return { x: 0, y: 0 };
  }

  // First express landmark in visible preview normalized space [0..1] under fit mode.
  // Mirroring is applied exactly once inside mapLandmarkToPreview.
  const preview = mapLandmarkToPreview(landmark, config);
  const normX = preview.x / canvasWidth;
  const normY = preview.y / canvasHeight;

  const spanX = Math.max(0.1, 1 - activeRegion.left - activeRegion.right);
  const spanY = Math.max(0.1, 1 - activeRegion.top - activeRegion.bottom);

  const mappedX = clamp((normX - activeRegion.left) / spanX, 0, 1);
  const mappedY = clamp((normY - activeRegion.top) / spanY, 0, 1);

  return {
    x: mappedX * canvasWidth,
    y: mappedY * canvasHeight,
  };
}

export interface CalibrationCorners {
  readonly topLeft: Pick<NormalizedLandmark, 'x' | 'y'>;
  readonly topRight: Pick<NormalizedLandmark, 'x' | 'y'>;
  readonly bottomRight: Pick<NormalizedLandmark, 'x' | 'y'>;
  readonly bottomLeft: Pick<NormalizedLandmark, 'x' | 'y'>;
}

/**
 * Derives an independent horizontal/vertical ActiveRegion from 4 captured fingertip
 * landmarks corresponding to the comfortable corners of the webcam tracking area.
 * Returns null if the captured region is too narrow/collapsed to be reliable.
 */
export function computeActiveRegionFromCorners(
  corners: CalibrationCorners,
  config: Omit<CoordinateMappingConfig, 'activeRegion'>,
): ActiveRegion | null {
  const { canvasWidth, canvasHeight } = config;
  if (canvasWidth <= 0 || canvasHeight <= 0) {
    return null;
  }

  const baseCfg: CoordinateMappingConfig = {
    ...config,
    activeRegion: { left: 0, top: 0, right: 0, bottom: 0 },
  };

  const toNorm = (lm: Pick<NormalizedLandmark, 'x' | 'y'>): Point2D => {
    const p = mapLandmarkToPreview(lm, baseCfg);
    return {
      x: clamp(p.x / canvasWidth, 0, 1),
      y: clamp(p.y / canvasHeight, 0, 1),
    };
  };

  const tl = toNorm(corners.topLeft);
  const tr = toNorm(corners.topRight);
  const br = toNorm(corners.bottomRight);
  const bl = toNorm(corners.bottomLeft);

  const minX = Math.min(tl.x, bl.x);
  const maxX = Math.max(tr.x, br.x);
  const minY = Math.min(tl.y, tr.y);
  const maxY = Math.max(bl.y, br.y);

  // Reject collapsed/inverted calibration so scaling never blows up.
  if (maxX - minX < 0.25 || maxY - minY < 0.25) {
    return null;
  }

  return {
    left: clamp(minX, 0, 0.38),
    right: clamp(1 - maxX, 0, 0.38),
    top: clamp(minY, 0, 0.38),
    bottom: clamp(1 - maxY, 0, 0.38),
  };
}

/**
 * Computes aspect-corrected Euclidean distance between two normalized landmarks.
 */
export function aspectCorrectedDistance(
  a: Pick<NormalizedLandmark, 'x' | 'y'>,
  b: Pick<NormalizedLandmark, 'x' | 'y'>,
  frameWidth: number,
  frameHeight: number,
): number {
  const aspect = frameHeight > 0 && frameWidth > 0 ? frameWidth / frameHeight : 1;
  const dx = (a.x - b.x) * aspect;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Computes raw normalized 2D Euclidean distance between thumb tip (4) and index fingertip (8).
 * Used for transparent diagnostics alongside the scale-invariant palm-normalized pinch ratio.
 */
export function computePinchDistance(landmarks: readonly NormalizedLandmark[]): number | null {
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  if (!thumbTip || !indexTip) {
    return null;
  }
  return Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y);
}

/**
 * Computes the normalized thumb-index pinch ratio:
 * distance(thumb_tip=4, index_tip=8) / distance(wrist=0, middle_mcp=9)
 * using aspect-corrected coordinates so hand orientation and video aspect do not skew it.
 */
export function computePinchRatio(
  landmarks: readonly NormalizedLandmark[],
  frameWidth: number,
  frameHeight: number,
): number | null {
  const wrist = landmarks[0];
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const middleMcp = landmarks[9];
  if (!wrist || !thumbTip || !indexTip || !middleMcp) {
    return null;
  }
  const palmSize = aspectCorrectedDistance(wrist, middleMcp, frameWidth, frameHeight);
  if (palmSize < 1e-4) {
    return null;
  }
  const pinchDist = aspectCorrectedDistance(thumbTip, indexTip, frameWidth, frameHeight);
  return pinchDist / palmSize;
}
