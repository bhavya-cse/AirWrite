import { describe, expect, it } from 'vitest';
import {
  computeActiveRegionFromCorners,
  computeFittedVideoRect,
  computePinchRatio,
  mapLandmarkToCursor,
  mapLandmarkToPreview,
} from '../coordinateMapper';
import { DEFAULT_ACTIVE_REGION, type CoordinateMappingConfig, type NormalizedLandmark } from '../types';

function makeConfig(overrides: Partial<CoordinateMappingConfig> = {}): CoordinateMappingConfig {
  return {
    videoWidth: 1280,
    videoHeight: 720,
    canvasWidth: 1280,
    canvasHeight: 720,
    mirror: true,
    fit: 'cover',
    activeRegion: { left: 0, top: 0, right: 0, bottom: 0 },
    ...overrides,
  };
}

describe('coordinateMapper', () => {
  it('mirrors horizontal coordinates exactly once when mirror is enabled', () => {
    const mirrored = mapLandmarkToPreview({ x: 0.25, y: 0.5 }, makeConfig({ mirror: true }));
    const unmirrored = mapLandmarkToPreview({ x: 0.25, y: 0.5 }, makeConfig({ mirror: false }));

    expect(mirrored.x).toBeCloseTo(960, 2);
    expect(mirrored.y).toBeCloseTo(360, 2);
    expect(unmirrored.x).toBeCloseTo(320, 2);
    expect(unmirrored.y).toBeCloseTo(360, 2);

    const cursorMirrored = mapLandmarkToCursor({ x: 0.25, y: 0.5 }, makeConfig({ mirror: true }));
    expect(cursorMirrored.x).toBeCloseTo(960, 2);
  });

  it('reaches all four corners comfortably inside the active region', () => {
    const cfg = makeConfig({
      mirror: false,
      activeRegion: DEFAULT_ACTIVE_REGION, // 0.1 inset on each side -> [0.1..0.9]
    });

    const topLeft = mapLandmarkToCursor({ x: 0.1, y: 0.1 }, cfg);
    const topRight = mapLandmarkToCursor({ x: 0.9, y: 0.1 }, cfg);
    const bottomLeft = mapLandmarkToCursor({ x: 0.1, y: 0.9 }, cfg);
    const bottomRight = mapLandmarkToCursor({ x: 0.9, y: 0.9 }, cfg);

    expect(topLeft).toEqual({ x: 0, y: 0 });
    expect(topRight.x).toBeCloseTo(1280, 2);
    expect(topRight.y).toBeCloseTo(0, 2);
    expect(bottomLeft.x).toBeCloseTo(0, 2);
    expect(bottomLeft.y).toBeCloseTo(720, 2);
    expect(bottomRight.x).toBeCloseTo(1280, 2);
    expect(bottomRight.y).toBeCloseTo(720, 2);
  });

  it('clamps coordinates strictly within canvas boundaries', () => {
    const cfg = makeConfig({ mirror: false, activeRegion: DEFAULT_ACTIVE_REGION });

    const outLow = mapLandmarkToCursor({ x: -0.2, y: -0.1 }, cfg);
    const outHigh = mapLandmarkToCursor({ x: 1.4, y: 1.2 }, cfg);

    expect(outLow).toEqual({ x: 0, y: 0 });
    expect(outHigh).toEqual({ x: 1280, y: 720 });
  });

  it('handles cover and contain aspect-ratio cropping accurately', () => {
    // Wide 16:9 video inside square 500x500 canvas
    const cover = computeFittedVideoRect(1600, 900, 500, 500, 'cover');
    expect(cover.renderHeight).toBeCloseTo(500, 2);
    expect(cover.renderWidth).toBeGreaterThan(500);
    expect(cover.offsetX).toBeLessThan(0);

    const contain = computeFittedVideoRect(1600, 900, 500, 500, 'contain');
    expect(contain.renderWidth).toBeCloseTo(500, 2);
    expect(contain.renderHeight).toBeLessThan(500);
    expect(contain.offsetY).toBeGreaterThan(0);
  });

  it('computes aspect-corrected pinch ratio safely', () => {
    const landmarks: NormalizedLandmark[] = Array.from({ length: 21 }, () => ({
      x: 0.5,
      y: 0.5,
      z: 0,
    }));
    // Wrist (0) to middle MCP (9): palm height 0.20 in y
    landmarks[0] = { x: 0.5, y: 0.7, z: 0 };
    landmarks[9] = { x: 0.5, y: 0.5, z: 0 };
    // Thumb (4) to index (8): 0.05 in x on 2:1 aspect => 0.10 corrected distance => ratio = 0.50
    landmarks[4] = { x: 0.45, y: 0.4, z: 0 };
    landmarks[8] = { x: 0.5, y: 0.4, z: 0 };

    const ratio = computePinchRatio(landmarks, 1000, 500);
    expect(ratio).toBeCloseTo(0.5, 4);
  });

  it('aligns cursor 1:1 with preview landmark when active region insets are zero', () => {
    const zeroRegion = { left: 0, top: 0, right: 0, bottom: 0 };
    const configs: CoordinateMappingConfig[] = [
      makeConfig({ mirror: true, fit: 'cover', videoWidth: 1280, videoHeight: 720, canvasWidth: 800, canvasHeight: 600, activeRegion: zeroRegion }),
      makeConfig({ mirror: false, fit: 'cover', videoWidth: 1280, videoHeight: 720, canvasWidth: 800, canvasHeight: 600, activeRegion: zeroRegion }),
      makeConfig({ mirror: true, fit: 'contain', videoWidth: 640, videoHeight: 480, canvasWidth: 960, canvasHeight: 540, activeRegion: zeroRegion }),
      makeConfig({ mirror: false, fit: 'contain', videoWidth: 640, videoHeight: 480, canvasWidth: 960, canvasHeight: 540, activeRegion: zeroRegion }),
    ];

    const point = { x: 0.32, y: 0.68 };
    for (const cfg of configs) {
      const preview = mapLandmarkToPreview(point, cfg);
      const cursor = mapLandmarkToCursor(point, cfg);
      expect(cursor.x).toBeCloseTo(preview.x, 4);
      expect(cursor.y).toBeCloseTo(preview.y, 4);
    }
  });

  it('computes calibrated active region from four corners independently on X and Y', () => {
    const region = computeActiveRegionFromCorners(
      {
        topLeft: { x: 0.12, y: 0.08 },
        topRight: { x: 0.86, y: 0.09 },
        bottomRight: { x: 0.88, y: 0.84 },
        bottomLeft: { x: 0.1, y: 0.82 },
      },
      {
        videoWidth: 1280,
        videoHeight: 720,
        canvasWidth: 1280,
        canvasHeight: 720,
        mirror: false,
        fit: 'cover',
      },
    );

    expect(region).not.toBeNull();
    expect(region?.left).toBeCloseTo(0.1, 3);
    expect(region?.right).toBeCloseTo(0.12, 3);
    expect(region?.top).toBeCloseTo(0.08, 3);
    expect(region?.bottom).toBeCloseTo(0.16, 3);

    // Calibrated corners map directly to canvas boundaries (0..1280, 0..720).
    if (region) {
      const cfg = makeConfig({ mirror: false, activeRegion: region });
      expect(mapLandmarkToCursor({ x: 0.1, y: 0.08 }, cfg)).toEqual({ x: 0, y: 0 });
      expect(mapLandmarkToCursor({ x: 0.88, y: 0.84 }, cfg).x).toBeCloseTo(1280, 2);
      expect(mapLandmarkToCursor({ x: 0.88, y: 0.84 }, cfg).y).toBeCloseTo(720, 2);
    }

    // Collapsed calibration is rejected safely.
    const invalid = computeActiveRegionFromCorners(
      {
        topLeft: { x: 0.45, y: 0.45 },
        topRight: { x: 0.55, y: 0.45 },
        bottomRight: { x: 0.55, y: 0.55 },
        bottomLeft: { x: 0.45, y: 0.55 },
      },
      {
        videoWidth: 1280,
        videoHeight: 720,
        canvasWidth: 1280,
        canvasHeight: 720,
        mirror: false,
        fit: 'cover',
      },
    );
    expect(invalid).toBeNull();
  });
});
