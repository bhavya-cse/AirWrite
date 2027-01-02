import { describe, expect, it } from 'vitest';
import { computePinchDistance, computePinchRatio } from '../coordinateMapper';
import { GestureStateMachine } from '../gestureStateMachine';
import { smoothStrokePoints } from '../landmarkRenderer';
import { StrokeRecorder, type StrokeStyleOptions } from '../strokeRecorder';
import { DEFAULT_GESTURE_CONFIG, type NormalizedLandmark } from '../types';

function makeHand(thumbX: number, indexX: number, indexY = 0.3): NormalizedLandmark[] {
  const landmarks: NormalizedLandmark[] = Array.from({ length: 21 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
  }));
  // Wrist (0) to middle MCP (9): palm height 0.20 in y
  landmarks[0] = { x: 0.5, y: 0.7, z: 0 };
  landmarks[9] = { x: 0.5, y: 0.5, z: 0 };
  // Straight index finger joints
  landmarks[5] = { x: indexX, y: indexY + 0.3, z: 0 };
  landmarks[6] = { x: indexX, y: indexY + 0.2, z: 0 };
  landmarks[7] = { x: indexX, y: indexY + 0.1, z: 0 };
  landmarks[8] = { x: indexX, y: indexY, z: 0 };
  landmarks[4] = { x: thumbX, y: indexY, z: 0 };
  return landmarks;
}

const PEN_CHALK: StrokeStyleOptions = {
  tool: 'pen',
  color: '#F2F3EC',
  brushSize: 4,
  eraserSize: 28,
};

const PEN_TERRACOTTA: StrokeStyleOptions = {
  tool: 'pen',
  color: '#9A3B2E',
  brushSize: 8,
  eraserSize: 28,
};

const ERASER_24: StrokeStyleOptions = {
  tool: 'eraser',
  color: '#9A3B2E',
  brushSize: 8,
  eraserSize: 24,
};

describe('StrokeRecorder + colour + partial eraser pipeline', () => {
  const frameW = 1280;
  const frameH = 720;
  const stageW = 800;
  const stageH = 450;

  it('computes raw normalized pinch distance between thumb tip (4) and index tip (8)', () => {
    const hand = makeHand(0.45, 0.5, 0.4);
    expect(computePinchDistance(hand)).toBeCloseTo(0.05, 5);
  });

  it('preserves each stroke colour, width, tool, and id when active style changes', () => {
    const fsm = new GestureStateMachine(DEFAULT_GESTURE_CONFIG);
    const recorder = new StrokeRecorder();

    const step = (
      thumbX: number,
      indexX: number,
      indexY: number,
      ts: number,
      style: StrokeStyleOptions,
    ) => {
      const landmarks = makeHand(thumbX, indexX, indexY);
      const ratio = computePinchRatio(landmarks, frameW, frameH);
      const cursor = { x: indexX * stageW, y: indexY * stageH };
      const out = fsm.update({
        detected: true,
        landmarks,
        handedness: 'Right',
        pinchRatio: ratio,
        cursor,
        timestampMs: ts,
      });
      recorder.update({
        gestureState: out.state,
        events: out.events,
        normPoint: { x: indexX, y: indexY },
        stageWidth: stageW,
        stageHeight: stageH,
        timestampMs: ts,
        style,
      });
    };

    // Moving hand with open fingers never draws.
    step(0.2, 0.3, 0.3, 0, PEN_CHALK);
    step(0.2, 0.5, 0.4, 33, PEN_CHALK);
    expect(recorder.isDrawing()).toBe(false);
    expect(recorder.getCompletedCount()).toBe(0);

    // Stroke 1 in Chalk (4px) — pinchConfirmFrames = 3, releaseConfirmFrames = 3
    step(0.49, 0.5, 0.4, 66, PEN_CHALK);
    step(0.49, 0.5, 0.4, 99, PEN_CHALK);
    step(0.49, 0.5, 0.4, 132, PEN_CHALK);
    step(0.54, 0.55, 0.42, 165, PEN_CHALK);
    step(0.61, 0.62, 0.48, 198, PEN_CHALK);
    step(0.4, 0.65, 0.5, 231, PEN_CHALK);
    step(0.4, 0.68, 0.5, 264, PEN_CHALK);
    step(0.4, 0.68, 0.5, 297, PEN_CHALK);
    expect(recorder.getCompletedCount()).toBe(1);

    // Switch to Terracotta (8px) — first stroke must retain Chalk & 4px
    step(0.2, 0.8, 0.2, 500, PEN_TERRACOTTA);
    step(0.29, 0.3, 0.6, 533, PEN_TERRACOTTA);
    step(0.29, 0.3, 0.6, 566, PEN_TERRACOTTA);
    step(0.29, 0.3, 0.6, 599, PEN_TERRACOTTA);
    step(0.39, 0.4, 0.65, 632, PEN_TERRACOTTA);
    step(0.2, 0.4, 0.65, 665, PEN_TERRACOTTA);
    step(0.2, 0.4, 0.65, 698, PEN_TERRACOTTA);
    step(0.2, 0.4, 0.65, 731, PEN_TERRACOTTA);

    const strokes = recorder.getCompletedStrokes();
    expect(strokes).toHaveLength(2);
    expect(strokes[0]?.color).toBe('#F2F3EC');
    expect(strokes[0]?.width).toBe(4);
    expect(strokes[0]?.tool).toBe('pen');
    expect(strokes[1]?.color).toBe('#9A3B2E');
    expect(strokes[1]?.width).toBe(8);
    expect(strokes[1]?.tool).toBe('pen');
    expect(strokes[0]?.id).not.toBe(strokes[1]?.id);
  });

  it('partially erases only touched portions of strokes and supports undo', () => {
    const recorder = new StrokeRecorder();

    // Horizontal line across y = 0.5 from x = 0.1 to x = 0.9
    recorder.beginPointer({ x: 0.1, y: 0.5 }, stageW, stageH, 0, PEN_CHALK);
    for (let i = 2; i <= 9; i += 1) {
      recorder.movePointer({ x: i * 0.1, y: 0.5 }, stageW, stageH, i * 16, PEN_CHALK);
    }
    recorder.endPointer();

    // Second untouched line at y = 0.2
    recorder.beginPointer({ x: 0.1, y: 0.2 }, stageW, stageH, 200, PEN_TERRACOTTA);
    recorder.movePointer({ x: 0.5, y: 0.2 }, stageW, stageH, 232, PEN_TERRACOTTA);
    recorder.endPointer();

    expect(recorder.getCompletedCount()).toBe(2);

    // Erase the middle of line 1 at (0.5, 0.5) using mouse/eraser tool
    recorder.beginPointer({ x: 0.5, y: 0.5 }, stageW, stageH, 300, ERASER_24);
    recorder.endPointer();

    const afterErase = recorder.getCompletedStrokes();
    // Line 1 splits into left + right segments; line 2 stays completely intact
    expect(afterErase).toHaveLength(3);
    expect(afterErase[0]?.color).toBe('#F2F3EC');
    expect(afterErase[1]?.color).toBe('#F2F3EC');
    expect(afterErase[2]?.color).toBe('#9A3B2E');
    expect(afterErase[2]?.points).toHaveLength(2);

    // Undo restores the erased portion cleanly
    expect(recorder.undo()).toBe(true);
    expect(recorder.getCompletedCount()).toBe(2);

    // Clear is also undoable
    recorder.clear();
    expect(recorder.getCompletedCount()).toBe(0);
    expect(recorder.undo()).toBe(true);
    expect(recorder.getCompletedCount()).toBe(2);
  });

  it('commits active stroke safely on hand loss and never connects to reappearance point', () => {
    const fsm = new GestureStateMachine({
      ...DEFAULT_GESTURE_CONFIG,
      pinchConfirmFrames: 1,
      handLossGraceMs: 100,
    });
    const recorder = new StrokeRecorder();

    const feed = (detected: boolean, x: number, y: number, ts: number) => {
      const landmarks = detected ? makeHand(x, x + 0.005, y) : [];
      const out = fsm.update({
        detected,
        landmarks,
        handedness: 'Left',
        pinchRatio: detected ? 0.1 : null,
        cursor: detected ? { x: x * stageW, y: y * stageH } : null,
        timestampMs: ts,
      });
      recorder.update({
        gestureState: out.state,
        events: out.events,
        normPoint: detected ? { x, y } : null,
        stageWidth: stageW,
        stageHeight: stageH,
        timestampMs: ts,
        style: PEN_CHALK,
      });
    };

    feed(true, 0.2, 0.2, 0);
    feed(true, 0.25, 0.25, 33);
    expect(recorder.isDrawing()).toBe(true);

    // Disappear past grace window.
    feed(false, 0, 0, 300);
    expect(recorder.isDrawing()).toBe(false);
    expect(recorder.getCompletedCount()).toBe(1);
    const firstStroke = recorder.getCompletedStrokes()[0];
    expect(firstStroke?.points[firstStroke.points.length - 1]?.x).toBeCloseTo(0.25, 4);

    // Reappear far away — starts a brand new stroke, never connects to (0.25, 0.25).
    feed(true, 0.85, 0.85, 500);
    expect(recorder.isDrawing()).toBe(true);
    expect(recorder.getActiveStroke()?.points[0]?.x).toBeCloseTo(0.85, 4);
  });

  it('ignores stationary micro-jitter below dead zone, rejects implausible jumps, and suppresses release hooks', () => {
    const recorder = new StrokeRecorder();

    // Start stroke at (0.5, 0.5) on 800x450 stage
    recorder.update({
      gestureState: 'PINCHING',
      events: [{ type: 'pinch_started', timestampMs: 0, ratio: 0.2, cursor: { x: 400, y: 225 } }],
      normPoint: { x: 0.5, y: 0.5 },
      stageWidth: stageW,
      stageHeight: stageH,
      timestampMs: 0,
      minPointDistancePx: 5,
      style: PEN_CHALK,
    });

    // Tiny stationary jitters (~2-3 px) should NOT append extra points or blobs.
    recorder.update({
      gestureState: 'PINCHING',
      events: [],
      normPoint: { x: 0.502, y: 0.503 },
      stageWidth: stageW,
      stageHeight: stageH,
      timestampMs: 33,
      minPointDistancePx: 5,
      style: PEN_CHALK,
    });
    recorder.update({
      gestureState: 'PINCHING',
      events: [],
      normPoint: { x: 0.498, y: 0.497 },
      stageWidth: stageW,
      stageHeight: stageH,
      timestampMs: 66,
      minPointDistancePx: 5,
      style: PEN_CHALK,
    });
    expect(recorder.getActiveStroke()?.points).toHaveLength(1);

    // Legitimate intentional movement past anchor lock (> 13 px) records normally.
    recorder.update({
      gestureState: 'PINCHING',
      events: [],
      normPoint: { x: 0.53, y: 0.5 },
      stageWidth: stageW,
      stageHeight: stageH,
      timestampMs: 99,
      minPointDistancePx: 6,
      style: PEN_CHALK,
    });
    expect(recorder.getActiveStroke()?.points).toHaveLength(2);

    // Single-frame implausible jump across entire screen (> 30% diagonal) is ignored.
    recorder.update({
      gestureState: 'PINCHING',
      events: [],
      normPoint: { x: 0.95, y: 0.95 },
      stageWidth: stageW,
      stageHeight: stageH,
      timestampMs: 132,
      minPointDistancePx: 6,
      style: PEN_CHALK,
    });
    expect(recorder.getActiveStroke()?.points).toHaveLength(2);

    // While finger is opening past pinchOffThreshold (suppressAppend=true), no hook tail is added.
    recorder.update({
      gestureState: 'PINCHING',
      events: [],
      normPoint: { x: 0.56, y: 0.54 },
      stageWidth: stageW,
      stageHeight: stageH,
      timestampMs: 165,
      minPointDistancePx: 6,
      suppressAppend: true,
      style: PEN_CHALK,
    });
    expect(recorder.getActiveStroke()?.points).toHaveLength(2);
  });

  it('keeps a 5-second stationary pinch with +-8px tremor as 1 single point and 1 stroke', () => {
    const recorder = new StrokeRecorder();

    recorder.update({
      gestureState: 'PINCHING',
      events: [{ type: 'pinch_started', timestampMs: 0, ratio: 0.2, cursor: { x: 400, y: 225 } }],
      normPoint: { x: 0.5, y: 0.5 },
      stageWidth: stageW,
      stageHeight: stageH,
      timestampMs: 0,
      minPointDistancePx: 6,
      style: PEN_CHALK,
    });

    // Simulate 150 frames (5 seconds at 30 FPS) of +-8 px mid-air tremor.
    for (let frame = 1; frame <= 150; frame += 1) {
      const jitterX = Math.sin(frame * 1.7) * (8 / stageW);
      const jitterY = Math.cos(frame * 2.3) * (8 / stageH);
      recorder.update({
        gestureState: 'PINCHING',
        events: [],
        normPoint: { x: 0.5 + jitterX, y: 0.5 + jitterY },
        stageWidth: stageW,
        stageHeight: stageH,
        timestampMs: frame * 33,
        minPointDistancePx: 6,
        style: PEN_CHALK,
      });
    }

    // Must stay at exactly 1 anchor point and 0 extra strokes.
    expect(recorder.getActiveStroke()?.points).toHaveLength(1);
    expect(recorder.getCompletedCount()).toBe(0);

    // Deliberate movement past lock radius (~24 px) immediately resumes smooth drawing.
    recorder.update({
      gestureState: 'PINCHING',
      events: [],
      normPoint: { x: 0.53, y: 0.5 },
      stageWidth: stageW,
      stageHeight: stageH,
      timestampMs: 5000,
      minPointDistancePx: 6,
      style: PEN_CHALK,
    });
    expect(recorder.getActiveStroke()?.points).toHaveLength(2);

    // Pause > 180 ms and jitter +-8 px again: stationary lock re-engages, adding 0 extra points.
    recorder.update({
      gestureState: 'PINCHING',
      events: [],
      normPoint: { x: 0.53 + 8 / stageW, y: 0.5 },
      stageWidth: stageW,
      stageHeight: stageH,
      timestampMs: 5300,
      minPointDistancePx: 6,
      style: PEN_CHALK,
    });
    expect(recorder.getActiveStroke()?.points).toHaveLength(2);
  });

  it('smooths noisy interior points while locking stroke endpoints', () => {
    const noisy = [
      { x: 0.1, y: 0.5 },
      { x: 0.2, y: 0.56 },
      { x: 0.3, y: 0.44 },
      { x: 0.4, y: 0.5 },
    ];
    const smoothed = smoothStrokePoints(noisy, 0.8);
    expect(smoothed).toHaveLength(noisy.length);
    // Endpoints stay locked identically
    expect(smoothed[0]).toEqual(noisy[0]);
    expect(smoothed[3]).toEqual(noisy[3]);
    // Interior peaks move closer to centerline (y = 0.5)
    expect(Math.abs((smoothed[1]?.y ?? 0) - 0.5)).toBeLessThan(Math.abs(0.56 - 0.5));
    expect(Math.abs((smoothed[2]?.y ?? 0) - 0.5)).toBeLessThan(Math.abs(0.44 - 0.5));
  });
});
