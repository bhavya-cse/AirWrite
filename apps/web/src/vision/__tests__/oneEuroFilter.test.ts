import { describe, expect, it } from 'vitest';
import { OneEuroFilter1D, OneEuroFilter2D } from '../oneEuroFilter';
import { SMOOTHING_PRESETS } from '../types';

describe('OneEuroFilter', () => {
  it('reduces jitter when signal oscillates around a stationary position', () => {
    const filter = new OneEuroFilter1D(SMOOTHING_PRESETS.balanced);
    const rawValues = [100, 104, 96, 103, 97, 104, 96, 102, 98, 103];
    const filtered: number[] = [];

    rawValues.forEach((value, idx) => {
      filtered.push(filter.filter(value, idx * 33));
    });

    const rawDeviation = Math.max(...rawValues.map((v) => Math.abs(v - 100)));
    const tail = filtered.slice(3);
    const filteredDeviation = Math.max(...tail.map((v) => Math.abs(v - 100)));

    expect(filteredDeviation).toBeLessThan(rawDeviation);
  });

  it('tracks large fast step movements more closely with responsive preset than stable', () => {
    const responsive = new OneEuroFilter1D(SMOOTHING_PRESETS.responsive);
    const stable = new OneEuroFilter1D(SMOOTHING_PRESETS.stable);

    responsive.filter(0, 0);
    stable.filter(0, 0);

    const rAfterStep = responsive.filter(500, 33);
    const sAfterStep = stable.filter(500, 33);

    expect(rAfterStep).toBeGreaterThan(sAfterStep);
  });

  it('filters X and Y independently and clears state on reset()', () => {
    const filter = new OneEuroFilter2D(SMOOTHING_PRESETS.balanced);
    const p1 = filter.filter({ x: 100, y: 200 }, 0);
    expect(p1).toEqual({ x: 100, y: 200 });

    // Only move X — Y stays locked at 200.
    const p2 = filter.filter({ x: 400, y: 200 }, 33);
    expect(p2.x).toBeGreaterThan(100);
    expect(p2.x).toBeLessThan(400);
    expect(p2.y).toBeCloseTo(200, 5);

    // After reset(), next sample initializes immediately with no pull toward previous coords.
    filter.reset();
    const p3 = filter.filter({ x: 900, y: 50 }, 500);
    expect(p3).toEqual({ x: 900, y: 50 });
  });

  it('does not freeze on tiny positive dt increments', () => {
    const filter = new OneEuroFilter1D(SMOOTHING_PRESETS.balanced);
    expect(filter.filter(0, 1000)).toBe(0);

    // Simulate fallback timestamp increments of 0.01 ms from worker monotonicity guard.
    let value = 0;
    for (let i = 1; i <= 40; i += 1) {
      value = filter.filter(500, 1000 + i * 0.01);
    }

    expect(value).toBeGreaterThan(250);
  });

  it('resets automatically after large time gaps and ignores duplicate or non-finite inputs', () => {
    const filter = new OneEuroFilter1D(SMOOTHING_PRESETS.balanced);
    expect(filter.filter(100, 0)).toBe(100);

    // Duplicate timestamp should keep previous value safely without crashing.
    expect(filter.filter(300, 0)).toBe(100);

    // Non-finite value falls back to last valid output.
    expect(filter.filter(Number.NaN, 33)).toBe(100);

    // Gap > 500 ms snaps directly to new position instead of lagging.
    expect(filter.filter(750, 1200)).toBe(750);
  });
});
