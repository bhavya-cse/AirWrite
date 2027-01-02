import { describe, expect, it } from 'vitest';
import { StrokeRecorder } from '../strokeRecorder';
import {
  TouchlessModeController,
  computePalmCenter,
  formatTouchlessMode,
  getPalmEraserDiameter,
  isOpenPalm,
  isTwoFingerGesture,
} from '../touchlessMode';
import type { NormalizedLandmark } from '../types';

function makeOpenPalmHand(noisyZ = false): NormalizedLandmark[] {
  const z = (val: number) => (noisyZ ? val : 0);
  const lm: NormalizedLandmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  lm[0] = { x: 0.5, y: 0.85, z: 0 };
  // Thumb extended & abducted left (with noisy monocular z when noisyZ=true)
  lm[1] = { x: 0.44, y: 0.78, z: z(0.02) };
  lm[2] = { x: 0.38, y: 0.71, z: z(-0.08) };
  lm[3] = { x: 0.32, y: 0.64, z: z(0.11) };
  lm[4] = { x: 0.26, y: 0.57, z: z(-0.14) };
  // Index extended
  lm[5] = { x: 0.43, y: 0.62, z: z(0.02) };
  lm[6] = { x: 0.43, y: 0.51, z: z(-0.09) };
  lm[7] = { x: 0.43, y: 0.4, z: z(0.12) };
  lm[8] = { x: 0.43, y: 0.29, z: z(-0.15) };
  // Middle extended
  lm[9] = { x: 0.5, y: 0.6, z: z(0.01) };
  lm[10] = { x: 0.5, y: 0.48, z: z(-0.1) };
  lm[11] = { x: 0.5, y: 0.36, z: z(0.11) };
  lm[12] = { x: 0.5, y: 0.24, z: z(-0.13) };
  // Ring extended (with natural slight inward bend + noisy z)
  lm[13] = { x: 0.57, y: 0.62, z: z(0.03) };
  lm[14] = { x: 0.58, y: 0.51, z: z(-0.12) };
  lm[15] = { x: 0.57, y: 0.4, z: z(0.14) };
  lm[16] = { x: 0.56, y: 0.29, z: z(-0.16) };
  // Pinky extended (with natural slight inward bend + noisy z)
  lm[17] = { x: 0.64, y: 0.66, z: z(0.02) };
  lm[18] = { x: 0.65, y: 0.56, z: z(-0.11) };
  lm[19] = { x: 0.64, y: 0.46, z: z(0.12) };
  lm[20] = { x: 0.63, y: 0.36, z: z(-0.15) };
  return lm;
}

function makeTwoFingerHand(noisyZ = false): NormalizedLandmark[] {
  const lm = makeOpenPalmHand(noisyZ);
  // Spread index left & middle right
  lm[7] = { x: 0.41, y: 0.4, z: lm[7]?.z ?? 0 };
  lm[8] = { x: 0.39, y: 0.29, z: lm[8]?.z ?? 0 };
  lm[11] = { x: 0.52, y: 0.36, z: lm[11]?.z ?? 0 };
  lm[12] = { x: 0.54, y: 0.24, z: lm[12]?.z ?? 0 };
  // Fold ring & pinky clearly toward wrist
  lm[15] = { x: 0.58, y: 0.57, z: lm[15]?.z ?? 0 };
  lm[16] = { x: 0.57, y: 0.69, z: lm[16]?.z ?? 0 };
  lm[19] = { x: 0.65, y: 0.61, z: lm[19]?.z ?? 0 };
  lm[20] = { x: 0.64, y: 0.72, z: lm[20]?.z ?? 0 };
  return lm;
}

function makeIndexPointingHand(): NormalizedLandmark[] {
  const lm = makeTwoFingerHand();
  // Fold middle too
  lm[11] = { x: 0.51, y: 0.56, z: 0 };
  lm[12] = { x: 0.5, y: 0.69, z: 0 };
  return lm;
}

describe('TouchlessModeController (V-gesture palette + pinch/dwell + 2D palm eraser)', () => {
  it('detects open palm and V gesture reliably even with noisy MediaPipe z-depth values', () => {
    const openNoisy = makeOpenPalmHand(true);
    const vNoisy = makeTwoFingerHand(true);
    const pointing = makeIndexPointingHand();

    expect(isOpenPalm(openNoisy, 0.9)).toBe(true);
    expect(isOpenPalm(vNoisy, 0.9)).toBe(false);
    expect(isOpenPalm(pointing, 0.9)).toBe(false);

    expect(isTwoFingerGesture(vNoisy, 0.9)).toBe(true);
    expect(isTwoFingerGesture(openNoisy, 0.9)).toBe(false);
    expect(isTwoFingerGesture(pointing, 0.9)).toBe(false);
  });

  it('triggers V gesture once, prevents palm erase during V, and requires neutral return before re-triggering', () => {
    const ctrl = new TouchlessModeController({
      openPalmConfirmFrames: 4,
      openPalmReleaseFrames: 4,
      twoFingerConfirmFrames: 4,
      palettePinchHoldMs: 600,
    });
    const vHand = makeTwoFingerHand(true);
    const pointing = makeIndexPointingHand();

    // 3 frames is below confirm threshold.
    for (let i = 0; i < 3; i += 1) {
      const out = ctrl.update({
        detected: true,
        landmarks: vHand,
        pinchRatio: 0.9,
        gestureState: 'INDEX_EXTENDED',
        gestureEvents: [],
        hoveredSwatchHex: null,
        cursorSpeedPx: 0,
        timestampMs: i * 33,
      });
      expect(out.paletteOpen).toBe(false);
      expect(out.eraseActive).toBe(false);
    }

    // 4th frame triggers TWO_FINGER_GESTURE and opens floating palette.
    const opened = ctrl.update({
      detected: true,
      landmarks: vHand,
      pinchRatio: 0.9,
      gestureState: 'INDEX_EXTENDED',
      gestureEvents: [],
      hoveredSwatchHex: null,
      cursorSpeedPx: 0,
      timestampMs: 132,
    });
    expect(opened.mode).toBe('TWO_FINGER_GESTURE');
    expect(opened.paletteOpen).toBe(true);
    expect(opened.eraseActive).toBe(false);
    expect(opened.suppressCanvasDraw).toBe(true);

    // Dismiss palette while STILL holding V gesture — latch prevents immediate reopen.
    ctrl.setPaletteOpen(false);
    for (let i = 0; i < 6; i += 1) {
      const held = ctrl.update({
        detected: true,
        landmarks: vHand,
        pinchRatio: 0.9,
        gestureState: 'INDEX_EXTENDED',
        gestureEvents: [],
        hoveredSwatchHex: null,
        cursorSpeedPx: 0,
        timestampMs: 200 + i * 33,
      });
      expect(held.paletteOpen).toBe(false);
    }

    // Return to neutral pointing hand (2 frames), then fresh V gesture opens again.
    ctrl.update({
      detected: true,
      landmarks: pointing,
      pinchRatio: 0.9,
      gestureState: 'INDEX_EXTENDED',
      gestureEvents: [],
      hoveredSwatchHex: null,
      cursorSpeedPx: 0,
      timestampMs: 450,
    });
    ctrl.update({
      detected: true,
      landmarks: pointing,
      pinchRatio: 0.9,
      gestureState: 'INDEX_EXTENDED',
      gestureEvents: [],
      hoveredSwatchHex: null,
      cursorSpeedPx: 0,
      timestampMs: 483,
    });

    let reopened = opened;
    for (let i = 0; i < 4; i += 1) {
      reopened = ctrl.update({
        detected: true,
        landmarks: vHand,
        pinchRatio: 0.9,
        gestureState: 'INDEX_EXTENDED',
        gestureEvents: [],
        hoveredSwatchHex: null,
        cursorSpeedPx: 0,
        timestampMs: 520 + i * 33,
      });
    }
    expect(reopened.paletteOpen).toBe(true);
  });

  it('activates OPEN_PALM_ERASING and actually erases touched stroke data in StrokeRecorder', () => {
    const ctrl = new TouchlessModeController();
    const recorder = new StrokeRecorder();
    const open = makeOpenPalmHand(true);
    const stageW = 800;
    const stageH = 450;

    // Draw a horizontal stroke passing right across the palm center (y ≈ 0.67).
    const palm = computePalmCenter(open);
    expect(palm).not.toBeNull();
    const cy = palm?.y ?? 0.67;

    recorder.beginPointer(
      { x: 0.2, y: cy },
      stageW,
      stageH,
      0,
      { tool: 'pen', color: '#2D5D8A', brushSize: 4, eraserSize: 28 },
    );
    recorder.movePointer(
      { x: 0.8, y: cy },
      stageW,
      stageH,
      32,
      { tool: 'pen', color: '#2D5D8A', brushSize: 4, eraserSize: 28 },
    );
    recorder.endPointer();
    expect(recorder.getCompletedCount()).toBe(1);

    // 4 consecutive open-palm frames enter OPEN_PALM_ERASING.
    let out = ctrl.update({
      detected: true,
      landmarks: open,
      pinchRatio: 0.9,
      gestureState: 'INDEX_EXTENDED',
      gestureEvents: [],
      hoveredSwatchHex: null,
      cursorSpeedPx: 0,
      timestampMs: 100,
    });
    for (let i = 1; i < 4; i += 1) {
      out = ctrl.update({
        detected: true,
        landmarks: open,
        pinchRatio: 0.9,
        gestureState: 'INDEX_EXTENDED',
        gestureEvents: [],
        hoveredSwatchHex: null,
        cursorSpeedPx: 0,
        timestampMs: 100 + i * 33,
      });
    }
    expect(out.mode).toBe('OPEN_PALM_ERASING');
    expect(out.eraseActive).toBe(true);
    expect(formatTouchlessMode(out.mode, false, false)).toBe('ERASING');

    // Moving the open palm eraser over the stroke MUST genuinely modify the stored stroke data.
    const erased = recorder.eraseSegment(
      { x: (palm?.x ?? 0.5) - 0.15, y: cy - 0.2 },
      { x: (palm?.x ?? 0.5) + 0.15, y: cy + 0.2 },
      stageW,
      stageH,
      getPalmEraserDiameter(28),
    );
    expect(erased).toBe(true);
    expect(recorder.getCompletedCount()).toBeGreaterThanOrEqual(2);
    // Original colour is preserved on surviving stroke segments!
    for (const piece of recorder.getCompletedStrokes()) {
      expect(piece.color).toBe('#2D5D8A');
    }

    // Undo and Redo must cleanly restore and reapply the palm erase!
    expect(recorder.canUndo()).toBe(true);
    expect(recorder.undo()).toBe(true);
    expect(recorder.getCompletedCount()).toBe(1);
    expect(recorder.canRedo()).toBe(true);
    expect(recorder.redo()).toBe(true);
    expect(recorder.getCompletedCount()).toBeGreaterThanOrEqual(2);
  });

  it('only highlights on hover and requires a continuous 1-second pinch hold to confirm colour selection', () => {
    const ctrl = new TouchlessModeController({
      openPalmConfirmFrames: 4,
      openPalmReleaseFrames: 4,
      twoFingerConfirmFrames: 4,
      palettePinchHoldMs: 600,
    });
    const pointing = makeIndexPointingHand();
    ctrl.setPaletteOpen(true);

    // Hovering for 5 seconds WITHOUT pinching must NEVER select or dismiss the palette.
    const hover = ctrl.update({
      detected: true,
      landmarks: pointing,
      pinchRatio: 0.8,
      gestureState: 'INDEX_EXTENDED',
      gestureEvents: [],
      hoveredSwatchHex: '#B83B32',
      cursorSpeedPx: 0,
      timestampMs: 5000,
    });
    expect(hover.paletteOpen).toBe(true);
    expect(hover.dwellProgress).toBe(0);
    expect(hover.selectedSwatchHex).toBeNull();
    expect(hover.suppressCanvasDraw).toBe(true);

    // Pinch starts at t = 5100 -> progress begins at 0.
    const start = ctrl.update({
      detected: true,
      landmarks: pointing,
      pinchRatio: 0.2,
      gestureState: 'PINCHING',
      gestureEvents: [
        { type: 'pinch_started', timestampMs: 5100, ratio: 0.2, cursor: { x: 400, y: 120 } },
      ],
      hoveredSwatchHex: '#B83B32',
      cursorSpeedPx: 0,
      timestampMs: 5100,
    });
    expect(start.mode).toBe('PINCH_SELECTING_COLOUR');
    expect(start.paletteOpen).toBe(true);
    expect(start.dwellProgress).toBe(0);
    expect(start.selectedSwatchHex).toBeNull();
    expect(start.suppressCanvasDraw).toBe(true);

    // Halfway through (300 ms held) -> ring at 50%, still not confirmed.
    const mid = ctrl.update({
      detected: true,
      landmarks: pointing,
      pinchRatio: 0.2,
      gestureState: 'PINCHING',
      gestureEvents: [],
      hoveredSwatchHex: '#B83B32',
      cursorSpeedPx: 0,
      timestampMs: 5400,
    });
    expect(mid.dwellProgress).toBeCloseTo(0.5, 2);
    expect(mid.paletteOpen).toBe(true);
    expect(mid.selectedSwatchHex).toBeNull();

    // Moving to a different swatch resets progress immediately.
    const moved = ctrl.update({
      detected: true,
      landmarks: pointing,
      pinchRatio: 0.2,
      gestureState: 'PINCHING',
      gestureEvents: [],
      hoveredSwatchHex: '#2D5D8A',
      cursorSpeedPx: 10,
      timestampMs: 5500,
    });
    expect(moved.dwellProgress).toBe(0);
    expect(moved.selectedSwatchHex).toBeNull();

    // Releasing pinch early cancels selection and resets progress.
    const released = ctrl.update({
      detected: true,
      landmarks: pointing,
      pinchRatio: 0.8,
      gestureState: 'INDEX_EXTENDED',
      gestureEvents: [
        { type: 'pinch_ended', timestampMs: 5700, ratio: 0.8, cursor: { x: 400, y: 120 } },
      ],
      hoveredSwatchHex: '#2D5D8A',
      cursorSpeedPx: 0,
      timestampMs: 5700,
    });
    expect(released.paletteOpen).toBe(true);
    expect(released.dwellProgress).toBe(0);
    expect(released.selectedSwatchHex).toBeNull();

    // Fresh deliberate pinch held full 600 ms confirms selection, closes palette, and blocks drawing until release.
    ctrl.update({
      detected: true,
      landmarks: pointing,
      pinchRatio: 0.2,
      gestureState: 'PINCHING',
      gestureEvents: [
        { type: 'pinch_started', timestampMs: 6000, ratio: 0.2, cursor: { x: 400, y: 120 } },
      ],
      hoveredSwatchHex: '#2D5D8A',
      cursorSpeedPx: 0,
      timestampMs: 6000,
    });
    const confirmed = ctrl.update({
      detected: true,
      landmarks: pointing,
      pinchRatio: 0.2,
      gestureState: 'PINCHING',
      gestureEvents: [],
      hoveredSwatchHex: '#2D5D8A',
      cursorSpeedPx: 0,
      timestampMs: 6600,
    });
    expect(confirmed.selectedSwatchHex).toBe('#2D5D8A');
    expect(confirmed.paletteOpen).toBe(false);
    expect(confirmed.mode).toBe('PINCH_SELECTING_COLOUR');
    expect(confirmed.suppressCanvasDraw).toBe(true);
    expect(formatTouchlessMode(confirmed.mode, false, false)).toBe('COLOUR SELECTION');

    // Still pinched tightly after moving off swatch — stays locked, zero canvas draw!
    const stillPinched = ctrl.update({
      detected: true,
      landmarks: pointing,
      pinchRatio: 0.2,
      gestureState: 'PINCHING',
      gestureEvents: [],
      hoveredSwatchHex: null,
      cursorSpeedPx: 10,
      timestampMs: 6700,
    });
    expect(stillPinched.mode).toBe('PINCH_SELECTING_COLOUR');
    expect(stillPinched.suppressCanvasDraw).toBe(true);

    // Slight natural thumb-index separation (0.42, NO wide open palm required) exits lock into READY_TO_DRAW!
    ctrl.update({
      detected: true,
      landmarks: pointing,
      pinchRatio: 0.42,
      gestureState: 'PINCHING',
      gestureEvents: [],
      hoveredSwatchHex: null,
      cursorSpeedPx: 2,
      timestampMs: 6750,
    });
    const ready = ctrl.update({
      detected: true,
      landmarks: pointing,
      pinchRatio: 0.42,
      gestureState: 'PINCHING',
      gestureEvents: [],
      hoveredSwatchHex: null,
      cursorSpeedPx: 2,
      timestampMs: 6783,
    });
    expect(ready.mode).toBe('READY_TO_DRAW');
    expect(ready.resetGestureFsm).toBe(true);

    // Immediately accepts the very next fresh pinch to draw in the newly selected colour!
    const draw = ctrl.update({
      detected: true,
      landmarks: pointing,
      pinchRatio: 0.2,
      gestureState: 'PINCHING',
      gestureEvents: [
        { type: 'pinch_started', timestampMs: 6900, ratio: 0.2, cursor: { x: 400, y: 250 } },
      ],
      hoveredSwatchHex: null,
      cursorSpeedPx: 2,
      timestampMs: 6900,
    });
    expect(draw.mode).toBe('PINCH_DRAWING');
    expect(draw.suppressCanvasDraw).toBe(false);
  });
});
