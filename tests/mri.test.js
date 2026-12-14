// The MRI scanner: slicing the measured body, what each tissue shows as on
// T1 and T2, and the scene's controls.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three/webgpu';
import { loadBodyParts } from '../src/scenes/bodyMeshes.js';
import { PLANES, SIGNAL, WEIGHTING, mriRole, mriFrame, sliceBody, sliceThrough, sliceAt, hull, nameAt, cineSqueeze, beatSlice, scoutFor, scoutLine, angioBody } from '../src/science/mriSlice.js';
import { makeQuestion, verdict, ROUND } from '../src/science/mriQuiz.js';
import { FINDINGS, findingOf, withLesion } from '../src/science/mriFindings.js';
import { buildMriScan } from '../src/scenes/mriScan.js';

const bytes = readFileSync(new URL('../assets/anatomy/body.glb', import.meta.url));
const fileFetch = async () => ({ ok: true, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });

describe('what each tissue shows as', () => {
  it('T1 makes fat bright and water dark; T2 lights water up', () => {
    expect(SIGNAL.fat.T1).toBeGreaterThan(SIGNAL.csf.T1 + 0.5);
    expect(SIGNAL.csf.T2).toBeGreaterThan(SIGNAL.csf.T1 + 0.5);
    expect(SIGNAL.urine.T2).toBeGreaterThan(SIGNAL.muscle.T2);
    // Flowing blood, air and a bone's hard shell stay black on both.
    for (const t of ['flow', 'air', 'cortex']) for (const w of ['T1', 'T2']) expect(SIGNAL[t][w]).toBeLessThan(0.06);
    // Marrow shines on T1, inside its black shell.
    expect(SIGNAL.marrow.T1).toBeGreaterThan(0.7);
  });

  it('contrast dye lights the blood and the kidneys, darkens fat, and tells a cyst from a mass', () => {
    for (const t of Object.keys(SIGNAL)) expect(SIGNAL[t].gad, t).toBeTypeOf('number');
    expect(WEIGHTING.gad.name).toBe('T1 + contrast');
    expect(SIGNAL.flow.gad).toBeGreaterThan(0.9);
    expect(SIGNAL.fat.gad).toBeLessThan(SIGNAL.fat.T1 - 0.6); // fat-saturated
    expect(SIGNAL.kidney.gad).toBeGreaterThan(SIGNAL.liver.gad);
    expect(SIGNAL.kidney.gad).toBeGreaterThan(SIGNAL.kidney.T1 + 0.3);
    // The point of the dye: a cyst stays black, a mass lights up.
    expect(SIGNAL.mass.gad - SIGNAL.cyst.gad).toBeGreaterThan(0.6);
    expect(SIGNAL.cyst.gad).toBeLessThan(SIGNAL.liver.gad - 0.5);
    for (const f of FINDINGS.filter((x) => x.card)) expect(f.dye, f.id).toMatch(/dye/);
  });

  it('diffusion lights a stroke and dense tissue, and darkens free water', () => {
    for (const t of Object.keys(SIGNAL)) expect(SIGNAL[t].dwi, t).toBeTypeOf('number');
    expect(WEIGHTING.dwi.sequence).toMatch(/EPI/);
    expect(SIGNAL.edema.dwi).toBeGreaterThan(SIGNAL.grey.dwi + 0.5);
    expect(SIGNAL.csf.dwi).toBeLessThan(0.1);
    expect(SIGNAL.cyst.dwi).toBeLessThan(SIGNAL.liver.dwi);
    expect(SIGNAL.mass.dwi).toBeGreaterThan(SIGNAL.lung.dwi + 0.5);
    // On T2 the stroke and the fluid round the brain are both bright; diffusion tells them apart.
    expect(SIGNAL.csf.T2).toBeGreaterThan(SIGNAL.edema.T2);
    expect(SIGNAL.edema.dwi - SIGNAL.csf.dwi).toBeGreaterThan(0.8);
    for (const f of FINDINGS.filter((x) => x.card)) expect(f.diffusion, f.id).toMatch(/diffusion/i);
  });

  it('cine makes blood bright and the wall dark, and squeezes in systole', () => {
    for (const t of Object.keys(SIGNAL)) expect(SIGNAL[t].cine, t).toBeTypeOf('number');
    expect(SIGNAL.flow.cine).toBeGreaterThan(SIGNAL.myocardium.cine + 0.5);
    expect(WEIGHTING.cine.sequence).toBe('bSSFP');
    // Relaxed before the QRS spike and in late diastole, hardest at the end of the T wave.
    expect(cineSqueeze(0.05)).toBe(0);
    expect(cineSqueeze(0.8)).toBe(0);
    expect(cineSqueeze(0.38)).toBeCloseTo(1, 6);
    expect(cineSqueeze(0.25)).toBeGreaterThan(0.2);
  });

  it('sorts each part into its tissue, and paints what lies inside later', () => {
    expect(mriRole({ tissue: 'skin', card: 'skin' }).paint[0].tissue).toBe('fat');
    expect(mriRole({ tissue: 'bone', card: 'vertebral-column' }).paint.map((p) => p.tissue)).toEqual(['csf', 'marrow', 'cortex']);
    expect(mriRole({ tissue: 'myocardium', card: 'heart' }).paint.map((p) => p.tissue)).toEqual(['flow', 'myocardium']);
    expect(mriRole({ tissue: 'organ', card: 'urinary-system', label: 'Bladder', system: 'urinary' }).paint.at(-1).tissue).toBe('urine');
    expect(mriRole({ tissue: 'cartilage', card: 'heart-valves' })).toBeNull();
    expect(mriRole({ tissue: 'skin', card: 'skin' }).layer).toBeLessThan(mriRole({ tissue: 'bone', card: 'femur' }).layer);
  });

  it('wraps points in their convex hull', () => {
    const h = hull([[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5]]);
    expect(h).toHaveLength(4);
  });
});

describe('slicing the measured body', async () => {
  const parts = await loadBodyParts({ fetchImpl: fileFetch });
  const axial = mriFrame(parts, 'axial');
  const heartAt = (() => {
    const heart = parts.find((p) => p.extras.card === 'heart').geometry;
    heart.computeBoundingBox();
    return heart.boundingBox.getCenter(new Vector3());
  })();

  it('frames each plane from the skin, from feet to head for axial slices', () => {
    expect(axial.depth[0]).toBeLessThan(0.02);
    expect(axial.depth[1]).toBeGreaterThan(1.5);
    const t = sliceThrough(axial, [0, 1.2, 0]);
    expect(sliceAt(axial, t)).toBeCloseTo(1.2, 6);
    for (const id of Object.keys(PLANES)) {
      const f = mriFrame(parts, id);
      expect(f.u[1]).toBeGreaterThan(f.u[0]);
      expect(f.v[1]).toBeGreaterThan(f.v[0]);
    }
  });

  it('cuts the chest at the heart: black lungs, the heart wall round its dark blood, the spine', () => {
    const s = sliceBody(parts, 'axial', sliceThrough(axial, [heartAt.x, heartAt.y, heartAt.z]), axial);
    const tissues = new Set(s.steps.map((x) => x.tissue));
    for (const t of ['fat', 'lung', 'flow', 'myocardium', 'marrow', 'cortex', 'csf']) expect(tissues).toContain(t);
    expect(s.names.map((n) => n.text)).toEqual(expect.arrayContaining(['Heart', 'Lung']));
    // The skin is painted first, as the background of fat everything else lies in.
    expect(s.steps[0].tissue).toBe('fat');
    // The axial window closes in on the chest: square, and narrower than the body is tall.
    expect(s.view.u[1] - s.view.u[0]).toBeCloseTo(s.view.v[1] - s.view.v[0], 6);
    expect(s.view.u[1] - s.view.u[0]).toBeLessThan(1);
  });

  it('cuts the head through the brain: fluid under the skull, white matter, grey folds over it', () => {
    const s = sliceBody(parts, 'axial', sliceThrough(axial, [0, 1.52, 0]), axial);
    const order = s.steps.map((x) => x.tissue);
    expect(order).toContain('grey');
    expect(order.indexOf('csf')).toBeLessThan(order.indexOf('grey'));
    expect(order.indexOf('white')).toBeLessThan(order.indexOf('grey'));
    // A head is much smaller than a chest, so the window is too.
    expect(s.view.u[1] - s.view.u[0]).toBeLessThan(0.35);
  });

  it('cuts down the middle of the body on a sagittal slice: brain, airway and the whole spine', () => {
    const f = mriFrame(parts, 'sagittal');
    const s = sliceBody(parts, 'sagittal', sliceThrough(f, [0, 0, 0]), f);
    expect(s.names.map((n) => n.text)).toEqual(expect.arrayContaining(['Spine']));
    expect(s.steps.some((x) => x.tissue === 'air')).toBe(true);
  });

  it('builds the scanner scene: plane, weighting and names change the picture, presets follow the plane', () => {
    const built = buildMriScan({ reducedMotion: true });
    expect(built.detailed).toBe(true);
    const c = built.controls;
    expect(c.groups.map((g) => g.label)).toEqual(['Plane', 'Weighting', 'Names', 'Finding', 'Practice', 'Answer']);
    const heart = c.presets.find((p) => p.label === 'Heart');
    // It opens on the heart.
    expect(c.value).toBeCloseTo(heart.value, 6);
    expect(built.slice().names.map((n) => n.text)).toContain('Heart');
    const axialHeart = heart.value;
    expect(c.groups[0].set('coronal')).toMatch(/Coronal/);
    expect(heart.value).not.toBeCloseTo(axialHeart, 2);
    built.update(0.1, {});
    expect(built.slice().plane).toBe('coronal');
    expect(c.set(heart.value)).toMatch(/heart/i);
    expect(c.groups[1].set('T2')).toMatch(/water is bright/);
    built.update(0.1, {});
    expect(built.shown()).toMatchObject({ plane: 'coronal', weighting: 'T2', names: true });
    built.dispose();
  });

  it('knows which structure lies under a point of the picture', () => {
    const s = sliceBody(parts, 'axial', sliceThrough(axial, [heartAt.x, heartAt.y, heartAt.z]), axial);
    const heart = s.names.find((n) => n.text === 'Heart');
    expect(nameAt(s, heart.at)).toBe('Heart');
    // Far outside the body is nothing.
    expect(nameAt(s, [s.view.u[0] + 0.001, s.view.v[0] + 0.001])).toBeNull();
    // The brain counts on its white matter too, not just on the folds.
    const head = sliceBody(parts, 'axial', sliceThrough(axial, [0, 1.52, 0]), axial);
    const brain = head.names.find((n) => n.text === 'Brain');
    const h = brain.loops.at(-1);
    const mid = [h.reduce((a, p) => a + p[0], 0) / h.length, h.reduce((a, p) => a + p[1], 0) / h.length];
    expect(nameAt(head, mid)).toBe('Brain');
  });

  it('asks about three or four lettered structures, and says how a round went', () => {
    const f = mriFrame(parts, 'coronal');
    const s = sliceBody(parts, 'coronal', sliceThrough(f, [heartAt.x, heartAt.y, heartAt.z]), f);
    let k = 0;
    const rand = () => [0.1, 0.7, 0.3, 0.9, 0.5][k++ % 5];
    const q = makeQuestion(s, rand, []);
    expect(q.choices.length).toBeGreaterThanOrEqual(3);
    expect(q.choices.map((c) => c.letter)).toEqual(['A', 'B', 'C', 'D'].slice(0, q.choices.length));
    expect(q.choices.map((c) => c.text)).toContain(q.target);
    // The letters stand apart on the picture.
    for (const a of q.choices) for (const b of q.choices) if (a !== b) expect(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1])).toBeGreaterThanOrEqual(0.04);
    // Something already asked is skipped while there is something new.
    const again = makeQuestion(s, rand, q.choices.slice(1).map((c) => c.text));
    expect(again.choices.length === 1 || !q.choices.slice(1).some((c) => c.text === again.target) || again.choices.every((c) => q.choices.slice(1).some((d) => d.text === c.text))).toBe(true);
    expect(makeQuestion({ names: s.names.slice(0, 2) }, rand)).toBeNull();
    expect(verdict(ROUND)).toMatch(/radiologist/);
    expect(verdict(0)).toMatch(/practice/);
  });

  it('plays a round of Find it: letters or a tap answer, and six questions make a round', () => {
    let k = 0;
    const built = buildMriScan({ reducedMotion: true, random: () => ((k++ * 0.618) % 1) });
    const c = built.controls;
    const practice = c.groups.find((g) => g.label === 'Practice');
    const answers = c.groups.find((g) => g.label === 'Answer');
    expect(answers.hidden).toBe(true);
    expect(practice.set('find')).toMatch(/Question 1 of 6: which letter is the/);
    const quiz = built.quiz();
    expect(answers.hidden).toBe(false);
    // A letter answers the first question rightly.
    const right = quiz.question.choices.find((x) => x.text === quiz.question.target);
    expect(answers.set(right.letter)).toMatch(/^Right/);
    expect(quiz.score).toBe(1);
    expect(answers.hidden).toBe(true);
    built.update(3, {});
    expect(quiz.n).toBe(2);
    // A tap on the light box, on a wrong structure, answers the second.
    let screen = null;
    built.root.traverse((o) => { if (o.userData.label === 'The MRI slice on the light box') screen = o; });
    built.root.updateMatrixWorld(true);
    const wrong = quiz.question.choices.find((x) => x.text !== quiz.question.target);
    const view = built.slice().view;
    const local = new Vector3((wrong.at[0] - view.u[0]) / (view.u[1] - view.u[0]) - 0.5, 0.5 - (wrong.at[1] - view.v[0]) / (view.v[1] - view.v[0]), 0);
    expect(built.tap({ object: screen, point: screen.localToWorld(local) })).toBe(true);
    expect(quiz.answered.right).toBe(nameAt(built.slice(), wrong.at, 0.006) === quiz.question.target);
    // Off the picture, a tap is not taken (the card opens as usual).
    expect(built.tap({ object: built.root, point: new Vector3() })).toBe(false);
    for (let i = 0; i < 10 && !quiz.done; i++) {
      built.update(3, {});
      if (quiz.done) break;
      answers.set(quiz.question.choices.find((x) => x.text === quiz.question.target).letter);
    }
    built.update(3, {});
    expect(quiz.done).toBe(true);
    expect(quiz.n).toBe(ROUND);
    expect(c.readout).toMatch(/Round over: \d of 6/);
    expect(practice.set('explore')).toMatch(/Explore/);
    expect(built.quiz()).toBeNull();
    built.dispose();
  });

  it('beats the heart on a cine slice: its chambers shrink, everything else holds still', () => {
    const s = sliceBody(parts, 'axial', sliceThrough(axial, [heartAt.x, heartAt.y, heartAt.z]), axial);
    expect(beatSlice(s, 0)).toBe(s);
    const b = beatSlice(s, 1);
    const area = (loops) => loops.reduce((a, l) => a + Math.abs(l.reduce((t, p, i) => { const q = l[(i + 1) % l.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, 0);
    const heartSteps = (x) => x.steps.filter((st) => st.card === 'heart');
    expect(heartSteps(s).length).toBeGreaterThan(0);
    expect(area(heartSteps(b).flatMap((st) => st.loops))).toBeLessThan(area(heartSteps(s).flatMap((st) => st.loops)));
    const spine = (x) => x.steps.find((st) => st.card === 'vertebral-column');
    expect(spine(b).loops).toBe(spine(s).loops);
  });

  it('plays the cine film: the beat moves on, unless motion is reduced', () => {
    const moving = buildMriScan({});
    moving.controls.groups[1].set('cine');
    moving.update(0.1, {});
    const p0 = moving.beat().phase;
    moving.update(0.2, {});
    expect(moving.beat().phase).not.toBeCloseTo(p0, 3);
    expect(moving.shown().weighting).toBe('cine');
    moving.dispose();
    const still = buildMriScan({ reducedMotion: true });
    still.controls.groups[1].set('cine');
    still.update(0.1, {});
    const q0 = still.beat().phase;
    still.update(0.5, {});
    expect(still.beat().phase).toBe(q0);
    still.dispose();
  });

  it('marks each slice on a scout down the middle of the body, as a scanner plans them', () => {
    const scout = scoutFor(parts, 'axial');
    expect(scout.plane).toBe('coronal');
    expect(scout.steps.some((st) => st.tissue === 'fat')).toBe(true);
    // An axial slice is a level line on the coronal scout; a coronal one stands upright on the sagittal.
    expect(scoutLine(scout, 'axial', 1.2)).toEqual({ axis: 'v', at: -1.2 });
    expect(scoutLine(scoutFor(parts, 'sagittal'), 'sagittal', 0.05)).toEqual({ axis: 'u', at: 0.05 });
    const cor = scoutLine(scoutFor(parts, 'coronal'), 'coronal', 0.03);
    expect(cor.axis).toBe('u');
    expect(Math.abs(cor.at)).toBeCloseTo(0.03, 6);
    // The line lies on the scout picture.
    expect(-1.2).toBeGreaterThan(scout.view.v[0]);
    expect(-1.2).toBeLessThan(scout.view.v[1]);
  });

  it('draws a finding into the slices that cross it, bright on T2 where it is water', () => {
    expect(SIGNAL.cyst.T2).toBeGreaterThan(SIGNAL.liver.T2 + 0.5);
    expect(SIGNAL.cyst.T1).toBeLessThan(SIGNAL.liver.T1 - 0.3);
    expect(SIGNAL.edema.T2).toBeGreaterThan(SIGNAL.grey.T2 + 0.2);
    expect(SIGNAL.mass.T1).toBeGreaterThan(SIGNAL.lung.T1 + 0.2);
    const cyst = findingOf('liver-cyst');
    const centre = [heartAt.x, heartAt.y, heartAt.z];
    const s = sliceBody(parts, 'axial', sliceThrough(axial, centre), axial);
    const drawn = withLesion(s, cyst, centre);
    expect(drawn.steps.at(-1)).toMatchObject({ tissue: 'cyst', card: 'finding' });
    expect(drawn.names[0].text).toBe('Liver cyst');
    expect(withLesion(s, cyst, centre, { named: false }).names).toBe(s.names);
    // A finding is painted over its organ, so a tap on it names the finding, even a big one.
    const big = withLesion(s, { ...cyst, radius: 0.08 }, centre);
    expect(nameAt(big, [big.names[0].at[0], big.names[0].at[1]])).toBe('Liver cyst');
    // A slice that misses the ball shows nothing.
    expect(withLesion(s, cyst, [centre[0], centre[1] + 0.1, centre[2]])).toBe(s);
    expect(withLesion(s, findingOf('none'), centre)).toBe(s);
  });

  it('shows a finding at its organ, and plays a mystery case to name', () => {
    let k = 0;
    const built = buildMriScan({ reducedMotion: true, random: () => ((k++ * 0.37) % 1) });
    const c = built.controls;
    const finding = c.groups.find((g) => g.label === 'Finding');
    const practice = c.groups.find((g) => g.label === 'Practice');
    expect(finding.options.map((o) => o.value)).toEqual(FINDINGS.map((f) => f.id));
    for (const f of FINDINGS.filter((x) => x.card)) {
      expect(finding.set(f.id)).toBe(f.look);
      built.update(0.1, {});
      // The slice moves through it, and it is drawn and named there.
      expect(built.slice().names.map((n) => n.text)).toContain(f.name);
    }
    expect(practice.set('mystery')).toMatch(/Mystery case/);
    const { mystery } = built.finding();
    expect(mystery).toBeTruthy();
    built.update(0.1, {});
    expect(built.slice().steps.some((st) => st.card === 'finding')).toBe(true);
    expect(built.slice().names.map((n) => n.text)).not.toContain(findingOf(mystery).name);
    const wrong = FINDINGS.find((f) => f.card && f.id !== mystery).id;
    expect(finding.set(wrong)).toMatch(/^Not quite/);
    expect(built.finding()).toEqual({ shown: mystery, mystery: null });
    expect(practice.value).toBe('explore');
    practice.set('mystery');
    expect(finding.set(built.finding().mystery)).toMatch(/^Right/);
    built.dispose();
  });

  it('projects the arteries into an angiogram that turns with the slice bar', () => {
    expect(WEIGHTING.mra.sequence).toMatch(/MIP/);
    expect(SIGNAL.artery.mra).toBe(1);
    const front = angioBody(parts, 0);
    expect(front.angio.angle).toBe(0);
    expect(front.steps.every((st) => st.tissue === 'artery' || st.tissue === 'kidney')).toBe(true);
    expect(front.steps.filter((st) => st.tissue === 'artery').length).toBe(parts.filter((p) => p.extras.tissue === 'vessel').length);
    const names = front.names.map((n) => n.text);
    for (const n of ['Aorta', 'Carotid artery', 'Renal artery', 'Iliac artery']) expect(names).toContain(n);
    // Each name sits on its artery, and the aorta runs down the middle, head above legs.
    const aorta = front.names.find((n) => n.text === 'Aorta');
    expect(nameAt(front, aorta.at)).toBe('Aorta');
    const iliac = front.names.find((n) => n.text === 'Iliac artery');
    expect(iliac.at[1]).toBeGreaterThan(aorta.at[1]);
    expect(front.marks.left).toBe('R');
    // Turned a quarter: seen from the side, the picture is the same size and the letters say front and back.
    const side = angioBody(parts, Math.PI / 2);
    expect(side.view.u[1] - side.view.u[0]).toBeCloseTo(front.view.u[1] - front.view.u[0], 6);
    expect(side.marks.left).toBe('A');
    // In the scene the MRA button swaps the slice for the angiogram, and the bar turns it.
    const built = buildMriScan({ reducedMotion: true });
    const c = built.controls;
    c.groups.find((g) => g.label === 'Weighting').set('mra');
    built.update(0.1, {});
    expect(built.slice().angio).toBeTruthy();
    c.set(1);
    built.update(0.1, {});
    expect(built.slice().angio.angle).toBeCloseTo(Math.PI / 2, 6);
    c.groups.find((g) => g.label === 'Weighting').set('T1');
    built.update(0.1, {});
    expect(built.slice().angio).toBeUndefined();
    built.dispose();
  });

  it('measures between two taps on the light box, in centimeters', () => {
    const built = buildMriScan({ reducedMotion: true });
    const c = built.controls;
    const practice = c.groups.find((g) => g.label === 'Practice');
    expect(practice.set('measure')).toMatch(/^Measure/);
    let screen = null;
    built.root.traverse((o) => { if (o.userData.label === 'The MRI slice on the light box') screen = o; });
    built.root.updateMatrixWorld(true);
    const view = built.slice().view;
    const tapAt = ([u, v]) => built.tap({ object: screen, point: screen.localToWorld(new Vector3((u - view.u[0]) / (view.u[1] - view.u[0]) - 0.5, 0.5 - (v - view.v[0]) / (view.v[1] - view.v[0]), 0)) });
    const [cu, cv] = [(view.u[0] + view.u[1]) / 2, (view.v[0] + view.v[1]) / 2];
    expect(tapAt([cu, cv])).toBe(true);
    expect(c.readout).toMatch(/First point/);
    tapAt([cu + 0.05, cv]);
    expect(c.readout).toMatch(/^5\.0 cm/);
    expect(built.ruler()).toHaveLength(2);
    // A change of weighting keeps the calipers; another slice clears them.
    c.groups[1].set('T2');
    built.update(0.1, {});
    expect(built.ruler()).toHaveLength(2);
    c.set(c.value + 0.05);
    built.update(0.1, {});
    expect(built.ruler()).toHaveLength(0);
    // A third tap starts again.
    tapAt([cu, cv]); tapAt([cu, cv + 0.02]); tapAt([cu, cv]);
    expect(built.ruler()).toHaveLength(1);
    built.dispose();
  });
});

