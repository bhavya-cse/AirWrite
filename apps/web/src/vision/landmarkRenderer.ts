import { mapLandmarkToPreview } from './coordinateMapper';
import type { DrawingTool, NormalizedStroke } from './strokeRecorder';
import { getPalmEraserDiameter } from './touchlessMode';
import {
  HAND_CONNECTIONS,
  LANDMARK_INDEX,
  type CoordinateMappingConfig,
  type GestureState,
  type NormalizedLandmark,
  type Point2D,
} from './types';

export type { NormalizedStroke };

export interface OverlayRenderOptions {
  readonly landmarks: readonly NormalizedLandmark[];
  readonly cursor: Point2D | null;
  readonly gestureState: GestureState;
  readonly indexExtended: boolean;
  readonly mapping: CoordinateMappingConfig;
  readonly showActiveRegion: boolean;
  readonly showLandmarks: boolean;
  readonly strokes?: readonly NormalizedStroke[];
  readonly activeStroke?: NormalizedStroke | null;
  readonly tool?: DrawingTool;
  readonly inkColor?: string;
  readonly eraserSize?: number;
  readonly pointerCursor?: Point2D | null;
  /** Render-time endpoint-locked stroke smoothing strength (0..1, default 0.5). */
  readonly strokeSmoothing?: number;
  /** True when the open-palm eraser gesture is actively erasing. */
  readonly palmEraserActive?: boolean;
  /** True when the index fingertip cursor is hovering over a colour swatch. */
  readonly hoveringSwatch?: boolean;
  /** Hex colour of the hovered swatch for the selection ring tint. */
  readonly hoveredSwatchColor?: string | null;
  /** Hover-dwell progress (0..1) drawn around the cursor reticle while confirming a colour. */
  readonly dwellProgress?: number;
  /** Optional calibration corner target reticle ('topLeft' | 'topRight' | 'bottomRight' | 'bottomLeft'). */
  readonly calibrationTarget?: 'topLeft' | 'topRight' | 'bottomRight' | 'bottomLeft' | null;
}

/**
 * Applies a single endpoint-locked moving-average smoothing pass so noisy intermediate
 * landmark points render as calm, continuous curves without moving stroke endpoints.
 */
export function smoothStrokePoints(
  points: readonly Point2D[],
  amount: number,
): readonly Point2D[] {
  const clamped = Math.min(1, Math.max(0, amount));
  if (clamped <= 0 || points.length < 3) {
    return points;
  }

  const out: Point2D[] = [];
  const first = points[0];
  if (first) {
    out.push(first);
  }

  // Blend each interior point toward its neighbor average by up to 0.45 * amount
  // so tight corners keep character while micro-jitter disappears.
  const weight = clamped * 0.45;
  for (let i = 1; i < points.length - 1; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    if (!prev || !curr || !next) {
      continue;
    }
    const avgX = (prev.x + next.x) * 0.5;
    const avgY = (prev.y + next.y) * 0.5;
    out.push({
      x: curr.x + (avgX - curr.x) * weight,
      y: curr.y + (avgY - curr.y) * weight,
    });
  }

  const last = points[points.length - 1];
  if (last) {
    out.push(last);
  }
  return out;
}

function isLightHexColor(hex: string): boolean {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length !== 6) {
    return true;
  }
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return true;
  }
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.52;
}

function drawSmoothStroke(
  ctx: CanvasRenderingContext2D,
  points: readonly Point2D[],
  canvasWidth: number,
  canvasHeight: number,
  dotRadius: number,
  edgePadPx: number,
): void {
  const first = points[0];
  if (!first) {
    return;
  }

  const maxX = Math.max(edgePadPx, canvasWidth - edgePadPx);
  const maxY = Math.max(edgePadPx, canvasHeight - edgePadPx);
  const toX = (nx: number) => Math.min(maxX, Math.max(edgePadPx, nx * canvasWidth));
  const toY = (ny: number) => Math.min(maxY, Math.max(edgePadPx, ny * canvasHeight));

  ctx.beginPath();
  if (points.length === 1) {
    ctx.arc(toX(first.x), toY(first.y), dotRadius, 0, Math.PI * 2);
    return;
  }

  ctx.moveTo(toX(first.x), toY(first.y));
  for (let i = 1; i < points.length - 1; i += 1) {
    const curr = points[i];
    const next = points[i + 1];
    if (!curr || !next) {
      continue;
    }
    const cx = toX(curr.x);
    const cy = toY(curr.y);
    const midX = (cx + toX(next.x)) / 2;
    const midY = (cy + toY(next.y)) / 2;
    ctx.quadraticCurveTo(cx, cy, midX, midY);
  }
  const last = points[points.length - 1];
  if (last) {
    ctx.lineTo(toX(last.x), toY(last.y));
  }
}

/**
 * Pure Canvas 2D overlay renderer synchronized with the live video preview.
 * Strictly adheres to AirWrite's palette — zero blue, purple, violet, indigo, or cyan.
 */
export function renderTrackingOverlay(
  ctx: CanvasRenderingContext2D,
  options: OverlayRenderOptions,
): void {
  const { canvasWidth, canvasHeight, activeRegion } = options.mapping;
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  // Render committed and active strokes using each stroke's own stored colour and width.
  const allStrokes: readonly NormalizedStroke[] = [
    ...(options.strokes ?? []),
    ...(options.activeStroke ? [options.activeStroke] : []),
  ];
  if (allStrokes.length > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const smoothingAmount = options.strokeSmoothing ?? 0.5;

    for (const stroke of allStrokes) {
      if (stroke.points.length === 0) {
        continue;
      }
      const renderedPoints = smoothStrokePoints(stroke.points, smoothingAmount);
      const lightInk = isLightHexColor(stroke.color);
      const haloColor = lightInk ? 'rgba(21, 26, 23, 0.48)' : 'rgba(242, 243, 236, 0.52)';
      const dotRadius = Math.max(2, stroke.width * 0.5);
      // Keep full brush width + contrast halo inside visible canvas bounds near all four edges.
      const edgePadPx = dotRadius + 1.8;

      // Subtle contrast outline so both light and dark inks remain legible over webcam feeds.
      drawSmoothStroke(ctx, renderedPoints, canvasWidth, canvasHeight, dotRadius + 1.4, edgePadPx);
      if (renderedPoints.length === 1) {
        ctx.fillStyle = haloColor;
        ctx.fill();
      } else {
        ctx.lineWidth = stroke.width + 2.8;
        ctx.strokeStyle = haloColor;
        ctx.stroke();
      }

      drawSmoothStroke(ctx, renderedPoints, canvasWidth, canvasHeight, dotRadius, edgePadPx);
      if (renderedPoints.length === 1) {
        ctx.fillStyle = stroke.color;
        ctx.fill();
      } else {
        ctx.lineWidth = stroke.width;
        ctx.strokeStyle = stroke.color;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Highlight active corner target during 4-corner edge calibration.
  if (options.calibrationTarget) {
    const margin = 28;
    const tx =
      options.calibrationTarget === 'topLeft' || options.calibrationTarget === 'bottomLeft'
        ? margin
        : canvasWidth - margin;
    const ty =
      options.calibrationTarget === 'topLeft' || options.calibrationTarget === 'topRight'
        ? margin
        : canvasHeight - margin;

    ctx.save();
    ctx.beginPath();
    ctx.arc(tx, ty, 18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(195, 201, 155, 0.28)';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#C3C99B';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(tx, ty, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#F2F3EC';
    ctx.fill();
    ctx.restore();
  }

  // Subtle dashed active-region boundary showing the reachable corner zone.
  if (
    options.showActiveRegion &&
    (activeRegion.left > 0 ||
      activeRegion.top > 0 ||
      activeRegion.right > 0 ||
      activeRegion.bottom > 0)
  ) {
    const x = activeRegion.left * canvasWidth;
    const y = activeRegion.top * canvasHeight;
    const w = (1 - activeRegion.left - activeRegion.right) * canvasWidth;
    const h = (1 - activeRegion.top - activeRegion.bottom) * canvasHeight;

    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = 'rgba(195, 201, 155, 0.58)';
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  let indexTipPreview: Point2D | null = null;

  // Draw all 21 landmarks and bone connections mapped to preview video space.
  if (options.showLandmarks && options.landmarks.length > 0) {
    const points = options.landmarks.map((lm) => mapLandmarkToPreview(lm, options.mapping));
    indexTipPreview = points[LANDMARK_INDEX.INDEX_TIP] ?? null;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = 'rgba(167, 185, 165, 0.9)';

    ctx.beginPath();
    for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
      const a = points[startIdx];
      const b = points[endIdx];
      if (!a || !b) {
        continue;
      }
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();

    // Pinch connector highlight (thumb tip 4 <-> index tip 8).
    const thumbTip = points[LANDMARK_INDEX.THUMB_TIP];
    const indexTip = points[LANDMARK_INDEX.INDEX_TIP];
    if (
      thumbTip &&
      indexTip &&
      (options.gestureState === 'PINCH_PENDING' || options.gestureState === 'PINCHING')
    ) {
      ctx.beginPath();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#C3C99B';
      ctx.moveTo(thumbTip.x, thumbTip.y);
      ctx.lineTo(indexTip.x, indexTip.y);
      ctx.stroke();
    }

    // Joint nodes.
    for (let i = 0; i < points.length; i += 1) {
      const pt = points[i];
      if (!pt) {
        continue;
      }
      const isIndexTip = i === LANDMARK_INDEX.INDEX_TIP;
      const isThumbTip = i === LANDMARK_INDEX.THUMB_TIP;
      const isWrist = i === LANDMARK_INDEX.WRIST;

      ctx.beginPath();
      const radius = isIndexTip ? 7 : isThumbTip ? 5.5 : isWrist ? 5 : 3.2;
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);

      if (isIndexTip) {
        ctx.fillStyle = options.gestureState === 'PINCHING' ? '#C3C99B' : '#244B3B';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#F2F3EC';
        ctx.stroke();
      } else if (isThumbTip) {
        ctx.fillStyle = '#C3C99B';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#202522';
        ctx.stroke();
      } else {
        ctx.fillStyle = '#F2F3EC';
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = '#244B3B';
        ctx.stroke();
      }
    }
    ctx.restore();
  } else if (options.landmarks.length > LANDMARK_INDEX.INDEX_TIP) {
    const rawTip = options.landmarks[LANDMARK_INDEX.INDEX_TIP];
    if (rawTip) {
      indexTipPreview = mapLandmarkToPreview(rawTip, options.mapping);
    }
  }

  // Draw the virtual cursor directly aligned with landmark 8 (or tethered if active-zone stretched).
  if (options.cursor) {
    const { x, y } = options.cursor;
    const isPinching = options.gestureState === 'PINCHING';
    const isPending = options.gestureState === 'PINCH_PENDING';

    if (
      indexTipPreview &&
      Math.hypot(x - indexTipPreview.x, y - indexTipPreview.y) > 8
    ) {
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = 'rgba(195, 201, 155, 0.5)';
      ctx.beginPath();
      ctx.moveTo(indexTipPreview.x, indexTipPreview.y);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    if (options.palmEraserActive || options.tool === 'eraser') {
      const eraserRadius = options.palmEraserActive
        ? getPalmEraserDiameter(options.eraserSize ?? 28) / 2
        : Math.max(6, (options.eraserSize ?? 28) / 2);
      const erasingNow = Boolean(options.palmEraserActive) || isPinching;
      ctx.beginPath();
      ctx.arc(x, y, eraserRadius, 0, Math.PI * 2);
      ctx.fillStyle = erasingNow ? 'rgba(225, 138, 125, 0.24)' : 'rgba(242, 243, 236, 0.14)';
      ctx.fill();
      ctx.setLineDash(erasingNow ? [] : [4, 4]);
      ctx.lineWidth = erasingNow ? 2.4 : 1.6;
      ctx.strokeStyle = erasingNow ? '#E18A7D' : '#F2F3EC';
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(x, y, 2.8, 0, Math.PI * 2);
      ctx.fillStyle = erasingNow ? '#E18A7D' : '#F2F3EC';
      ctx.fill();
    } else if (options.hoveringSwatch) {
      const swatchColor = options.hoveredSwatchColor ?? options.inkColor ?? '#C3C99B';
      const progress = Math.min(1, Math.max(0, options.dwellProgress ?? 0));

      // Crisp colour-selection reticle + radial dwell progress ring (no pinch required).
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(242, 243, 236, 0.22)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(242, 243, 236, 0.45)';
      ctx.stroke();

      if (progress > 0) {
        ctx.beginPath();
        ctx.arc(
          x,
          y,
          16,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * progress,
        );
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = '#C3C99B';
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = swatchColor;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = isLightHexColor(swatchColor) ? '#202522' : '#F2F3EC';
      ctx.stroke();
    } else {
      const activeInk = options.inkColor ?? '#F2F3EC';
      // Outer ring halo
      ctx.beginPath();
      ctx.arc(x, y, isPinching ? 16 : isPending ? 18 : 13, 0, Math.PI * 2);
      ctx.fillStyle = isPinching ? 'rgba(195, 201, 155, 0.34)' : 'rgba(36, 75, 59, 0.24)';
      ctx.fill();
      ctx.lineWidth = isPinching ? 2.4 : 1.75;
      ctx.strokeStyle = isPinching ? activeInk : options.indexExtended ? '#F2F3EC' : '#A7B9A5';
      ctx.stroke();

      // Inner precision dot showing active ink colour
      ctx.beginPath();
      ctx.arc(x, y, isPinching ? 5 : 4, 0, Math.PI * 2);
      ctx.fillStyle = activeInk;
      ctx.fill();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = isLightHexColor(activeInk) ? '#202522' : '#F2F3EC';
      ctx.stroke();
    }
    ctx.restore();
  }

  // Show eraser ring on mouse hover when eraser tool is active without hand cursor overlap.
  if (options.tool === 'eraser' && options.pointerCursor) {
    const px = options.pointerCursor.x;
    const py = options.pointerCursor.y;
    const eraserRadius = Math.max(6, (options.eraserSize ?? 28) / 2);
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, eraserRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(242, 243, 236, 0.14)';
    ctx.fill();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#F2F3EC';
    ctx.stroke();
    ctx.restore();
  }
}
