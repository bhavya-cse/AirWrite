import { describe, expect, it } from 'vitest';
import { GestureStateMachine, isIndexFingerExtended } from '../gestureStateMachine';
import type { NormalizedLandmark } from '../types';

function makeHandLandmarks(indexExtended: boolean): NormalizedLandmark[] {
  const landmarks: NormalizedLandmark[] = Array.from({ length: 21 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
  }));
  // Straight index finger vs curled index finger (joint angles at 6 and 7)
  if (indexExtended) {
    landmarks[5] = { x: 0.5, y: 0.6, z: 0 };
    landmarks[6] = { x: 0.5, y: 0.5, z: 0 };
    landmarks[7] = { x: 0.5, y: 0.4, z: 0 };
    landmarks[8] = { x: 0.5, y: 0.3, z: 0 };
  } else {
    landmarks[5] = { x: 0.5, y: 0.6, z: 0 };
    landmarks[6] = { x: 0.5, y: 0.5, z: 0 };
    landmarks[7] = { x: 0.6, y: 0.55, z: 0 };
    landmarks[8] = { x: 0.55, y: 0.62, z: 0 };
  }
  return landmarks;
}

describe('GestureStateMachine', () => {
  it('detects extended vs curled index finger from joint angles', () => {
    expect(isIndexFingerExtended(makeHandLandmarks(true))).toBe(true);
    expect(isIndexFingerExtended(makeHandLandmarks(false))).toBe(false);
  });

  it('transitions through hand_detected, pinch_started, cooldown, and pinch_ended with hysteresis', () => {
    const fsm = new GestureStateMachine({
      pinchOnThreshold: 0.3,
      pinchOffThreshold: 0.45,
      pinchConfirmFrames: 3,
      releaseConfirmFrames: 2,
      cooldownMs: 120,
      handLossGraceMs: 150,
    });
    const hand = makeHandLandmarks(true);

    // Frame 1: hand appears, not pinching
    const f1 = fsm.update({
      detected: true,
      landmarks: hand,
      handedness: 'Right',
      pinchRatio: 0.7,
      cursor: { x: 100, y: 100 },
      timestampMs: 0,
    });
    expect(f1.state).toBe('INDEX_EXTENDED');
    expect(f1.events.map((e) => e.type)).toContain('hand_detected');

    // Pinch onset requires 3 consecutive frames below 0.30
    const p1 = fsm.update({
      detected: true,
      landmarks: hand,
      handedness: 'Right',
      pinchRatio: 0.25,
      cursor: { x: 100, y: 100 },
      timestampMs: 33,
    });
    const p2 = fsm.update({
      detected: true,
      landmarks: hand,
      handedness: 'Right',
      pinchRatio: 0.24,
      cursor: { x: 100, y: 100 },
      timestampMs: 66,
    });
    expect(p1.state).toBe('PINCH_PENDING');
    expect(p2.state).toBe('PINCH_PENDING');

    const p3 = fsm.update({
      detected: true,
      landmarks: hand,
      handedness: 'Right',
      pinchRatio: 0.22,
      cursor: { x: 100, y: 100 },
      timestampMs: 99,
    });
    expect(p3.state).toBe('PINCHING');
    expect(p3.events.map((e) => e.type)).toContain('pinch_started');

    // Hysteresis zone (0.35 between 0.30 and 0.45) keeps PINCHING active
    const mid = fsm.update({
      detected: true,
      landmarks: hand,
      handedness: 'Right',
      pinchRatio: 0.38,
      cursor: { x: 110, y: 110 },
      timestampMs: 132,
    });
    expect(mid.state).toBe('PINCHING');

    // Release requires 2 frames above 0.45
    const r1 = fsm.update({
      detected: true,
      landmarks: hand,
      handedness: 'Right',
      pinchRatio: 0.52,
      cursor: { x: 120, y: 120 },
      timestampMs: 165,
    });
    expect(r1.state).toBe('PINCHING');

    const r2 = fsm.update({
      detected: true,
      landmarks: hand,
      handedness: 'Right',
      pinchRatio: 0.55,
      cursor: { x: 120, y: 120 },
      timestampMs: 198,
    });
    expect(r2.state).toBe('COOLDOWN');
    expect(r2.events.map((e) => e.type)).toContain('pinch_ended');

    // After cooldown window expires, returns to INDEX_EXTENDED
    const afterCooldown = fsm.update({
      detected: true,
      landmarks: hand,
      handedness: 'Right',
      pinchRatio: 0.65,
      cursor: { x: 120, y: 120 },
      timestampMs: 350,
    });
    expect(afterCooldown.state).toBe('INDEX_EXTENDED');
  });

  it('tolerates brief hand dropouts and ends pinch after grace window expires', () => {
    const fsm = new GestureStateMachine({
      pinchOnThreshold: 0.3,
      pinchOffThreshold: 0.45,
      pinchConfirmFrames: 1,
      releaseConfirmFrames: 1,
      cooldownMs: 100,
      handLossGraceMs: 150,
    });
    const hand = makeHandLandmarks(true);

    fsm.update({
      detected: true,
      landmarks: hand,
      handedness: 'Left',
      pinchRatio: 0.2,
      cursor: { x: 50, y: 50 },
      timestampMs: 1000,
    });
    expect(fsm.getState()).toBe('PINCHING');

    // Brief 80 ms dropout stays PINCHING
    const brief = fsm.update({
      detected: false,
      landmarks: [],
      handedness: 'Unknown',
      pinchRatio: null,
      cursor: null,
      timestampMs: 1080,
    });
    expect(brief.state).toBe('PINCHING');
    expect(brief.events).toHaveLength(0);

    // Beyond 150 ms emits pinch_ended and hand_lost
    const lost = fsm.update({
      detected: false,
      landmarks: [],
      handedness: 'Unknown',
      pinchRatio: null,
      cursor: null,
      timestampMs: 1200,
    });
    expect(lost.state).toBe('NO_HAND');
    expect(lost.events.map((e) => e.type)).toContain('pinch_ended');
    expect(lost.events.map((e) => e.type)).toContain('hand_lost');

    const resetEvt = fsm.reset(1300);
    expect(resetEvt.type).toBe('tracking_reset');
  });
});
