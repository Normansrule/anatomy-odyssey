import { describe, it, expect } from 'vitest';
import { GAZE, IRIS_RADIUS, PUPIL, gazeAngles, nextShift, pupilTarget, pupilStep, ringRow } from '../src/scenes/bodyEyes.js';

describe('the eyes', () => {
  it('draws an iris about 12 mm across', () => {
    expect(2 * IRIS_RADIUS * 1000).toBeGreaterThan(11);
    expect(2 * IRIS_RADIUS * 1000).toBeLessThan(13);
  });

  it('narrows the pupil in a lit room and widens it in a dim one, within 2 to 8 mm', () => {
    expect(pupilTarget(false)).toBe(PUPIL.bright);
    expect(pupilTarget(true)).toBe(PUPIL.dim);
    expect(PUPIL.bright).toBeGreaterThanOrEqual(0.002);
    expect(PUPIL.dim).toBeLessThanOrEqual(0.008);
    expect(PUPIL.dim).toBeLessThan(2 * IRIS_RADIUS);
  });

  it('narrows faster than it widens', () => {
    const narrowed = pupilStep(PUPIL.dim, PUPIL.bright, 0.5);
    const widened = pupilStep(PUPIL.bright, PUPIL.dim, 0.5);
    const shut = (PUPIL.dim - narrowed) / (PUPIL.dim - PUPIL.bright);
    const opened = (widened - PUPIL.bright) / (PUPIL.dim - PUPIL.bright);
    expect(shut).toBeGreaterThan(0.7);
    expect(opened).toBeLessThan(0.35);
    // and settles without overshooting
    let d = PUPIL.dim;
    for (let i = 0; i < 300; i++) d = pupilStep(d, PUPIL.bright, 1 / 60);
    expect(d).toBeGreaterThanOrEqual(PUPIL.bright);
    expect(d - PUPIL.bright).toBeLessThan(1e-5);
  });

  it('lays the iris out on the front half of its dome, pupil at the top row', () => {
    expect(ringRow(0)).toBe(0);
    expect(ringRow(1)).toBeCloseTo(0.5);
    expect(ringRow(0.5)).toBeGreaterThan(0);
    expect(ringRow(0.5)).toBeLessThan(ringRow(0.9));
  });

  it('looks straight at a camera straight ahead, and turns toward one off to the side', () => {
    const eye = [0.03, 1.53, 0.08];
    expect(gazeAngles(eye, [0.03, 1.53, 3]).yaw).toBeCloseTo(0);
    expect(gazeAngles(eye, [0.03, 1.53, 3]).pitch).toBeCloseTo(0);
    const side = gazeAngles(eye, [1, 1.53, 2]);
    expect(side.yaw).toBeGreaterThan(0.3);
    const up = gazeAngles(eye, [0.03, 2.5, 2]);
    expect(up.pitch).toBeGreaterThan(0.3);
  });

  it('never turns further than an eye can, and looks ahead when the camera is behind', () => {
    const eye = [0, 1.5, 0.08];
    expect(gazeAngles(eye, [5, 1.5, 0.2]).yaw).toBe(GAZE.yaw);
    expect(gazeAngles(eye, [0, -3, 0.5]).pitch).toBe(-GAZE.pitch);
    expect(gazeAngles(eye, [0.5, 1.5, -2])).toEqual({ yaw: 0, pitch: 0 });
    expect(GAZE.yaw).toBeLessThan((35 * Math.PI) / 180);
  });

  it('converges: the two eyes turn inward toward a near camera', () => {
    const right = gazeAngles([-0.0286, 1.53, 0.08], [0, 1.53, 0.4]);
    const left = gazeAngles([0.0273, 1.53, 0.08], [0, 1.53, 0.4]);
    expect(right.yaw).toBeGreaterThan(0);
    expect(left.yaw).toBeLessThan(0);
  });

  it('shifts a fixed gaze every 0.6 to 2.4 s, by under a couple of degrees', () => {
    expect(nextShift(0)).toBeCloseTo(0.6);
    expect(nextShift(0.999)).toBeLessThan(2.4);
    expect(GAZE.jitter).toBeLessThan((2 * Math.PI) / 180);
  });
});
