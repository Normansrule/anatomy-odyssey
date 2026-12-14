// Paints an MRI slice (from science/mriSlice.js) on a 2D canvas as a scanner
// shows it: grey levels by tissue, a touch of blur (a scanner's pixels are
// about a millimeter across), the faint grain every MR image carries, the
// brighter rim near the receiver coils, and the scanner's own printing: the
// settings, the slice position, the side letters and a 10 cm bar.
import { SIGNAL, WEIGHTING, PLANES, cineSqueeze, scoutLine } from '../science/mriSlice.js';
import { ecgTrace } from '../science/scanSlice.js';

/** Canvas size for a window ({ u, v } in meters): the long side `long` pixels, the short side to match. */
export function mriCanvasSize(frame, long = 720) {
  const w = frame.u[1] - frame.u[0];
  const h = frame.v[1] - frame.v[0];
  const s = long / Math.max(w, h);
  return { width: Math.round((w * s) / 2) * 2, height: Math.round((h * s) / 2) * 2, scale: s };
}

/** A grey from 0–1, through the scanner's window (contrast stretched a little). */
function grey(x) {
  const g = Math.round(255 * Math.min(1, Math.max(0, (x - 0.02) / 0.96)));
  return `rgb(${g},${g},${g})`;
}

/** Deterministic noise, so the same slice draws the same grain. */
function noise(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/**
 * Paint `slice` on `canvas` (sized by mriCanvasSize) with weighting 'T1' or 'T2'.
 * `names` prints the labels; `index` and `count` number the slice as a series does.
 */
export function paintMri(canvas, slice, { weighting = 'T1', names = true, index = 1, count = 1, scratch, overlay = true, beat = null, scout = null } = {}) {
  const frame = slice.view ?? slice.frame;
  const W = canvas.width;
  const H = canvas.height;
  const s = W / (frame.u[1] - frame.u[0]);
  const X = (u) => (u - frame.u[0]) * s;
  const Y = (v) => (v - frame.v[0]) * s;
  // Draw the tissue on a scratch canvas, then copy it across softened.
  const work = scratch ?? canvas.ownerDocument?.createElement('canvas') ?? canvas;
  work.width = W;
  work.height = H;
  const g = work.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.lineJoin = 'round';
  const trace = (loop) => {
    g.moveTo(X(loop[0][0]), Y(loop[0][1]));
    for (let i = 1; i < loop.length; i++) g.lineTo(X(loop[i][0]), Y(loop[i][1]));
    g.closePath();
  };
  for (const step of slice.steps) {
    const color = grey(SIGNAL[step.tissue][weighting]);
    if (step.how === 'edge') {
      g.strokeStyle = color;
      g.lineWidth = Math.max(1, step.width * s);
      g.beginPath();
      for (const loop of step.loops) trace(loop);
      g.stroke();
      continue;
    }
    g.fillStyle = color;
    if (step.how === 'ring') {
      g.beginPath();
      for (const loop of step.loops) trace(loop);
      g.fill('evenodd');
    } else {
      for (const loop of step.loops) {
        g.beginPath();
        trace(loop);
        g.fill();
      }
    }
  }
  const ctx = canvas.getContext('2d');
  if (work !== canvas) {
    ctx.save();
    if (weighting === 'dwi') {
      // A diffusion scan is taken fast, in coarse pixels about 2 mm across: shrink and stretch it back.
      const k = Math.max(1, Math.round(0.002 * s));
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(work, 0, 0, W, H, 0, 0, Math.ceil(W / k), Math.ceil(H / k));
      ctx.filter = 'blur(1.2px)';
      ctx.drawImage(canvas, 0, 0, Math.ceil(W / k), Math.ceil(H / k), 0, 0, W, H);
    } else {
      ctx.filter = 'blur(0.7px)';
      ctx.drawImage(work, 0, 0);
    }
    ctx.restore();
  }
  // Grain (Rician: the magnitude of a signal with noise in both channels) and coil shading.
  const img = ctx.getImageData(0, 0, W, H);
  const px = img.data;
  const rand = noise(Math.round(slice.depth * 1e4) + (weighting === 'T2' ? 7 : 0));
  // Diffusion pictures carry far less signal, so their grain is coarser.
  const grain = weighting === 'dwi' ? 0.085 : 0.045;
  // Tissue is never perfectly even: a soft, coarse mottle, about 6 mm across.
  const cell = Math.max(4, Math.round(0.006 * s));
  const gw = Math.ceil(W / cell) + 2;
  const gh = Math.ceil(H / cell) + 2;
  const grid = new Float32Array(gw * gh).map(() => (rand() - 0.5) * 0.09);
  const mottle = (x, y) => {
    const gx = x / cell;
    const gy = y / cell;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const at = (i, j) => grid[(y0 + j) * gw + x0 + i];
    return at(0, 0) * (1 - fx) * (1 - fy) + at(1, 0) * fx * (1 - fy) + at(0, 1) * (1 - fx) * fy + at(1, 1) * fx * fy;
  };
  const cx = W / 2;
  const cy = H / 2;
  const r2 = (cx * cx + cy * cy) * 0.55;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const a = px[i] / 255;
      const coil = 0.86 + 0.22 * Math.min(1, ((x - cx) ** 2 + (y - cy) ** 2) / r2);
      const n1 = (rand() + rand() + rand() - 1.5) * grain;
      const n2 = (rand() + rand() + rand() - 1.5) * grain;
      const m = Math.hypot(a * coil * (1 + mottle(x, y)) + n1, n2);
      const v = Math.max(0, Math.min(255, Math.round(m * 255)));
      px[i] = v;
      px[i + 1] = v;
      px[i + 2] = v;
      px[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  if (overlay) printOverlay(ctx, slice, { weighting, names, index, count, s, X, Y, beat, scout });
}

/**
 * Copy a picture painted with `overlay: false` from `from` onto `canvas` and print
 * the scanner's text over it, so one costly paint serves both a bare and a printed copy.
 */
export function printMri(canvas, from, slice, { weighting = 'T1', names = true, index = 1, count = 1, beat = null, scout = null } = {}) {
  const frame = slice.view ?? slice.frame;
  const s = canvas.width / (frame.u[1] - frame.u[0]);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(from, 0, 0);
  printOverlay(ctx, slice, { weighting, names, index, count, s, X: (u) => (u - frame.u[0]) * s, Y: (v) => (v - frame.v[0]) * s, beat, scout });
}

function printOverlay(ctx, slice, { weighting, names, index, count, s, X, Y, beat, scout }) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const plane = PLANES[slice.plane];
  const w = WEIGHTING[weighting];
  const font = (px, weight = 600) => `${weight} ${px}px Archivo, "Helvetica Neue", Arial, sans-serif`;
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(235,240,245,0.92)';
  ctx.font = font(15, 700);
  ctx.textAlign = 'left';
  ctx.fillText(`${slice.angio ? 'MIP' : plane.name} · ${w.name}`, 12, 10);
  ctx.font = font(12, 500);
  ctx.fillStyle = 'rgba(200,210,220,0.8)';
  ctx.fillText(`${w.sequence}  TR ${w.tr}  TE ${w.te}`, 12, 30);
  if (beat) printEcg(ctx, beat);
  if (scout) printScout(ctx, scout, slice, weighting);
  ctx.textAlign = 'right';
  ctx.fillText(`Im ${index}/${count}`, W - 12, 12);
  if (slice.angio) ctx.fillText(`Turned ${Math.round((slice.angio.angle * 180) / Math.PI)}°`, W - 12, 30);
  else ctx.fillText(`${slice.plane === 'axial' ? 'Height' : slice.plane === 'coronal' ? 'Depth' : 'Side'} ${(slice.depth * 100).toFixed(1)} cm`, W - 12, 30);
  // The side letters at the middle of each edge.
  ctx.font = font(16, 700);
  ctx.fillStyle = 'rgba(255,214,90,0.9)';
  ctx.textAlign = 'left';
  const marks = slice.marks ?? plane.marks;
  ctx.textBaseline = 'middle';
  ctx.fillText(marks.left, 8, H / 2);
  ctx.textAlign = 'right';
  ctx.fillText(marks.right, W - 8, H / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(marks.top, W / 2, 52);
  ctx.textBaseline = 'bottom';
  ctx.fillText(marks.bottom, W / 2, H - 8);
  // A 10 cm bar, bottom right (the side letter sits bottom middle).
  const bar = 0.1 * s;
  const x0 = W - 14 - bar;
  ctx.strokeStyle = 'rgba(235,240,245,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, H - 18);
  ctx.lineTo(x0 + bar, H - 18);
  for (let k = 0; k <= 10; k++) {
    const x = x0 + (bar * k) / 10;
    ctx.moveTo(x, H - 18);
    ctx.lineTo(x, H - (k % 5 ? 22 : 26));
  }
  ctx.stroke();
  ctx.font = font(11, 600);
  ctx.fillStyle = 'rgba(235,240,245,0.85)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('10 cm', x0 + bar, H - 28);
  if (!names) return;
  // Names, each on a dark tag with a dot at the structure.
  ctx.font = font(12, 700);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const placed = [];
  for (const n of slice.names.slice(0, 9)) {
    const x = X(n.at[0]);
    const y = Y(n.at[1]);
    const tw = ctx.measureText(n.text).width + 12;
    const tx = Math.min(W - tw - 6, x + 8);
    if (placed.some(([px, py]) => Math.abs(px - tx) < tw && Math.abs(py - y) < 20)) continue;
    placed.push([tx, y]);
    ctx.fillStyle = 'rgba(255,214,90,0.95)';
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(8,12,16,0.72)';
    ctx.fillRect(tx, y - 10, tw, 20);
    ctx.fillStyle = 'rgba(255,236,170,0.98)';
    ctx.fillText(n.text, tx + 6, y + 0.5);
  }
}

/** A mask of the body's outline on the slice (white inside the skin, black outside), for the slice shown in the cut. */
export function paintMask(canvas, slice) {
  const frame = slice.view ?? slice.frame;
  const g = canvas.getContext('2d');
  const s = canvas.width / (frame.u[1] - frame.u[0]);
  g.fillStyle = '#000';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#fff';
  const skin = slice.steps.find((x) => x.tissue === 'fat');
  for (const loop of skin?.loops ?? []) {
    g.beginPath();
    g.moveTo((loop[0][0] - frame.u[0]) * s, (loop[0][1] - frame.v[0]) * s);
    for (const [u, v] of loop) g.lineTo((u - frame.u[0]) * s, (v - frame.v[0]) * s);
    g.closePath();
    g.fill();
  }
}

/**
 * Print the "Find it" practice over a printed slice: a lettered disc on each choice,
 * and once answered the right structure outlined green (and a wrong pick red), with a
 * question bar at the bottom left. `quiz` = { question: { target, choices }, n, total,
 * score, answered: { picked, right } | null, done }.
 */
export function printQuiz(canvas, slice, quiz) {
  const frame = slice.view ?? slice.frame;
  const s = canvas.width / (frame.u[1] - frame.u[0]);
  const X = (u) => (u - frame.u[0]) * s;
  const Y = (v) => (v - frame.v[0]) * s;
  const ctx = canvas.getContext('2d');
  const H = canvas.height;
  const font = (px, weight = 700) => `${weight} ${px}px Archivo, "Helvetica Neue", Arial, sans-serif`;
  const q = quiz.question;
  if (q && !quiz.done) {
    const outline = (loops, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (const loop of loops ?? []) {
        ctx.moveTo(X(loop[0][0]), Y(loop[0][1]));
        for (const [u, v] of loop) ctx.lineTo(X(u), Y(v));
        ctx.closePath();
      }
      ctx.stroke();
    };
    const a = quiz.answered;
    if (a) {
      const picked = q.choices.find((c) => c.text === a.picked) ?? slice.names.find((n) => n.text === a.picked);
      if (!a.right && picked) outline(picked.loops, 'rgba(255,96,86,0.95)');
      outline(q.choices.find((c) => c.text === q.target)?.loops, 'rgba(96,230,140,0.98)');
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const c of q.choices) {
      const x = X(c.at[0]);
      const y = Y(c.at[1]);
      const isTarget = a && c.text === q.target;
      ctx.fillStyle = isTarget ? 'rgba(96,230,140,0.98)' : 'rgba(255,214,90,0.96)';
      ctx.beginPath();
      ctx.arc(x, y, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(8,12,16,0.85)';
      ctx.stroke();
      ctx.fillStyle = '#0b0f14';
      ctx.font = font(22, 800);
      ctx.fillText(c.letter, x, y + 0.5);
      if (a) {
        // Once answered, every letter says what it was.
        ctx.font = font(18, 700);
        const tw = ctx.measureText(c.text).width + 12;
        ctx.fillStyle = 'rgba(8,12,16,0.78)';
        ctx.fillRect(x + 23, y - 14, tw, 28);
        ctx.fillStyle = isTarget ? 'rgba(160,255,190,1)' : 'rgba(255,236,170,0.98)';
        ctx.textAlign = 'left';
        ctx.fillText(c.text, x + 29, y + 0.5);
        ctx.textAlign = 'center';
      }
    }
  }
  // The question bar.
  const line1 = quiz.done ? `${quiz.score} of ${quiz.total}` : q ? `Find the ${q.target.toLowerCase()}` : 'Move to a slice with more in it';
  const line2 = quiz.done ? 'Round over' : `Question ${quiz.n} of ${quiz.total} · Score ${quiz.score}`;
  ctx.font = font(30, 800);
  const w = Math.max(ctx.measureText(line1).width, 220) + 30;
  ctx.fillStyle = 'rgba(8,12,16,0.8)';
  ctx.fillRect(10, H - 92, w, 80);
  ctx.fillStyle = quiz.answered ? (quiz.answered.right ? 'rgba(96,230,140,1)' : 'rgba(255,120,110,1)') : 'rgba(255,214,90,1)';
  ctx.fillRect(10, H - 92, 5, 80);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(255,240,200,1)';
  ctx.fillText(line1, 24, H - 84);
  ctx.font = font(17, 600);
  ctx.fillStyle = 'rgba(200,210,220,0.9)';
  ctx.fillText(line2, 24, H - 44);
}

/**
 * The ECG a cine scan is timed from: one beat of trace across the top left, a bright
 * cursor at this moment of the beat, the heart rate and whether the heart is squeezing.
 * `beat` = { phase (0–1), bpm }.
 */
function printEcg(ctx, { phase, bpm }) {
  const x0 = 12;
  const w = Math.min(230, ctx.canvas.width * 0.36);
  const top = 50;
  const mid = top + 24;
  ctx.save();
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(110,240,150,0.9)';
  ctx.beginPath();
  for (let i = 0; i <= w; i++) {
    const y = mid - ecgTrace(i / w) * 20;
    if (i) ctx.lineTo(x0 + i, y);
    else ctx.moveTo(x0, y);
  }
  ctx.stroke();
  const p = ((phase % 1) + 1) % 1;
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(x0 + p * w - 1, top, 2, 34);
  const squeezing = cineSqueeze(p) > 0.05 && p < 0.38;
  ctx.font = '600 12px Archivo, "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(110,240,150,0.95)';
  ctx.fillText(`HR ${Math.round(bpm)}   ${squeezing ? 'Systole: squeezing' : p >= 0.38 && p < 0.6 ? 'Relaxing' : 'Diastole: filling'}`, x0, top + 38);
  ctx.restore();
}

/**
 * The scout in the top right corner: a small picture down the middle of the body on
 * another plane, framed, with a yellow line where this slice lies, as a scanner shows
 * where on its localizer each slice was planned.
 */
function printScout(ctx, scout, slice, weighting) {
  const W = ctx.canvas.width;
  const view = scout.view;
  const vw = view.u[1] - view.u[0];
  const vh = view.v[1] - view.v[0];
  const boxH = Math.min(150, ctx.canvas.height * 0.26);
  const k = Math.min(boxH / vh, (W * 0.22) / vw);
  const w = vw * k;
  const h = vh * k;
  const x0 = W - 12 - w;
  const y0 = 52;
  const X = (u) => x0 + (u - view.u[0]) * k;
  const Y = (v) => y0 + (v - view.v[0]) * k;
  ctx.save();
  ctx.fillStyle = '#000';
  ctx.fillRect(x0, y0, w, h);
  ctx.beginPath();
  ctx.rect(x0, y0, w, h);
  ctx.clip();
  const tone = weighting === 'cine' || weighting === 'T2' ? weighting : 'T1';
  for (const step of scout.steps) {
    const g = Math.round(255 * Math.min(1, Math.max(0, SIGNAL[step.tissue][tone] * 0.85)));
    ctx.fillStyle = `rgb(${g},${g},${g})`;
    ctx.beginPath();
    for (const loop of step.loops) {
      ctx.moveTo(X(loop[0][0]), Y(loop[0][1]));
      for (let i = 1; i < loop.length; i++) ctx.lineTo(X(loop[i][0]), Y(loop[i][1]));
      ctx.closePath();
    }
    ctx.fill(step.how === 'ring' ? 'evenodd' : 'nonzero');
  }
  const line = scoutLine(scout, slice.plane, slice.depth);
  ctx.strokeStyle = 'rgba(255,214,90,0.98)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (line.axis === 'u') {
    ctx.moveTo(X(line.at), y0);
    ctx.lineTo(X(line.at), y0 + h);
  } else {
    ctx.moveTo(x0, Y(line.at));
    ctx.lineTo(x0 + w, Y(line.at));
  }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(200,210,220,0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 - 0.5, y0 - 0.5, w + 1, h + 1);
  ctx.font = '600 10px Archivo, "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(200,210,220,0.8)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText('Scout', W - 12, y0 + h + 3);
}

/** The calipers: a dot at each point, the line between and its length in centimeters. */
export function printRuler(canvas, slice, points) {
  const frame = slice.view ?? slice.frame;
  const s = canvas.width / (frame.u[1] - frame.u[0]);
  const X = (u) => (u - frame.u[0]) * s;
  const Y = (v) => (v - frame.v[0]) * s;
  const ctx = canvas.getContext('2d');
  ctx.save();
  const [a, b] = points;
  if (b) {
    ctx.strokeStyle = 'rgba(111,227,255,0.95)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(X(a[0]), Y(a[1]));
    ctx.lineTo(X(b[0]), Y(b[1]));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const p of points) {
    const x = X(p[0]);
    const y = Y(p[1]);
    ctx.strokeStyle = 'rgba(111,227,255,1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 7, y);
    ctx.lineTo(x + 7, y);
    ctx.moveTo(x, y - 7);
    ctx.lineTo(x, y + 7);
    ctx.stroke();
  }
  if (b) {
    const cm = Math.hypot(b[0] - a[0], b[1] - a[1]) * 100;
    const text = `${cm.toFixed(1)} cm`;
    ctx.font = '700 16px Archivo, "Helvetica Neue", Arial, sans-serif';
    const tw = ctx.measureText(text).width + 14;
    // The tag sits just past and below the outer end of the line, clear of what was measured and its name.
    const [l, r] = X(a[0]) <= X(b[0]) ? [a, b] : [b, a];
    const past = X(r[0]) + 12;
    const mx = past + tw <= canvas.width - 6 ? past : Math.max(6, X(l[0]) - 12 - tw);
    const my = Math.min(canvas.height - 30, Math.max(6, Y((past + tw <= canvas.width - 6 ? r : l)[1]) + 10));
    ctx.fillStyle = 'rgba(8,12,16,0.82)';
    ctx.fillRect(mx, my, tw, 24);
    ctx.fillStyle = 'rgba(160,240,255,1)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, mx + 7, my + 12.5);
  }
  ctx.restore();
}
