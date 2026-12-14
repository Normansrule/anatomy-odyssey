// An MRI slice through the measured body. An MRI scanner does not take a
// shadow, as an X-ray does: it reads the water and fat in one thin slab of you
// and draws how brightly each spot answered. What makes a tissue bright depends
// on how the scanner is set. On a T1-weighted scan fat is bright and water dark,
// so the fluid round the brain and in the bladder is black; on a T2-weighted scan
// water lights up too. Flowing blood leaves before it can answer, so vessels
// show black on both (a "flow void"), and so does air, and the hard shell of a
// bone (it has almost no free water), while the fatty marrow inside shines.
//
// This module cuts every part of the body with a plane (organKit.sectionLoops),
// sorts each part into the tissue it would show as, and returns the outlines in
// image coordinates, in the order a painter lays them down. It knows nothing of
// canvases, so it runs (and is tested) in Node.

import { sectionLoops } from '../scenes/organKit.js';

/**
 * The three planes a radiologist reads, each in the convention scans are shown in.
 * `normal` is the slicing direction; `right` and `down` the image's axes in the body
 * (the body stands on the floor in meters, facing +z, its left toward +x).
 * Axial: seen from the feet, the patient's right on your left, the front at the top.
 * Coronal: seen from the front, the patient's right on your left.
 * Sagittal: seen from the patient's left, the front on your left.
 */
export const PLANES = {
  axial: { name: 'Axial', normal: [0, 1, 0], right: [1, 0, 0], down: [0, 0, -1], ends: ['feet', 'head'], marks: { left: 'R', right: 'L', top: 'A', bottom: 'P' } },
  coronal: { name: 'Coronal', normal: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0], ends: ['back', 'front'], marks: { left: 'R', right: 'L', top: 'S', bottom: 'I' } },
  sagittal: { name: 'Sagittal', normal: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0], ends: ['right side', 'left side'], marks: { left: 'A', right: 'P', top: 'S', bottom: 'I' } },
};

/** How each tissue answers, 0 black to 1 white, on the two standard weightings. */
export const SIGNAL = {
  fat: { T1: 0.95, T2: 0.8, cine: 0.9, gad: 0.1, dwi: 0.06 },
  csf: { T1: 0.1, T2: 0.97, cine: 0.82, gad: 0.06, dwi: 0.04 }, // the clear fluid round the brain and spinal cord
  muscle: { T1: 0.36, T2: 0.24, cine: 0.24, gad: 0.32, dwi: 0.12 },
  tendon: { T1: 0.04, T2: 0.04, cine: 0.04, gad: 0.04, dwi: 0.03 },
  marrow: { T1: 0.82, T2: 0.58, cine: 0.78, gad: 0.22, dwi: 0.14 },
  cortex: { T1: 0.03, T2: 0.03, cine: 0.03, gad: 0.03, dwi: 0.02 }, // a bone's hard shell, and tooth enamel
  flow: { T1: 0.04, T2: 0.05, cine: 0.96, gad: 0.96, dwi: 0.02 }, // flowing blood: the flow void
  myocardium: { T1: 0.4, T2: 0.3, cine: 0.22, gad: 0.52, dwi: 0.14 },
  lung: { T1: 0.04, T2: 0.06, cine: 0.05, gad: 0.04, dwi: 0.02 },
  air: { T1: 0, T2: 0, cine: 0, gad: 0, dwi: 0 },
  grey: { T1: 0.42, T2: 0.6, cine: 0.5, gad: 0.44, dwi: 0.36 },
  white: { T1: 0.6, T2: 0.4, cine: 0.42, gad: 0.56, dwi: 0.3 },
  vitreous: { T1: 0.1, T2: 0.95, cine: 0.85, gad: 0.08, dwi: 0.04 }, // the clear jelly of the eye
  disc: { T1: 0.36, T2: 0.78, cine: 0.6, gad: 0.3, dwi: 0.2 },
  cartilage: { T1: 0.3, T2: 0.42, cine: 0.38, gad: 0.3, dwi: 0.15 },
  liver: { T1: 0.56, T2: 0.27, cine: 0.3, gad: 0.66, dwi: 0.24 },
  spleen: { T1: 0.4, T2: 0.62, cine: 0.45, gad: 0.72, dwi: 0.6 },
  kidney: { T1: 0.46, T2: 0.66, cine: 0.5, gad: 0.92, dwi: 0.46, mra: 0.26 },
  pancreas: { T1: 0.58, T2: 0.36, cine: 0.38, gad: 0.7, dwi: 0.36 },
  gut: { T1: 0.4, T2: 0.46, cine: 0.42, gad: 0.62, dwi: 0.34 },
  urine: { T1: 0.08, T2: 0.98, cine: 0.88, gad: 0.12, dwi: 0.05 },
  bile: { T1: 0.14, T2: 0.95, cine: 0.85, gad: 0.1, dwi: 0.05 },
  gland: { T1: 0.46, T2: 0.52, cine: 0.45, gad: 0.74, dwi: 0.36 },
  thymus: { T1: 0.7, T2: 0.6, cine: 0.62, gad: 0.46, dwi: 0.3 },
  skin: { T1: 0.5, T2: 0.42, cine: 0.42, gad: 0.5, dwi: 0.14 },
  // Findings (src/science/mriFindings.js).
  edema: { T1: 0.3, T2: 0.92, cine: 0.62, gad: 0.3, dwi: 0.97 }, // swollen, watery tissue: a stroke a day or two old
  cyst: { T1: 0.06, T2: 0.99, cine: 0.88, gad: 0.05, dwi: 0.05 }, // clear fluid in a thin wall
  mass: { T1: 0.38, T2: 0.56, cine: 0.36, gad: 0.84, dwi: 0.72 },
  // The angiogram (angioBody): arteries full of dye, the kidneys faintly behind them.
  artery: { T1: 0.04, T2: 0.05, cine: 0.96, gad: 0.96, dwi: 0.02, mra: 1 }, // solid tissue that should not be there
};

/** The scanner settings printed on each image, as a scanner prints them. */
export const WEIGHTING = {
  T1: { name: 'T1-weighted', sequence: 'SE', tr: 520, te: 14, rule: 'Fat bright, water dark' },
  T2: { name: 'T2-weighted', sequence: 'FSE', tr: 4200, te: 102, rule: 'Water bright too' },
  // Cine: a fast "bright blood" sequence (balanced SSFP), one picture per moment of the
  // beat, timed from the ECG, so the heart plays as a film. Blood shines, the wall is dark.
  cine: { name: 'Cine', sequence: 'bSSFP', tr: 3.4, te: 1.7, rule: 'Blood bright, the heart beating' },
  // T1 after gadolinium dye, with the fat signal switched off (fat-saturated), taken a
  // minute after the injection: the dye has reached the blood and every tissue it feeds.
  gad: { name: 'T1 + contrast', sequence: 'SE FS +Gd', tr: 540, te: 12, rule: 'Dye bright, fat dark' },
  // Diffusion-weighted: how freely water molecules wander. Where cells swell and crowd
  // them (a stroke in its first hours and days, a dense tumour) the water is held still
  // and shines; free water (fluid, a cyst) goes dark. Fast, coarse and grainy.
  dwi: { name: 'Diffusion (DWI)', sequence: 'EPI b1000', tr: 5800, te: 78, rule: 'Held water bright' },
  // MR angiogram: a fast 3D scan as the dye first passes through the arteries, every slice
  // stacked into one picture that keeps only the brightest point along each line of sight
  // (a maximum intensity projection), turned round the body like a film.
  mra: { name: 'MR angiogram', sequence: '3D GRE +Gd MIP', tr: 3.1, te: 1.1, rule: 'Only the arteries' },
};

const ORGANS = { liver: 'liver', spleen: 'spleen', kidney: 'kidney', pancreas: 'pancreas', gallbladder: 'bile', 'adrenal-gland': 'gland', thymus: 'thymus' };

/**
 * What a part shows as on the scan, as paint steps in order: each is
 * { tissue, how } where how is 'solid' (fill every outline, holes and all),
 * 'ring' (fill between outlines: a hollow part's wall), or 'edge' (draw the outline).
 * `layer` orders the parts: what lies inside other things is painted later.
 */
export function mriRole(extras) {
  const { tissue, card = '', label = '', system } = extras;
  if (card === 'skin' && tissue === 'skin') return { layer: 0, paint: [{ tissue: 'fat', how: 'solid' }, { tissue: 'skin', how: 'edge', width: 0.0025 }] };
  if (tissue === 'skin') return { layer: 1, paint: [{ tissue: 'cartilage', how: 'solid' }] }; // the outer ear
  if (tissue === 'muscle') return { layer: 2, paint: [{ tissue: 'muscle', how: 'ring' }] };
  if (tissue === 'tendon') return { layer: 2, paint: [{ tissue: 'tendon', how: 'ring' }] };
  if (tissue === 'lung') return { layer: 3, paint: [{ tissue: 'lung', how: 'ring' }] };
  if (tissue === 'organ' && system === 'digestive') return { layer: 3, paint: [{ tissue: ORGANS[card] ?? 'gut', how: 'ring' }] };
  if (tissue === 'organ' && card === 'urinary-system' && /bladder/i.test(label)) return { layer: 3, paint: [{ tissue: 'gut', how: 'solid' }, { tissue: 'urine', how: 'ring' }] };
  if (tissue === 'organ') return { layer: 3, paint: [{ tissue: ORGANS[card] ?? 'gland', how: 'ring' }] };
  if (card === 'trachea' || card === 'bronchi') return { layer: 4, paint: [{ tissue: 'air', how: 'solid' }, { tissue: 'cartilage', how: 'edge', width: 0.0015 }] };
  if (tissue === 'vessel' || tissue === 'vein') return { layer: 4, paint: [{ tissue: 'flow', how: 'solid' }] };
  if (tissue === 'myocardium') return { layer: 4, paint: [{ tissue: 'flow', how: 'solid' }, { tissue: 'myocardium', how: 'ring' }] };
  if (card === 'intervertebral-disc') return { layer: 5, paint: [{ tissue: 'disc', how: 'ring' }] };
  if (tissue === 'cartilage') return card === 'heart-valves' ? null : { layer: 5, paint: [{ tissue: 'cartilage', how: 'ring' }] };
  if (tissue === 'enamel') return { layer: 6, paint: [{ tissue: 'cortex', how: 'ring' }] };
  if (tissue === 'bone') {
    // A vertebra's ring holds the spinal canal, full of fluid; the bone itself is marrow inside a black shell.
    const canal = card === 'vertebral-column' ? [{ tissue: 'csf', how: 'solid' }] : [];
    return { layer: 6, paint: [...canal, { tissue: 'marrow', how: 'ring' }, { tissue: 'cortex', how: 'edge', width: 0.0028 }] };
  }
  if (tissue === 'brain') return { layer: 8, paint: [{ tissue: /corpus|brainstem/.test(card) ? 'white' : 'grey', how: 'ring' }] };
  if (tissue === 'sclera') return { layer: 8, paint: [{ tissue: 'vitreous', how: 'solid' }, { tissue: 'tendon', how: 'edge', width: 0.0012 }] };
  if (tissue === 'nerve') return { layer: 8, paint: [{ tissue: 'white', how: 'ring' }] };
  return null;
}

/** The structures the scan names when names are on: card → the word printed. */
export const MRI_NAMES = {
  liver: 'Liver',
  spleen: 'Spleen',
  kidney: 'Kidney',
  heart: 'Heart',
  lungs: 'Lung',
  aorta: 'Aorta',
  brain: 'Brain',
  cerebellum: 'Cerebellum',
  stomach: 'Stomach',
  'urinary-system': 'Bladder',
  femur: 'Femur',
  'vertebral-column': 'Spine',
  eye: 'Eye',
  pancreas: 'Pancreas',
  tibia: 'Tibia',
  humerus: 'Humerus',
  'large-intestine': 'Colon',
  trachea: 'Trachea',
};

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const boxes = new WeakMap();

/** A part's box (cached): [min, max] in meters. */
function boxOf(geometry) {
  let b = boxes.get(geometry);
  if (!b) {
    const p = geometry.attributes.position.array;
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        if (p[i + k] < min[k]) min[k] = p[i + k];
        if (p[i + k] > max[k]) max[k] = p[i + k];
      }
    }
    b = [min, max];
    boxes.set(geometry, b);
  }
  return b;
}

/** How far along an axis a box reaches: [low, high]. */
function spanOf([min, max], axis) {
  let lo = 0;
  let hi = 0;
  for (let k = 0; k < 3; k++) {
    const a = axis[k] * min[k];
    const b = axis[k] * max[k];
    lo += Math.min(a, b);
    hi += Math.max(a, b);
  }
  return [lo, hi];
}

/**
 * The field of view for a plane: how far the body reaches along the slicing
 * direction (`depth`, meters) and across the image (`u`, `v`, meters, with a margin),
 * all from the skin, so the picture holds still as the slice moves.
 */
export function mriFrame(parts, planeId) {
  const plane = PLANES[planeId];
  const skin = parts.find((p) => p.extras.card === 'skin' && p.extras.tissue === 'skin') ?? parts[0];
  const box = boxOf(skin.geometry);
  const depth = spanOf(box, plane.normal);
  const u = spanOf(box, plane.right);
  const v = spanOf(box, plane.down);
  const pad = 0.04 * Math.max(u[1] - u[0], v[1] - v[0]);
  // Widen the short side so the picture is never a sliver: room for the scanner's printing.
  const grow = ([lo, hi], need) => {
    const extra = Math.max(0, need - (hi - lo)) / 2;
    return [lo - pad - extra, hi + pad + extra];
  };
  const wu = u[1] - u[0];
  const wv = v[1] - v[0];
  return { plane: planeId, depth, u: grow(u, wv * 0.62), v: grow(v, wu * 0.78) };
}

/** Where along the slicing direction a 0–1 slice position lies, in meters. */
export function sliceAt(frame, t) {
  return frame.depth[0] + (frame.depth[1] - frame.depth[0]) * Math.min(1, Math.max(0, t));
}

/** The 0–1 slice position that passes through a point (meters). */
export function sliceThrough(frame, point) {
  const d = dot(point, PLANES[frame.plane].normal);
  return (d - frame.depth[0]) / (frame.depth[1] - frame.depth[0]);
}

/** A point's place on the image, in meters across (u) and down (v). */
export function toImageUV(p, planeId) {
  const plane = PLANES[planeId];
  return [dot(p, plane.right), dot(p, plane.down)];
}

function loopArea(loop) {
  let a = 0;
  for (let i = 0; i < loop.length; i++) {
    const [x0, y0] = loop[i];
    const [x1, y1] = loop[(i + 1) % loop.length];
    a += x0 * y1 - x1 * y0;
  }
  return Math.abs(a) / 2;
}

function centroid(loop) {
  let x = 0;
  let y = 0;
  for (const p of loop) {
    x += p[0];
    y += p[1];
  }
  return [x / loop.length, y / loop.length];
}

/** The convex hull of 2D points (monotone chain). */
export function hull(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (const p of pts.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/**
 * Cut the body at slice position t (0–1) of a plane. Returns paint steps in order,
 * each { tissue, how, width?, loops: [[[u, v], …], …] } in image meters, and the
 * names of the larger structures cut, each { text, at: [u, v], area, loops }.
 */
export function sliceBody(parts, planeId, t, frame = mriFrame(parts, planeId)) {
  const plane = PLANES[planeId];
  const d = sliceAt(frame, t);
  const point = plane.normal.map((n) => n * d);
  const cuts = [];
  const brainPoints = [];
  for (const part of parts) {
    const role = mriRole(part.extras);
    if (!role) continue;
    const [lo, hi] = spanOf(boxOf(part.geometry), plane.normal);
    if (d <= lo || d >= hi) continue;
    const loops = sectionLoops(part.geometry, point, plane.normal).map((loop) => loop.map((p) => toImageUV(p, planeId)));
    if (!loops.length) continue;
    if (part.extras.tissue === 'brain') for (const l of loops) brainPoints.push(...l);
    cuts.push({ part, role, loops });
  }
  cuts.sort((a, b) => a.role.layer - b.role.layer);
  const steps = [];
  // The brain's outline, a little wider, filled before its folds are laid over it.
  const brainLayer = 8;
  let fluidLaid = brainPoints.length < 3;
  for (const cut of cuts) {
    if (!fluidLaid && cut.role.layer >= brainLayer) {
      const h = hull(brainPoints);
      const c = centroid(h);
      const grown = (k) => [h.map(([u, v]) => [c[0] + (u - c[0]) * k, c[1] + (v - c[1]) * k])];
      // Fluid in a thin rim under the skull, white matter beneath the folds (the model has the folds of grey matter only).
      steps.push({ tissue: 'csf', how: 'solid', loops: grown(1.045) }, { tissue: 'white', how: 'solid', loops: grown(0.97) });
      fluidLaid = true;
    }
    for (const p of cut.role.paint) steps.push({ ...p, card: cut.part.extras.card, loops: cut.loops });
  }
  // Names: one per structure, at the middle of its largest outline, if it is big enough to read.
  const byName = new Map();
  for (const cut of cuts) {
    const text = MRI_NAMES[cut.part.extras.card] ?? (cut.part.extras.tissue === 'brain' ? 'Brain' : null);
    if (!text) continue;
    for (const loop of cut.loops) {
      const area = loopArea(loop);
      const was = byName.get(text);
      const loops = [...(was?.loops ?? []), loop];
      if (area > (was?.area ?? 0)) byName.set(text, { text, at: loop, area, loops });
      else was.loops = loops;
    }
  }
  // Each name sits well inside its largest outline (a curved organ's average point can fall outside it).
  for (const n of byName.values()) n.at = interiorPoint(n.at, n.loops);
  // The brain is named by its whole outline, so a point on the white matter between the folds counts as brain too.
  if (byName.has('Brain') && brainPoints.length >= 3) byName.get('Brain').loops.push(hull(brainPoints));
  // The window shown: the whole body for coronal and sagittal; for an axial slice a
  // square closed in round the body at that level, as a radiographer sets the field of view.
  let view = { u: frame.u, v: frame.v };
  const skin = cuts.find((c) => c.part.extras.card === 'skin' && c.part.extras.tissue === 'skin');
  if (planeId === 'axial' && skin) {
    let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const loop of skin.loops) {
      for (const [u, v] of loop) {
        u0 = Math.min(u0, u);
        u1 = Math.max(u1, u);
        v0 = Math.min(v0, v);
        v1 = Math.max(v1, v);
      }
    }
    const side = Math.max(0.2, 1.14 * Math.max(u1 - u0, v1 - v0));
    const cu = (u0 + u1) / 2;
    const cv = (v0 + v1) / 2;
    view = { u: [cu - side / 2, cu + side / 2], v: [cv - side / 2, cv + side / 2] };
  }
  const names = [...byName.values()].filter((n) => n.area > Math.min(8e-4, 1.2e-3 * (view.u[1] - view.u[0]) * (view.v[1] - view.v[0]))).sort((a, b) => b.area - a.area);
  return { plane: planeId, depth: d, frame, view, steps, names };
}

/**
 * A point well inside `loop`: of a grid of points over it, the one inside the
 * structure (counting holes from its other `loops`) farthest from any edge.
 */
function interiorPoint(loop, loops = [loop]) {
  let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [u, v] of loop) {
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  let best = centroid(loop);
  let room = -1;
  const N = 14;
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      const p = [u0 + ((u1 - u0) * i) / N, v0 + ((v1 - v0) * j) / N];
      if (!inside(loop, p)) continue;
      let inHole = false;
      let d = edgeDistance(loop, p);
      for (const other of loops) {
        if (other === loop) continue;
        if (inside(other, p) && inside(loop, other[0])) inHole = true;
        d = Math.min(d, edgeDistance(other, p));
      }
      if (!inHole && d > room) {
        room = d;
        best = p;
      }
    }
  }
  return best;
}

function edgeDistance(loop, [x, y]) {
  let best = Infinity;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [ax, ay] = loop[j];
    const [bx, by] = loop[i];
    const dx = bx - ax;
    const dy = by - ay;
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + k * dx - x, ay + k * dy - y));
  }
  return best;
}

function inside(loop, [x, y]) {
  let odd = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, yi] = loop[i];
    const [xj, yj] = loop[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd;
  }
  return odd;
}

function nearEdge(loop, p, tol) {
  return edgeDistance(loop, p) < tol;
}

/**
 * The named structure under a point of the image ([u, v] in meters), or null.
 * Of several that overlap (the heart inside the chest), the smallest wins; a point
 * within `tol` meters of an outline counts, for a finger's width of slack.
 */
export function nameAt(slice, point, tol = 0.004) {
  let best = null;
  for (const n of slice.names) {
    const hit = (n.loops ?? []).some((l) => inside(l, point) || nearEdge(l, point, tol));
    // A finding is painted over the organ it sits in, so it wins where it is hit.
    if (hit && (!best || (n.over && !best.over) || (!!n.over === !!best.over && n.area < best.area))) best = n;
  }
  return best?.text ?? null;
}

/**
 * How hard the ventricles squeeze at `phase` (0 to 1 through the beat, as ecgTrace):
 * 0 relaxed and full, 1 at the end of systole. They start just after the QRS spike,
 * are emptiest at the end of the T wave, and fill again through diastole.
 */
export function cineSqueeze(phase) {
  const p = ((phase % 1) + 1) % 1;
  const ease = (x) => x * x * (3 - 2 * x);
  if (p < 0.15 || p > 0.6) return 0;
  return p < 0.38 ? ease((p - 0.15) / 0.23) : 1 - ease((p - 0.38) / 0.22);
}

/**
 * The slice at a moment of the beat: the heart's outline draws in a little and
 * its chambers shrink round their own middles, so the wall thickens as it squeezes,
 * as a cine MRI shows. `squeeze` 0–1 (cineSqueeze). Other structures are untouched.
 */
export function beatSlice(slice, squeeze) {
  if (!squeeze) return slice;
  const scaleLoop = (loop, [cu, cv], k) => loop.map(([u, v]) => [cu + (u - cu) * k, cv + (v - cv) * k]);
  const heartLoops = slice.steps.filter((st) => st.card === 'heart').flatMap((st) => st.loops);
  if (!heartLoops.length) return slice;
  const all = heartLoops.flat();
  const mid = [all.reduce((a, p) => a + p[0], 0) / all.length, all.reduce((a, p) => a + p[1], 0) / all.length];
  const steps = slice.steps.map((st) => {
    if (st.card !== 'heart') return st;
    const loops = st.loops.map((loop) => {
      // A loop inside another of the same step is a chamber: it shrinks hard, round its own middle.
      const chamber = st.loops.some((other) => other !== loop && inside(other, loop[0]));
      return chamber ? scaleLoop(loop, centroid(loop), 1 - 0.3 * squeeze) : scaleLoop(loop, mid, 1 - 0.06 * squeeze);
    });
    return { ...st, loops };
  });
  return { ...slice, steps };
}

/** Which plane a scanner shows as the scout (the reference picture) for slices on each plane. */
export const SCOUT_OF = { axial: 'coronal', sagittal: 'coronal', coronal: 'sagittal' };

/**
 * The scout for slices on `planeId`: a picture down the middle of the body on another
 * plane, taken once, on which a line marks where each slice lies, as a scanner shows
 * the slices it planned on its localizer. Returns { plane, steps, view } in image meters.
 */
export function scoutFor(parts, planeId) {
  const plane = SCOUT_OF[planeId];
  const frame = mriFrame(parts, plane);
  const cut = sliceBody(parts, plane, 0.5, frame);
  return { plane, steps: cut.steps.filter((st) => st.how !== 'edge'), view: cut.view };
}

/**
 * Where a slice at `depth` (meters along its plane's normal) crosses a scout:
 * { axis: 'u' | 'v', at } in the scout's image meters (a line at u = at, or at v = at).
 */
export function scoutLine(scout, planeId, depth) {
  const n = PLANES[planeId].normal;
  const sp = PLANES[scout.plane];
  const r = dot(n, sp.right);
  const d = dot(n, sp.down);
  return Math.abs(r) >= Math.abs(d) ? { axis: 'u', at: depth * r } : { axis: 'v', at: depth * d };
}

/** The arteries an angiogram names, by card (and label, where a card holds several). */
const MRA_NAMES = [
  { card: 'aorta', text: 'Aorta' },
  { card: 'carotid-artery', text: 'Carotid artery' },
  { card: 'subclavian-vessels', match: /subclavian/i, text: 'Subclavian artery' },
  { card: 'gut-vessels', match: /superior mesenteric/i, text: 'Mesenteric artery' },
  { card: 'kidney', match: /renal artery/i, text: 'Renal artery' },
  { card: 'iliac-vessels', match: /common iliac/i, text: 'Iliac artery' },
  { card: 'great-vessels', match: /pulmonary artery/i, text: 'Pulmonary artery' },
];

function eachTriangle(geometry, fn) {
  const p = geometry.attributes.position.array;
  const index = geometry.index?.array;
  const n = index ? index.length : p.length / 3;
  for (let i = 0; i < n; i += 3) {
    const a = (index ? index[i] : i) * 3;
    const b = (index ? index[i + 1] : i + 1) * 3;
    const c = (index ? index[i + 2] : i + 2) * 3;
    fn(p, a, b, c);
  }
}

/**
 * An MR angiogram of the arteries, seen from the front and turned `angle` radians
 * about the body's long axis (positive turns toward its left side). Not a slice: every
 * artery's surface is projected onto the picture, as a maximum intensity projection
 * shows the whole dye-filled tree at once. Same shape as sliceBody, plus `angio`.
 */
export function angioBody(parts, angle = 0) {
  const arteries = parts.filter((p) => p.extras.tissue === 'vessel');
  const kidneys = parts.filter((p) => p.extras.card === 'kidney' && p.extras.tissue === 'organ');
  const right = [Math.cos(angle), 0, -Math.sin(angle)];
  const down = [0, -1, 0];
  const uv = (p, i) => [p[i] * right[0] + p[i + 2] * right[2], -p[i + 1]];
  // One window for every turn: round the tree's middle, as wide as its widest reach.
  let [x0, x1, y0, y1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  for (const part of arteries) {
    const [min, max] = boxOf(part.geometry);
    [x0, x1, y0, y1, z0, z1] = [Math.min(x0, min[0]), Math.max(x1, max[0]), Math.min(y0, min[1]), Math.max(y1, max[1]), Math.min(z0, min[2]), Math.max(z1, max[2])];
  }
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const reach = Math.hypot(x1 - x0, z1 - z0) / 2 + 0.03;
  const cu = cx * right[0] + cz * right[2];
  const height = y1 - y0 + 0.08;
  const half = Math.max(reach, height * 0.36);
  const view = { u: [cu - half, cu + half], v: [-y1 - 0.04, -y1 - 0.04 + height] };
  const steps = [];
  const project = (part, tissue) => {
    const loops = [];
    eachTriangle(part.geometry, (p, a, b, c) => loops.push([uv(p, a), uv(p, b), uv(p, c)]));
    steps.push({ tissue, how: 'solid', card: part.extras.card, loops });
  };
  for (const part of kidneys) project(part, 'kidney');
  for (const part of arteries) project(part, 'artery');
  const names = [];
  for (const n of MRA_NAMES) {
    const hit = arteries.filter((p) => p.extras.card === n.card && (!n.match || n.match.test(p.extras.label)));
    if (!hit.length) continue;
    const pts = [];
    for (const part of hit) {
      const p = part.geometry.attributes.position.array;
      for (let i = 0; i < p.length; i += 3 * 7) pts.push(uv(p, i));
    }
    // The name sits on the artery itself: the surface point nearest its middle.
    const mu = pts.reduce((s, q) => s + q[0], 0) / pts.length;
    const mv = pts.reduce((s, q) => s + q[1], 0) / pts.length;
    const at = pts.reduce((best, q) => (Math.hypot(q[0] - mu, q[1] - mv) < Math.hypot(best[0] - mu, best[1] - mv) ? q : best));
    const loop = hull(pts);
    names.push({ text: n.text, at, area: loopArea(loop), loops: [loop] });
  }
  names.sort((a, b) => b.area - a.area);
  // The side letters follow the turn: from the front R and L, turned past 45° the front and back.
  const side = Math.abs(angle) <= Math.PI / 4;
  const marks = side ? PLANES.coronal.marks : angle > 0 ? { left: 'A', right: 'P', top: 'S', bottom: 'I' } : { left: 'P', right: 'A', top: 'S', bottom: 'I' };
  return { plane: 'coronal', depth: 0, frame: view, view, steps, names, marks, angio: { angle } };
}
