// Tier 1: an MRI scan of the whole measured body. 1 scene unit = 1 m.
//
// Radiologists read an MRI as a stack of thin slices, scrolling through them
// and building the body back up in their heads. Here the slice is cut through
// the real body (BodyParts3D): the part of the body on your side of the slice
// is taken away, the scan picture stands in the cut exactly where it was taken,
// and a light box beside the body shows the same picture large, as the scanner
// prints it. Scroll the slice through the body, turn the plane (axial, coronal,
// sagittal) and switch the weighting (T1, T2) to see which tissues light up.
import * as THREE from 'three/webgpu';
import { materialBank, pick, disposeTree, COLORS } from './kit.js';
import { bodyParts } from './bodyMeshes.js';
import { PLANES, WEIGHTING, mriFrame, sliceBody, angioBody, sliceThrough, nameAt, beatSlice, cineSqueeze, scoutFor } from '../science/mriSlice.js';
import { paintMri, printMri, printQuiz, printRuler, paintMask, mriCanvasSize } from '../ui/mriPainter.js';
import { makeQuestion, verdict, LETTERS, ROUND } from '../science/mriQuiz.js';
import { FINDINGS, findingOf, placeFindings, withLesion } from '../science/mriFindings.js';

export const PLANE_TEXT = {
  axial: 'Axial slices cut straight across the body, like slices of bread, and are read as if from the feet: the patient’s right is on your left and the front is at the top.',
  coronal: 'Coronal slices cut from side to side, as if you stood the person against a wall and sliced parallel to it. You see them face to face, so their right is on your left.',
  sagittal: 'Sagittal slices cut from front to back. The one down the middle splits the body into right and left halves and shows the whole spine, the brain and the airway in one picture.',
};

export const WEIGHTING_TEXT = {
  T1: 'T1-weighted: fat is bright and water is dark. It shows anatomy crisply, so the fatty marrow in each bone shines and the fluid round the brain is black.',
  cine: 'Cine: a fast bright-blood scan, timed from the ECG, one picture for each moment of the beat, played as a film. Blood shines white and the heart wall is dark, so you watch the chambers empty as the wall thickens and squeezes, then fill again. Doctors measure how much blood each beat pumps out this way. Move to the Heart to see it best.',
  gad: 'T1 + contrast: a T1 scan a minute after gadolinium dye goes into a vein, with the fat signal switched off. The dye rides the blood, so the vessels and kidneys shine and each organ brightens with its blood supply, while fluid in a cyst stays black.',
  dwi: 'Diffusion (DWI): a fast scan that measures how freely water wanders. Where cells swell and crowd it, the water is held still and shines. A stroke lights up within minutes of starting, long before T1 or T2 show it, so this is the first scan doctors look at when someone may be having one. Free water, the fluid round the brain or in a cyst, stays dark.',
  mra: 'MR angiogram: a fast 3D scan as dye first rushes through the arteries, every slice stacked into one picture that keeps only the brightest point along each line of sight. Only the arteries show, the whole tree at once: the aorta and the arteries leaving it for the neck, arms, lungs, gut, kidneys and pelvis. Drag the slice bar to turn it round, as a doctor spins it to look for a narrowing or a bulge.',
  T2: 'T2-weighted: water is bright too. Fluid, the brain’s clear fluid, urine in the bladder, the jelly of the eye, lights up, which is why T2 is where swelling and many diseases show.',
};

/** Where each landmark sits, for the preset buttons: card, and for a pair, which side (right, x < 0). */
const LANDMARKS = [
  { label: 'Brain', card: 'brain', text: 'The brain: grey matter on the folds, white matter beneath them, and dark or bright fluid in a thin rim under the skull, depending on the weighting.' },
  { label: 'Heart', card: 'heart', text: 'The chest: the heart between the black lungs. Flowing blood in the chambers and the aorta leaves no signal, so they show black (a flow void).' },
  { label: 'Liver', card: 'liver', text: 'The upper abdomen: the liver fills the right side, under the dome of the diaphragm. On T1 it is a little brighter than the spleen; on T2 darker.' },
  { label: 'Kidneys', card: 'kidney', right: true, text: 'The kidneys sit against the back muscles on either side of the spine, cushioned in bright fat.' },
  { label: 'Pelvis', card: 'urinary-system', match: /bladder/i, text: 'The pelvis: the bladder in front, black on T1 and white on T2 because it holds urine, inside the ring of the hip bones.' },
  { label: 'Knees', card: 'patella', right: true, text: 'The knee: the thigh and shin bones meet, their fatty marrow bright on T1, inside a black shell of hard bone.' },
];

function centerOf(parts, { card, match, right }) {
  const hit = parts.filter((p) => p.extras.card === card && (!match || match.test(p.extras.label)) && p.extras.tissue !== 'vessel' && p.extras.tissue !== 'vein');
  const c = [0, 0, 0];
  let n = 0;
  for (const p of hit) {
    const a = p.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 9) {
      if (right && a[i] > 0) continue;
      c[0] += a[i];
      c[1] += a[i + 1];
      c[2] += a[i + 2];
      n++;
    }
  }
  return n ? c.map((x) => x / n) : null;
}

/** How the body turns so the cut face looks at you, for each plane (a little off square, to see it is a body). */
const FACING = {
  axial: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.95, -0.45, 0, 'YXZ')),
  coronal: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, -0.28, 0, 'YXZ')),
  sagittal: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, -Math.PI / 2 + 0.3, 0, 'YXZ')),
};

/**
 * Where the body stands for each plane: [x, y, scale]. Upright (coronal, sagittal) it
 * stands a little smaller, lower and to the right, clear of the plate's title, with its
 * head inside the frame; lying (axial) it fills the plate.
 */
const PLACE = { axial: [0, 0, 1], coronal: [0.1, -0.07, 0.88], sagittal: [0.12, -0.07, 0.88] };

/** Which side of the slice is kept: the plane's normal points into what stays. */
const KEEP = { axial: 1, coronal: -1, sagittal: -1 };

const TISSUE_COLOR = {
  bone: COLORS.bone,
  enamel: 0xf4efe2,
  cartilage: COLORS.cartilage,
  vessel: COLORS.artery,
  vein: COLORS.vein,
  myocardium: 0xb8475a,
  lung: COLORS.lung,
  brain: 0xe6b9b4,
  sclera: 0xf2f0ea,
  nerve: COLORS.nerve,
};
const ORGAN_COLOR = { liver: 0x8f3b2f, spleen: 0x7a2f45, kidney: 0x9a4040, stomach: 0xdc9a86, 'small-intestine': 0xe0a48c, 'large-intestine': 0xc99278, pancreas: 0xe0b27a, gallbladder: 0x6f9a52, 'urinary-system': 0xe0c070, thymus: 0xe2c0a0 };

export function buildMriScan({ reducedMotion = false, random = Math.random } = {}) {
  const parts = bodyParts();
  const M = materialBank();
  const root = new THREE.Group();
  if (!parts) {
    // Until the body's anatomy arrives: an empty light box.
    const box = pick(new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), M.basic(0x0a0e12)), 'mri', 'The light box, waiting for the scan');
    root.add(box);
    return { root, metersPerUnit: 1, frameWidth: 1.2, detailed: false, update() {}, dispose: () => { box.geometry.dispose(); M.dispose(); } };
  }

  const skin = parts.find((p) => p.extras.card === 'skin' && p.extras.tissue === 'skin');
  skin.geometry.computeBoundingBox();
  const center = skin.geometry.boundingBox.getCenter(new THREE.Vector3());

  // The body, centered on its middle so it turns about it, inside a group that clips it at the slice.
  const pivot = new THREE.Group();
  root.add(pivot);
  const clipper = new THREE.ClippingGroup();
  const body = new THREE.Group();
  body.position.copy(center).negate();
  clipper.add(body);
  pivot.add(body.parent);
  const keepPlane = new THREE.Plane();
  clipper.clippingPlanes = [keepPlane];
  const glass = M(0xe9c6b0, { roughness: 0.35, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  for (const part of parts) {
    const { tissue, card, label } = part.extras;
    if (tissue === 'muscle' || tissue === 'tendon') continue; // the slice shows them; the 3D body shows bones and organs in glass
    let material;
    if (card === 'skin' && tissue === 'skin') material = glass;
    else if (tissue === 'skin') continue;
    else if (tissue === 'organ') material = M(ORGAN_COLOR[card] ?? 0xc98a7a, { roughness: 0.5, side: THREE.DoubleSide });
    else material = M(TISSUE_COLOR[tissue] ?? 0xd0a090, { roughness: 0.5, side: THREE.DoubleSide });
    const mesh = pick(new THREE.Mesh(part.geometry, material), card, label);
    if (material === glass) mesh.renderOrder = 3;
    body.add(mesh);
  }

  // The scan picture, drawn on a canvas, shown twice: bare in the cut, and printed with
  // the scanner's text and names, large on the light box.
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
  const bare = typeof document === 'undefined' ? null : document.createElement('canvas');
  const scratch = typeof document === 'undefined' ? null : document.createElement('canvas');
  const texture = canvas ? new THREE.CanvasTexture(canvas) : new THREE.Texture();
  const bareTexture = bare ? new THREE.CanvasTexture(bare) : new THREE.Texture();
  for (const tx of [texture, bareTexture]) {
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 4;
  }
  // In the cut, only the body's own outline shows: a mask makes the air round it clear.
  const maskCanvas = typeof document === 'undefined' ? null : document.createElement('canvas');
  const maskTexture = maskCanvas ? new THREE.CanvasTexture(maskCanvas) : new THREE.Texture();
  const sliceGeo = new THREE.PlaneGeometry(1, 1);
  const inCut = pick(new THREE.Mesh(sliceGeo, M.basic(0xffffff, { map: bareTexture, alphaMap: maskTexture, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false })), 'mri', 'The MRI slice, where it was taken');
  inCut.matrixAutoUpdate = false;
  inCut.renderOrder = 10; // over the glass skin and the ghost: what lay in front of it is cut away
  inCut.material.depthTest = false;
  // Outside the clipping group (it lies on the cut), but placed and turned just like the body.
  const unclipped = new THREE.Group();
  unclipped.position.copy(body.position);
  unclipped.add(inCut);
  pivot.add(unclipped);
  // A ghost of the whole body, so the slice can be seen in its place even where the body is cut away.
  const ghost = new THREE.Mesh(skin.geometry, M(0xbfd8e8, { roughness: 0.6, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }));
  ghost.renderOrder = 4;
  ghost.raycast = () => {};
  unclipped.add(ghost);
  const edgeGeo = new THREE.EdgesGeometry(sliceGeo);
  const edge = new THREE.LineSegments(edgeGeo, M.line(0x6fe3ff, { toneMapped: false, transparent: true, opacity: 0.55 }));
  inCut.add(edge);

  const SCREEN_H = 0.7;
  const lightBox = new THREE.Group();
  root.add(lightBox);
  const screen = pick(new THREE.Mesh(sliceGeo, M.basic(0xffffff, { map: texture, toneMapped: false })), 'mri', 'The MRI slice on the light box');
  const bezel = new THREE.Mesh(sliceGeo, M.basic(0x0b0f14));
  bezel.position.z = -0.004;
  lightBox.add(bezel, screen);

  // The state: plane, slice position, weighting, names.
  const frames = Object.fromEntries(Object.keys(PLANES).map((id) => [id, mriFrame(parts, id)]));
  const spots = LANDMARKS.map((l) => ({ ...l, at: centerOf(parts, l) })).filter((l) => l.at);
  // Findings: one drawn in (or hidden, as a mystery case to name).
  const lesionAt = placeFindings((card, right) => centerOf(parts, { card, right }));
  let findingId = 'none';
  // Measure: up to two points on the picture, in image meters, cleared when the slice moves.
  let ruler = [];
  let rulerOn = '';
  const measuring = () => practiceGroup.value === 'measure';
  let mystery = null;
  const withFinding = (cut) => {
    const f = findingOf(mystery ?? findingId);
    return withLesion(cut, f, lesionAt[f.id], { named: !mystery });
  };
  let planeId = 'axial';
  let t = 0.73;
  let weighting = 'T1';
  let namesOn = true;
  let slice = null;
  let dirty = true;
  let sinceCut = 1;
  const COUNT = 200;
  const facing = FACING.axial.clone();

  function placeSlice() {
    // An angiogram has no cut: the whole body stands whole, with no slab in it.
    inCut.visible = !slice.angio;
    if (slice.angio) {
      keepPlane.normal.set(0, 0, 1);
      keepPlane.constant = 10;
      keepLocal.copy(keepPlane);
      return;
    }
    const plane = PLANES[planeId];
    const view = slice.view;
    const U = new THREE.Vector3(...plane.right);
    const Vd = new THREE.Vector3(...plane.down);
    const N = new THREE.Vector3(...plane.normal);
    const up = Vd.clone().negate();
    const out = new THREE.Vector3().crossVectors(U, up);
    const uc = (view.u[0] + view.u[1]) / 2;
    const vc = (view.v[0] + view.v[1]) / 2;
    const at = U.clone().multiplyScalar(uc).addScaledVector(Vd, vc).addScaledVector(N, slice.depth);
    const m = new THREE.Matrix4().makeBasis(U.multiplyScalar(view.u[1] - view.u[0]), up.multiplyScalar(view.v[1] - view.v[0]), out);
    m.setPosition(at);
    inCut.matrix.copy(m);
    // The slab's outline helps read an axial cut lying in the body; on an upright cut it is only a frame round the air.
    edge.visible = planeId === 'axial';
    inCut.matrixWorldNeedsUpdate = true;
    // Keep what lies beyond the slice; take away what lies toward you.
    keepPlane.normal.set(...plane.normal).multiplyScalar(KEEP[planeId]);
    keepPlane.constant = -KEEP[planeId] * (slice.depth + KEEP[planeId] * 0.002);
    keepLocal.copy(keepPlane);
  }
  const keepLocal = new THREE.Plane();

  // Each plane's scout is cut once, the first time it is needed.
  const scouts = {};
  const scoutOf = (id) => (scouts[id] ??= scoutFor(parts, id));
  let sinceMask = true; // the mask follows the skin, which does not beat: drawn once per slice
  function recut(ready = null) {
    dirty = false;
    sinceCut = 0;
    // An angiogram is not a slice: the bar turns the whole projected tree, a half turn end to end.
    slice = ready ?? (weighting === 'mra' ? angioBody(parts, (t - 0.5) * Math.PI) : withFinding(sliceBody(parts, planeId, t, frames[planeId])));
    // The calipers stay through a change of weighting, but not to another slice.
    if (`${planeId}:${slice.depth}` !== rulerOn) ruler = [];
    rulerOn = `${planeId}:${slice.depth}`;
    sinceMask = true;
    placeSlice();
    // Moved to another slice mid-question: ask again about what this one shows.
    if (quiz?.reask) {
      quiz.reask = false;
      quiz.question = makeQuestion(slice, random, quiz.asked);
      quiz.answered = null;
    }
    paint();
  }

  // The beat, for cine: a resting heart rate, one frame of the film about every 70 ms.
  const BPM = 64;
  let phase = 0.8; // still pictures (and reduced motion) show the heart relaxed and full
  let sincePaint = 0;
  function paint() {
    sincePaint = 0;
    if (!canvas) return;
    const cine = weighting === 'cine';
    // A cine picture is coarser (fast, so fewer pixels), which also keeps the film smooth here.
    const size = mriCanvasSize(slice.view, cine ? 480 : 720);
    if (canvas.width !== size.width || canvas.height !== size.height) {
      canvas.width = size.width;
      canvas.height = size.height;
      bare.width = size.width;
      bare.height = size.height;
      maskCanvas.width = size.width;
      maskCanvas.height = size.height;
      sinceMask = true;
      texture.dispose(); // a new size needs a new texture on the GPU
      bareTexture.dispose();
      maskTexture.dispose();
    }
    if (sinceMask) {
      paintMask(maskCanvas, slice);
      maskTexture.needsUpdate = true;
      sinceMask = false;
    }
    const series = { weighting, names: namesOn && !quiz, index: Math.round(t * (COUNT - 1)) + 1, count: COUNT, beat: cine ? { phase, bpm: BPM } : null, scout: weighting === 'mra' ? null : scoutOf(planeId) };
    const now = cine ? beatSlice(slice, cineSqueeze(phase)) : slice;
    paintMri(bare, now, { ...series, scratch, overlay: false });
    printMri(canvas, bare, now, series);
    if (quiz) printQuiz(canvas, slice, quiz);
    if (ruler.length) printRuler(canvas, slice, ruler);
    texture.needsUpdate = true;
    bareTexture.needsUpdate = true;
    const aspect = canvas.width / canvas.height;
    // A tall picture (a whole body, upright) gets a taller screen, so it reads at the same size.
    const h = aspect > 1.2 ? SCREEN_H / aspect * 1.25 : aspect < 0.9 ? SCREEN_H * 1.45 : SCREEN_H;
    screen.scale.set(h * aspect, h, 1);
    bezel.scale.set(h * aspect + 0.05, h + 0.05, 1);
  }

  function setPresetValues() {
    for (const p of controls.presets) p.value = Math.min(1, Math.max(0, sliceThrough(frames[planeId], spots.find((s) => s.label === p.label).at)));
  }

  const planeGroup = {
    label: 'Plane',
    options: Object.entries(PLANES).map(([id, p]) => ({ label: p.name, value: id })),
    value: planeId,
    set(v) {
      // Keep the slice at the same landmark when the plane turns: start from the middle of the body's depth.
      planeId = v;
      planeGroup.value = v;
      t = v === 'axial' ? t : 0.5;
      controls.value = t;
      facing.copy(FACING[v]);
      place = placeAt(v);
      setPresetValues();
      dirty = true;
      if (quiz && !quiz.done && !quiz.answered) quiz.reask = true;
      return PLANE_TEXT[v];
    },
  };
  const weightingGroup = {
    label: 'Weighting',
    options: [
      { label: 'T1', value: 'T1' },
      { label: 'T2', value: 'T2' },
      { label: 'Cine', value: 'cine' },
      { label: 'T1+C', value: 'gad' },
      { label: 'DWI', value: 'dwi' },
      { label: 'MRA', value: 'mra' },
    ],
    value: weighting,
    set(v) {
      weighting = v;
      weightingGroup.value = v;
      dirty = true;
      // With dye, a finding on show says how it takes the dye (a mystery case keeps its secret).
      const shown = !mystery ? findingOf(findingId) : null;
      const note = v === 'gad' ? shown?.dye : v === 'dwi' ? shown?.diffusion : null;
      return note ? `${WEIGHTING_TEXT[v]} ${note}` : WEIGHTING_TEXT[v];
    },
  };
  const namesGroup = {
    label: 'Names',
    options: [
      { label: 'Names on', value: 'on' },
      { label: 'Names off', value: 'off' },
    ],
    value: 'on',
    set(v) {
      namesOn = v === 'on';
      namesGroup.value = v;
      dirty = true;
      return namesOn ? 'Names on: the larger structures the slice cuts are named on the picture.' : 'Names off. Name what you see yourself: start from the black lungs, the white marrow of the bones and the spine at the back, and work out from there.';
    },
  };

  // "Find it": a round of questions on slices the scanner picks, names hidden.
  let quiz = null;
  const ask = () => `Question ${quiz.n} of ${quiz.total}: which letter is the ${quiz.question.target.toLowerCase()}? Tap it on the picture, or press its letter under Answer.`;
  function nextQuestion() {
    quiz.n += 1;
    quiz.answered = null;
    quiz.wait = 0;
    // Pick a landmark at random (any but the last), near its slice, until it shows enough to ask about.
    for (let tries = 0; tries < 24; tries++) {
      const spot = spots[Math.floor(random() * spots.length)];
      if (spots.length > 1 && spot.label === quiz.lastSpot) continue;
      const at = Math.min(1, Math.max(0, sliceThrough(frames[planeId], spot.at) + (random() - 0.5) * 0.03));
      const cut = sliceBody(parts, planeId, at, frames[planeId]);
      const question = makeQuestion(cut, random, quiz.asked);
      if (!question) continue;
      quiz.lastSpot = spot.label;
      quiz.question = question;
      quiz.asked.push(question.target);
      t = at;
      controls.value = at;
      recut(cut);
      controls.readout = ask();
      return controls.readout;
    }
    quiz.question = null;
    dirty = true;
    controls.readout = 'Nothing to ask about on this plane. Try another plane.';
    return controls.readout;
  }
  function startRound() {
    findingId = 'none';
    mystery = null;
    findingGroup.value = 'none';
    quiz = { n: 0, total: ROUND, score: 0, asked: [], question: null, answered: null, wait: 0, done: false, reask: false, lastSpot: null };
    return nextQuestion();
  }
  /** Answer the open question with a structure's name (from a tap) or a letter (from a button). */
  function answer(pickedName) {
    if (!quiz || quiz.done || quiz.answered || !quiz.question) return null;
    const q = quiz.question;
    if (!pickedName) return (controls.readout = 'Not on anything named. Tap inside one of the lettered structures.');
    const right = pickedName === q.target;
    if (right) quiz.score += 1;
    quiz.answered = { picked: pickedName, right };
    quiz.wait = 2.4;
    dirty = true;
    sinceCut = 1;
    const letter = q.choices.find((c) => c.text === q.target)?.letter;
    controls.readout = right ? `Right: that is the ${q.target.toLowerCase()}.` : `Not quite: that is the ${pickedName.toLowerCase()}. The ${q.target.toLowerCase()} is ${letter}, outlined in green.`;
    return controls.readout;
  }
  /** Add a caliper point; with two, say the distance between them. */
  function measure(at) {
    if (ruler.length >= 2) ruler = [];
    ruler.push(at);
    paint();
    if (ruler.length < 2) return 'First point set. Tap the second point.';
    const cm = Math.hypot(ruler[1][0] - ruler[0][0], ruler[1][1] - ruler[0][1]) * 100;
    const where = nameAt(slice, [(ruler[0][0] + ruler[1][0]) / 2, (ruler[0][1] + ruler[1][1]) / 2], 0.003);
    return `${cm.toFixed(1)} cm${where ? `, across the ${where.toLowerCase()}` : ''}. A radiologist writes every finding's size in the report, so the next scan can show whether it has grown.`;
  }
  const api = { measure };

  /** Move the slice to pass through a finding's middle, on the plane shown. */
  const goToLesion = (id) => {
    if (!lesionAt[id]) return;
    t = Math.min(1, Math.max(0, sliceThrough(frames[planeId], lesionAt[id])));
    controls.value = t;
  };
  const findingGroup = {
    label: 'Finding',
    options: FINDINGS.map((f) => ({ label: f.label, value: f.id })),
    value: 'none',
    set(v) {
      dirty = true;
      if (mystery) {
        // A guess at the mystery case: say whether it was right, then name what it was.
        const was = findingOf(mystery);
        mystery = null;
        findingId = was.id;
        findingGroup.value = was.id;
        practiceGroup.value = 'explore';
        return `${v === was.id ? 'Right' : `Not quite: you said ${findingOf(v).name.toLowerCase()}`}. This is a ${was.name.toLowerCase()}. ${was.look}`;
      }
      if (quiz) {
        quiz = null;
        practiceGroup.value = 'explore';
      }
      findingId = v;
      findingGroup.value = v;
      goToLesion(v);
      const f = findingOf(v);
      if (!f.look) return 'No finding: a healthy body, every organ its usual grey. Pick a finding to draw one in, then compare the weightings.';
      const note = weighting === 'gad' ? f.dye : weighting === 'dwi' ? f.diffusion : null;
      return note ? `${f.look} ${note}` : f.look;
    },
  };
  const practiceGroup = {
    label: 'Practice',
    options: [
      { label: 'Explore', value: 'explore' },
      { label: 'Find it', value: 'find' },
      { label: 'Mystery case', value: 'mystery' },
      { label: 'Measure', value: 'measure' },
    ],
    value: 'explore',
    set(v) {
      practiceGroup.value = v;
      if (v === 'find') return startRound();
      quiz = null;
      ruler = [];
      dirty = true;
      if (v === 'measure') {
        if (mystery) {
          mystery = null;
          findingGroup.value = findingId;
        }
        return 'Measure: tap two points on the light box picture and read the distance between them, as a radiologist sizes a finding with calipers. Tap again to start a new measurement.';
      }
      if (v === 'mystery') {
        const others = FINDINGS.filter((f) => f.card && lesionAt[f.id] && f.id !== (mystery ?? findingId));
        mystery = others[Math.min(others.length - 1, Math.floor(random() * others.length))].id;
        findingGroup.value = null;
        goToLesion(mystery);
        return 'Mystery case: something on this scan is not as it should be. Look at the slice, switch between the weightings, scroll a little either way, then press the Finding you think it is.';
      }
      if (mystery) {
        mystery = null;
        findingGroup.value = findingId;
      }
      return 'Explore: move through the slices with the names on, or turn them off and name what you see yourself.';
    },
  };
  const answerGroup = {
    label: 'Answer',
    options: LETTERS.map((l, i) => ({
      label: l,
      value: l,
      get hidden() {
        return !quiz?.question || i >= quiz.question.choices.length;
      },
    })),
    value: null,
    get hidden() {
      return !quiz || quiz.done || !quiz.question || Boolean(quiz.answered);
    },
    set(l) {
      const choice = quiz?.question?.choices.find((c) => c.letter === l);
      return answer(choice?.text ?? null) ?? controls.readout ?? '';
    },
  };

  const ends = () => PLANES[planeId].ends;
  const controls = {
    label: 'Slice',
    unit: '',
    min: 0,
    max: 1,
    step: 0.005,
    value: t,
    format: (v) => `Im ${Math.round(v * (COUNT - 1)) + 1}/${COUNT}`,
    presets: spots.map((s) => ({ label: s.label, value: 0 })),
    groups: [planeGroup, weightingGroup, namesGroup, findingGroup, practiceGroup, answerGroup],
    set(v) {
      const moved = v !== t;
      t = v;
      controls.value = v;
      dirty = true;
      if (quiz && !quiz.done && !quiz.answered && moved) {
        quiz.reask = true;
        return 'A new slice, so a new question: find the structure named at the bottom of the picture.';
      }
      const spot = spots.find((s) => Math.abs(sliceThrough(frames[planeId], s.at) - v) < 0.012);
      if (spot) return spot.text;
      const [from, to] = ends();
      return `${PLANES[planeId].name} slice ${Math.round(v * (COUNT - 1)) + 1} of ${COUNT}, from the ${from} to the ${to}. ${WEIGHTING[weighting].rule}.`;
    },
  };
  setPresetValues();
  // Start on the chest, the slice most people know from pictures.
  t = controls.presets.find((p) => p.label === 'Heart')?.value ?? t;
  controls.value = t;
  recut();
  pivot.quaternion.copy(facing);
  const placeAt = (id) => {
    const [x, y, k] = PLACE[id];
    return { pos: new THREE.Vector3(x, y, 0), scale: k };
  };
  let place = placeAt(planeId);
  pivot.position.copy(place.pos);
  pivot.scale.setScalar(place.scale);

  // The light box stands to the right of the body, turned to face you.
  const SIDE = 0.82;
  function placeLightBox(camera) {
    lightBox.position.set(SIDE, 0, 0);
    if (camera) lightBox.quaternion.copy(camera.quaternion);
  }
  placeLightBox(null);

  return {
    root,
    fit: 'both',
    metersPerUnit: 1,
    frameWidth: 2,
    detailed: true,
    // No callout lines: they would cross the light box, and the picture names its own parts.
    chartParts: [],
    view: { target: [SIDE / 2, 0, 0], direction: [0, 0.12, 1] },
    focus: [SIDE / 2, 0, 0],
    controls,
    slice: () => slice,
    shown: () => ({ plane: planeId, t, weighting, names: namesOn }),
    beat: () => ({ phase, squeeze: weighting === 'cine' ? cineSqueeze(phase) : 0 }),
    /** Move the cine film to a moment of the beat (0–1), as a cardiologist steps through the frames. */
    seek(p) {
      phase = ((p % 1) + 1) % 1;
      if (slice) paint();
    },
    quiz: () => quiz,
    finding: () => ({ shown: mystery ? null : findingId, mystery }),
    ruler: () => ruler,
    measure: api.measure,
    /** A tap on the light box answers the open question; anything else opens its card as usual. */
    tap(hit) {
      if (hit?.object !== screen) return false;
      const p = screen.worldToLocal(hit.point.clone());
      const view = slice.view;
      const at = [view.u[0] + (p.x + 0.5) * (view.u[1] - view.u[0]), view.v[0] + (0.5 - p.y) * (view.v[1] - view.v[0])];
      if (measuring()) {
        controls.readout = measure(at);
        return true;
      }
      if (!quiz || quiz.done || quiz.answered || !quiz.question) return false;
      answer(nameAt(slice, at, 0.006));
      return true;
    },
    update(dt, env = {}) {
      sinceCut += dt;
      if (quiz?.answered && quiz.wait > 0) {
        quiz.wait -= dt;
        if (quiz.wait <= 0) {
          if (quiz.n < quiz.total) nextQuestion();
          else {
            quiz.done = true;
            dirty = true;
            controls.readout = `Round over: ${quiz.score} of ${quiz.total}. ${verdict(quiz.score, quiz.total)} Press Find it for another round.`;
          }
        }
      }
      if (dirty && sinceCut > 0.06) recut();
      else if (weighting === 'cine' && !reducedMotion) {
        phase = (phase + (dt * BPM) / 60) % 1;
        sincePaint += dt;
        if (sincePaint > 0.07) paint();
      }
      placeLightBox(env.camera);
      if (reducedMotion) {
        pivot.quaternion.copy(facing);
        pivot.position.copy(place.pos);
        pivot.scale.setScalar(place.scale);
      } else {
        const k = 1 - Math.exp(-dt * 4);
        pivot.quaternion.slerp(facing, k);
        pivot.position.lerp(place.pos, k);
        pivot.scale.setScalar(pivot.scale.x + (place.scale - pivot.scale.x) * k);
      }
      // The clipping plane lives in world space: carry the body's plane out through its turn.
      pivot.updateMatrixWorld(true);
      keepPlane.copy(keepLocal).applyMatrix4(body.matrixWorld);
    },
    dispose() {
      sliceGeo.dispose();
      edgeGeo.dispose();
      texture.dispose();
      bareTexture.dispose();
      maskTexture.dispose();
      disposeTree(root);
      M.dispose();
    },
  };
}
