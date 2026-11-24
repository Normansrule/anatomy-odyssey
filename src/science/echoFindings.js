// What a trainee learns to spot on a heart scan, drawn onto the slice of the
// healthy measured heart. Pure (no three.js, no DOM), so it is tested in Node;
// src/scenes/heartScan.js draws the result.
//
// The slice arrives as outline loops in picture coordinates (meters across,
// meters deep) that are filled even-odd: muscle lies inside an odd number of
// loops, blood and the space round the heart inside an even number. Each
// finding moves those outlines the way the disease moves the real walls:
//   - fluid round the heart pushes the bright sac (pericardium) away, leaving
//     a black, echo-free band between it and the muscle;
//   - a thick wall (hypertrophy) grows inward into the left ventricle, so the
//     chamber shrinks and squeezes hard;
//   - a large, weak heart (dilated cardiomyopathy) balloons the left ventricle,
//     thins its walls, and barely squeezes.

/**
 * The findings, in the order the trainer offers them. `ef` is the share of
 * the left ventricle's blood pushed out each beat (ejection fraction), `beat`
 * scales how far the drawn walls move, and `look` is what to look for.
 */
export const FINDINGS = [
  {
    id: 'normal',
    label: 'Normal',
    name: 'Normal heart',
    ef: 60,
    beat: 1,
    look: 'A normal heart. The left ventricle’s wall is about 1 cm thick and every part of it moves inward together; it pushes out about 60% of its blood each beat (ejection fraction, EF). The thin bright line hugging the muscle is the sac round the heart, the pericardium.',
  },
  {
    id: 'effusion',
    label: 'Fluid',
    name: 'Pericardial effusion',
    ef: 60,
    beat: 1,
    look: 'Fluid round the heart (pericardial effusion). Look for a black, echo-free band between the muscle and the bright sac. Fluid shows black because sound passes straight through it. A lot of it, or fluid that gathers fast, can squeeze the heart so it cannot fill (tamponade): an emergency.',
  },
  {
    id: 'hypertrophy',
    label: 'Thick wall',
    name: 'Left ventricular hypertrophy',
    ef: 70,
    beat: 1.15,
    look: 'A thick wall (left ventricular hypertrophy). The muscle round the left ventricle measures well over 1.2 cm and the chamber inside is small, so it squeezes hard but holds less. Years of high blood pressure, a narrowed aortic valve, or an inherited condition (hypertrophic cardiomyopathy) cause it.',
  },
  {
    id: 'dilated',
    label: 'Large, weak',
    name: 'Dilated cardiomyopathy',
    ef: 25,
    beat: 0.3,
    look: 'A large, weak heart (dilated cardiomyopathy). The left ventricle is ballooned, far wider than the healthy heart’s (in an adult, over about 5.8 cm across when full), with thin walls that barely move: it pushes out only about a quarter of its blood (EF near 25%, normal is 55 to 70%). This is one picture of heart failure.',
  },
];

/** How far each change reaches from the left ventricle's center (m), and how big it is. */
export const REACH = 0.04;
export const CHANGE = { sac: 0.012, thicken: 0.0055, outerThicken: 0.0012, balloon: 0.45, thin: 0.0035 };

/** The finding with this id (or the normal heart). */
export function findingOf(id) {
  return FINDINGS.find((f) => f.id === id) ?? FINDINGS[0];
}

/**
 * The convex hull of a loop's points (monotone chain), in order round it,
 * with extra points along its long sides so it can be pushed out smoothly.
 */
export function convexHull(loop) {
  const pts = [...loop].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const h = [];
    for (const p of list) {
      while (h.length >= 2 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  const hull = [...half(pts), ...half([...pts].reverse())];
  const out = [];
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i];
    const b = hull[(i + 1) % hull.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.003));
    for (let j = 0; j < n; j++) out.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]);
  }
  return out;
}

/** Signed area of a loop (shoelace). */
export function loopArea(loop) {
  let a = 0;
  for (let i = 0; i < loop.length; i++) {
    const p = loop[i];
    const q = loop[(i + 1) % loop.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** Whether (x, y) lies in muscle: inside an odd number of loops (the even-odd rule the screen fills by). */
export function inTissue(loops, [x, y]) {
  let odd = false;
  for (const l of loops) {
    for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
      const [xi, yi] = l[i];
      const [xj, yj] = l[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd;
    }
  }
  return odd;
}

const weight = (p, c) => Math.exp(-((p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2) / REACH ** 2);

/**
 * For each point of each loop, the unit direction from the muscle into what
 * lies beside it (blood, or the space round the heart).
 */
export function openSides(loops) {
  return loops.map((l) =>
    l.map((p, i) => {
      const a = l[(i - 2 + l.length) % l.length];
      const b = l[(i + 2) % l.length];
      let nx = b[1] - a[1];
      let ny = a[0] - b[0];
      const len = Math.hypot(nx, ny) || 1;
      nx /= len;
      ny /= len;
      // Step a millimeter one way: if that is muscle, the open side is the other way.
      return inTissue(loops, [p[0] + nx * 0.001, p[1] + ny * 0.001]) ? [-nx, -ny] : [nx, ny];
    }),
  );
}

/**
 * The slice as it looks with finding `id`: `wall` (the moved outlines), `sac`
 * (the pericardium's loop, pushed away from the heart, or null where it hugs
 * the muscle) and `beat` (how far the walls move with each beat).
 * `lv` is the left ventricle's center in the picture.
 */
export function withFinding(wall, lv, id) {
  const f = findingOf(id);
  if (!wall.length || f.id === 'normal') return { wall, sac: null, beat: f.beat };
  if (f.id === 'effusion') {
    // The sac follows the heart's outer surface, a band of fluid away from it.
    let outer = wall[0];
    for (const l of wall) if (Math.abs(loopArea(l)) > Math.abs(loopArea(outer))) outer = l;
    // The fluid fills the hollows of the heart's outline, so the sac rounds over them:
    // its loop is the outline's convex hull, pushed out a band's width.
    const hull = convexHull(outer);
    const sides = openSides([hull])[0];
    return { wall, sac: hull.map((p, i) => [p[0] + sides[i][0] * CHANGE.sac, p[1] + sides[i][1] * CHANGE.sac]), beat: f.beat };
  }
  const sides = openSides(wall);
  const moved = wall.map((l, k) =>
    l.map((p, i) => {
      const [ox, oy] = sides[k][i];
      const w = weight(p, lv);
      const dx = lv[0] - p[0];
      const dy = lv[1] - p[1];
      // A lining of the left ventricle faces its center; any other surface faces away.
      const lining = ox * dx + oy * dy > 0;
      if (f.id === 'hypertrophy') {
        const t = (lining ? CHANGE.thicken : CHANGE.outerThicken) * w;
        return [p[0] + ox * t, p[1] + oy * t];
      }
      // Dilated: the whole left ventricle balloons about its center, and its linings
      // move out further still, thinning the wall.
      const grow = CHANGE.balloon * w;
      const thin = lining ? CHANGE.thin * w : 0;
      return [p[0] - dx * grow - ox * thin, p[1] - dy * grow - oy * thin];
    }),
  );
  return { wall: moved, sac: null, beat: f.beat };
}

/**
 * Measure across the left ventricle along the level of its center: the
 * chamber's width (`lvid`, m) and the wall on each side (`septum` toward the
 * picture's left, `lateral` toward its right), or null where the line does not
 * find both of the chamber's walls.
 */
export function measureLV(wall, lv) {
  const y = lv[1];
  const xs = [];
  for (const l of wall) {
    for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
      const [xi, yi] = l[i];
      const [xj, yj] = l[j];
      if (yi > y !== yj > y) xs.push(xi + ((y - yi) * (xj - xi)) / (yj - yi));
    }
  }
  xs.sort((a, b) => a - b);
  const r = xs.findIndex((x) => x > lv[0]);
  if (r < 2 || r + 1 >= xs.length || inTissue(wall, lv)) return null;
  return { lvid: xs[r] - xs[r - 1], septum: xs[r - 1] - xs[r - 2], lateral: xs[r + 1] - xs[r], left: xs[r - 1], right: xs[r], y };
}
