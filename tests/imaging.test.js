import { describe, expect, it } from 'vitest';
import { FINDINGS, findingOf, withFinding, measureLV, inTissue, loopArea, convexHull, openSides } from '../src/science/echoFindings.js';
import { XRAY, XRAY_SYSTEMS, xrayTissue, xrayShade } from '../src/scenes/bodyXray.js';

// A toy slice: a heart outline 10 cm across with a left ventricle 4 cm across inside it,
// its center at the middle of the picture, 1 cm of wall on each side... and more beyond.
const circle = (cx, cy, r, n = 96, dir = 1) => Array.from({ length: n }, (_, i) => {
  const a = (dir * 2 * Math.PI * i) / n;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});
const lv = [0, 0.08];
const wall = [circle(0, 0.08, 0.05), circle(0, 0.08, 0.02, 96, -1)];

describe('heart scan findings', () => {
  it('offers the normal heart and three findings, each with what to look for', () => {
    expect(FINDINGS.map((f) => f.id)).toEqual(['normal', 'effusion', 'hypertrophy', 'dilated']);
    for (const f of FINDINGS) {
      expect(f.look.length).toBeGreaterThan(80);
      expect(f.ef).toBeGreaterThan(0);
    }
    expect(findingOf('nonsense').id).toBe('normal');
    // A failing heart pushes out far less; a thick one at least as much as normal.
    expect(findingOf('dilated').ef).toBeLessThan(40);
    expect(findingOf('hypertrophy').ef).toBeGreaterThanOrEqual(findingOf('normal').ef);
  });

  it('fills even-odd: muscle between the outline and the chamber, blood inside', () => {
    expect(inTissue(wall, [0, 0.08])).toBe(false);
    expect(inTissue(wall, [0.035, 0.08])).toBe(true);
    expect(inTissue(wall, [0.07, 0.08])).toBe(false);
  });

  it('finds the open side of each surface: out of the heart, and into the chamber', () => {
    const sides = openSides(wall);
    // The outline's first point is on the right, so its open side points right.
    expect(sides[0][0][0]).toBeGreaterThan(0.9);
    // The lining's first point is also on the right, and opens left, into the chamber.
    expect(sides[1][0][0]).toBeLessThan(-0.9);
  });

  it('measures the chamber and its walls along the level of its center', () => {
    const m = measureLV(wall, lv);
    expect(m.lvid).toBeCloseTo(0.04, 3);
    expect(m.septum).toBeCloseTo(0.03, 3);
    expect(m.lateral).toBeCloseTo(0.03, 3);
  });

  it('leaves the normal heart as it is', () => {
    const s = withFinding(wall, lv, 'normal');
    expect(s.wall).toBe(wall);
    expect(s.sac).toBeNull();
  });

  it('draws fluid as a sac pushed a band away from the heart, outside all of it', () => {
    const s = withFinding(wall, lv, 'effusion');
    expect(Math.abs(loopArea(s.sac))).toBeGreaterThan(Math.abs(loopArea(wall[0])));
    for (const p of s.sac) expect(Math.hypot(p[0] - lv[0], p[1] - lv[1])).toBeCloseTo(0.062, 2);
  });

  it('a thick wall shrinks the chamber; a dilated heart widens it and thins the wall', () => {
    const normal = measureLV(wall, lv);
    const thick = measureLV(withFinding(wall, lv, 'hypertrophy').wall, lv);
    const big = measureLV(withFinding(wall, lv, 'dilated').wall, lv);
    expect(thick.lvid).toBeLessThan(normal.lvid - 0.006);
    expect(thick.lateral).toBeGreaterThan(normal.lateral + 0.004);
    expect(big.lvid).toBeGreaterThan(normal.lvid * 1.25);
    expect(withFinding(wall, lv, 'dilated').beat).toBeLessThan(0.5);
  });

  it('the hull of a dented outline goes round the dent', () => {
    const dented = [[0, 0], [0.04, 0], [0.04, 0.04], [0.02, 0.01], [0, 0.04]];
    const hull = convexHull(dented);
    expect(Math.abs(loopArea(hull))).toBeCloseTo(0.0016, 6);
  });
});

describe('the X-ray view', () => {
  it('shows bone brightest, soft tissue faint, and leaves vessels and nerves out', () => {
    expect(xrayTissue('bone')).toBe('bone');
    expect(xrayTissue('organ')).toBe('organ');
    expect(xrayTissue('liver-ish')).toBe('organ');
    for (const t of ['vessel', 'vein', 'nerve', 'muscle', undefined]) expect(xrayTissue(t)).toBeNull();
    expect(xrayShade('bone', 1)).toBeGreaterThan(xrayShade('skin', 1));
    expect(xrayShade('bone', 1)).toBeGreaterThan(xrayShade('organ', 1));
  });

  it('brightens bone along its edges, where the beam runs through the hard shell', () => {
    expect(xrayShade('bone', 0)).toBeGreaterThan(xrayShade('bone', 1) * 5);
  });

  it('darkens the film with the air in the lungs', () => {
    expect(XRAY.lung.dims).toBeGreaterThan(0);
    expect(xrayShade('lung', 1)).toBe(0);
    expect(XRAY.lung.order).toBeGreaterThan(XRAY.skin.order);
    expect(XRAY.bone.order).toBeGreaterThan(XRAY.lung.order);
    expect(XRAY_SYSTEMS).toContain('skeletal');
    expect(XRAY_SYSTEMS).not.toContain('nervous');
  });
});
