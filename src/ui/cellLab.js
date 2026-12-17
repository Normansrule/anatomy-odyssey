// The cell lab's panel: the game played on the living-cell scene
// (src/scenes/livingCell.js), whose `lab` handle runs the simulation.
//
// The panel holds the missions (a brief, a prediction to make, then the
// experiment with its goal and progress, then the stars), the bath's controls
// (glucose, oxygen, salt, insulin, a growth signal, a poison), the tools that
// work on the cell itself (look, poke, grab), the clock, and a chart of the
// cell's ATP and volume that runs on past "now" as a dashed forecast: what the
// cell will do if nothing changes. Point at, or focus, any control and the
// forecast redraws for the setting you are about to choose, with the
// prediction in words beside it, so you can see the future before you act.
//
// Along the bottom of the plate runs a strip of the cell's vital signs, and
// big events (a flash, a division, a death) are announced over the plate.
import { REACTIONS } from '../science/compounds.js';
import { prettyReaction } from '../science/formula.js';
import { el, clear } from './dom.js';
import { ENV_RANGES, NORMAL_ENV, describeForecast } from '../science/cellModel.js';
import { MISSIONS, POINTS, LOST, missionProgress, stillClean, starCount } from '../science/cellGame.js';

const pct = (x) => `${Math.round(x * 100)}%`;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** The vital signs the strip shows: a value, how full its bar is, and whether it is in trouble. */
export function vitalSigns(v) {
  const ca = Math.round(v.calcium * 1000); // 0.1 of the scale is a resting 100 nM
  return [
    { id: 'atp', label: 'ATP', value: pct(v.atp), bar: v.atp, tone: v.atp < 0.3 ? 'bad' : v.atp < 0.6 ? 'warn' : 'ok' },
    // Volume grows as the cell grows before dividing; trouble is water: swelling or shrinking.
    { id: 'volume', label: 'Volume', value: pct(v.volume), bar: clamp((v.volume - 0.5) / 1.2), tone: v.water > 1.4 || v.water < 0.75 ? 'bad' : Math.abs(v.water - 1) > 0.12 ? 'warn' : 'ok' },
    { id: 'voltage', label: 'Voltage', value: `${Math.round(v.voltage)} mV`, bar: clamp(-v.voltage / 80), tone: v.voltage > -40 ? 'bad' : v.voltage > -60 ? 'warn' : 'ok' },
    { id: 'calcium', label: 'Calcium', value: `${ca} nM`, bar: clamp(v.calcium), tone: v.calcium > 0.6 ? 'bad' : v.calcium > 0.25 ? 'warn' : 'ok' },
    { id: 'ph', label: 'pH', value: v.ph.toFixed(2), bar: clamp((v.ph - 6.2) / 1.1), tone: v.ph < 6.8 ? 'bad' : v.ph < 7.05 ? 'warn' : 'ok' },
    { id: 'damage', label: 'DNA damage', value: pct(v.damage), bar: v.damage, tone: v.damage > 0.5 ? 'bad' : v.damage > 0.1 ? 'warn' : 'ok' },
    { id: 'cycle', label: 'Cycle', value: v.hold ? `Held at ${v.hold}` : v.phase, bar: v.phase === 'G0' ? 0 : (['G1', 'S', 'G2', 'M'].indexOf(v.phase) + v.phaseProgress) / 4, tone: v.hold ? 'warn' : 'ok' },
  ];
}

/** The bath's sliders: what each sets, its range, the body's own value, and how to print it. */
export const SLIDERS = [
  { key: 'glucose', label: 'Glucose', step: 0.5, format: (x) => `${x.toFixed(1)} mM`, hint: 'Sugar in the bath, the cell’s fuel. Blood holds about 5 mM.' },
  { key: 'oxygen', label: 'Oxygen', step: 0.02, format: (x) => pct(x), hint: 'Oxygen reaching the cell, as a share of what blood brings.' },
  { key: 'osmolarity', label: 'Salt', step: 10, format: (x) => `${Math.round(x)} mOsm`, hint: 'How salty the bath is. Body fluids are about 290.' },
];

/** The bath's switches. */
export const SWITCHES = [
  { key: 'insulin', label: 'Insulin', hint: 'The hormone that brings more glucose doors (GLUT4) to the surface.' },
  { key: 'growth', label: 'Growth signal', hint: 'A growth factor that tells the cell to go round its cycle and divide.' },
  { key: 'poison', label: 'Cyanide', hint: 'A poison that stops the mitochondria using oxygen.' },
];

export const TOOLS = [
  { id: 'look', label: 'Look', hint: 'Drag to turn the cell; click a part to read about it.' },
  { id: 'poke', label: 'Poke', hint: 'Press on the membrane to open its stretch channels.' },
  { id: 'grab', label: 'Grab', hint: 'Drag a mitochondrion; motor proteins walk it back along the microtubules.' },
];

const FATES = {
  burst: 'The cell burst',
  necrosis: 'The cell died: necrosis',
  apoptosis: 'The cell took itself apart: apoptosis',
};

export function createCellLab({ app, onOpenCard = () => {}, sound = null, announce = () => {} }) {
  let lab = null; // the scene's handle
  let interact = null;
  let off = null;
  let previewPart = null; // a setting pointed at but not yet chosen
  let fc = null; // the forecast now shown
  let fcAge = 99;
  let chartAge = 99;
  let lastStage = null;
  let lastFate = 'alive';

  // ── The panel ───────────────────────────────────────────────────────
  const root = el('aside', { class: 'lab', id: 'lab', 'aria-label': 'Cell lab', hidden: true });
  const score = el('p', { class: 'lab__score', 'aria-live': 'polite' });
  const missionRow = el('div', { class: 'lab__missions', role: 'group', 'aria-label': 'Missions' });
  const stage = el('div', { class: 'lab__stage' });
  const chart = el('canvas', { class: 'lab__chart', width: 720, height: 190, role: 'img', 'aria-label': 'Chart of the cell’s ATP and volume, with a forecast' });
  const forecastText = el('p', { class: 'lab__forecast', 'aria-live': 'polite' });
  const forecastHead = el('p', { class: 'lab__forecast-head', text: 'If nothing changes' });
  const legend = el('p', { class: 'lab__legend', 'aria-hidden': 'true' },
    el('span', { class: 'lab__key lab__key--atp', text: 'ATP' }),
    el('span', { class: 'lab__key lab__key--vol', text: 'Volume' }),
    el('span', { class: 'lab__key lab__key--fc', text: 'Forecast' }));
  root.append(
    el('header', { class: 'lab__head' },
      el('p', { class: 'lab__kicker', text: 'Cell lab' }),
      score),
    missionRow,
    stage,
    el('section', { class: 'lab__future', 'aria-label': 'Forecast' }, el('div', { class: 'lab__chart-head' }, forecastHead, legend), chart, forecastText),
    // The reactions the cell is running, written out: what the sliders feed and the chart measures.
    el('details', { class: 'lab__chem' },
      el('summary', { class: 'lab__chem-head', text: 'The chemistry inside' }),
      ['respiration', 'atp-synthesis', 'atp-hydrolysis'].map((id) => {
        const r = REACTIONS[id];
        return el('div', { class: 'chem__reaction' },
          el('p', { class: 'chem__label', text: r.label }),
          el('p', { class: 'chem__equation', text: r.display ?? prettyReaction(r) }),
          el('p', { class: 'chem__words', text: r.names }));
      })),
  );

  // Controls.
  const toolButtons = TOOLS.map((t) => el('button', { class: 'lab__seg', type: 'button', 'aria-pressed': 'false', title: t.hint, dataset: { tool: t.id, control: t.id }, text: t.label, onclick: () => interact?.setTool(t.id) }));
  const sliders = SLIDERS.map((s) => {
    const r = ENV_RANGES[s.key];
    const input = el('input', { type: 'range', min: r.min, max: r.max, step: s.step, class: 'lab__range', id: `lab-${s.key}`, 'aria-describedby': `lab-${s.key}-hint` });
    const out = el('output', { class: 'lab__value', for: `lab-${s.key}` });
    const normalAt = ((r.normal - r.min) / (r.max - r.min)) * 100;
    const wrap = el('div', { class: 'lab__slider', dataset: { control: s.key }, vars: { '--normal': `${normalAt}%` } },
      el('label', { class: 'lab__label', for: `lab-${s.key}`, text: s.label }),
      out,
      el('div', { class: 'lab__track' }, input, el('span', { class: 'lab__normal', 'aria-hidden': 'true', title: 'The body’s own value' })),
      el('p', { class: 'visually-hidden', id: `lab-${s.key}-hint`, text: s.hint }));
    input.addEventListener('input', () => {
      lab?.setEnv({ [s.key]: Number(input.value) });
      previewPart = null;
      fcAge = 99;
    });
    // Point at a slider and the forecast shows its far end: what more, or less, would do.
    const preview = (e) => {
      if (!lab) return;
      const rect = input.getBoundingClientRect();
      const at = e && e.clientX !== undefined && rect.width ? clamp((e.clientX - rect.left) / rect.width) : null;
      if (at === null) return;
      const v = r.min + at * (r.max - r.min);
      previewPart = { [s.key]: Math.round(v / s.step) * s.step };
      fcAge = 99;
    };
    wrap.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && !e.buttons && preview(e));
    wrap.addEventListener('pointerleave', () => {
      previewPart = null;
      fcAge = 99;
    });
    return { s, input, out, wrap };
  });
  const switches = SWITCHES.map((w) => {
    const b = el('button', { class: 'lab__switch', type: 'button', role: 'switch', 'aria-checked': 'false', title: w.hint, dataset: { control: w.key }, text: w.label });
    b.addEventListener('click', () => {
      if (!lab) return;
      lab.setEnv({ [w.key]: !lab.env[w.key] });
      sound?.tick();
      previewPart = null;
      fcAge = 99;
    });
    const hover = () => {
      if (!lab) return;
      previewPart = { [w.key]: !lab.env[w.key] };
      fcAge = 99;
    };
    b.addEventListener('pointerenter', hover);
    b.addEventListener('focus', hover);
    for (const t of ['pointerleave', 'blur']) b.addEventListener(t, () => {
      previewPart = null;
      fcAge = 99;
    });
    return { w, b };
  });
  const uvButton = el('button', { class: 'lab__action', type: 'button', title: 'A flash of ultraviolet light: it breaks the cell’s DNA.', text: 'UV flash', onclick: () => lab?.uv() });
  const pokeButton = el('button', { class: 'lab__action', type: 'button', title: 'Press the membrane once.', dataset: { control: 'poke' }, text: 'Poke', onclick: () => lab?.poke() });
  const resetButton = el('button', { class: 'lab__action', type: 'button', title: 'A fresh, healthy cell in the body’s own bath.', text: 'New cell', onclick: () => lab?.newCell() });
  const normalButton = el('button', { class: 'lab__action', type: 'button', title: 'Set the bath back to the body’s own values.', text: 'Body’s values', onclick: () => lab?.setEnv({ ...NORMAL_ENV }) });
  const pauseButton = el('button', { class: 'lab__seg', type: 'button', 'aria-pressed': 'false', text: 'Pause', onclick: () => lab?.setPaused(!lab.paused) });
  const speedButtons = [1, 3, 8].map((x) => el('button', { class: 'lab__seg', type: 'button', 'aria-pressed': 'false', dataset: { speed: String(x) }, text: `${x}×`, title: `Run the cell ${x === 1 ? 'at lab speed' : `${x} times faster`}`, onclick: () => {
    lab?.setSpeed(x);
    lab?.setPaused(false);
  } }));
  const controls = el('section', { class: 'lab__controls', 'aria-label': 'Lab controls' },
    el('div', { class: 'lab__row' },
      el('p', { class: 'lab__group-label', text: 'Hand' }),
      el('div', { class: 'lab__segs', role: 'group', 'aria-label': 'Tool' }, toolButtons)),
    el('div', { class: 'lab__sliders' }, sliders.map((s) => s.wrap)),
    el('div', { class: 'lab__switches', role: 'group', 'aria-label': 'Add to the bath' }, switches.map((s) => s.b)),
    el('div', { class: 'lab__actions' }, pokeButton, uvButton, normalButton, resetButton),
    el('div', { class: 'lab__row' },
      el('p', { class: 'lab__group-label', text: 'Time' }),
      el('div', { class: 'lab__segs', role: 'group', 'aria-label': 'Speed' }, pauseButton, speedButtons)),
  );
  root.append(controls); // under the forecast, which reads what these would do

  // The vital-signs strip along the bottom of the plate.
  const strip = el('section', { class: 'lab-vitals', id: 'lab-vitals', 'aria-label': 'The cell’s vital signs', hidden: true });
  const signs = vitalSigns({ atp: 1, volume: 1, voltage: -70, calcium: 0.1, ph: 7.2, damage: 0, phase: 'G0', phaseProgress: 0 }).map((g) => {
    const value = el('span', { class: 'lab-vital__value' });
    const bar = el('span', { class: 'lab-vital__bar' });
    const node = el('div', { class: 'lab-vital', dataset: { sign: g.id } }, el('span', { class: 'lab-vital__label', text: g.label }), value, el('span', { class: 'lab-vital__meter', 'aria-hidden': 'true' }, bar));
    strip.append(node);
    return { id: g.id, node, value, bar };
  });
  // Big news over the plate.
  const banner = el('div', { class: 'lab-banner', id: 'lab-banner', role: 'status', 'aria-live': 'assertive', hidden: true });
  let bannerTimer = 0;
  function say(text, tone = 'ok', seconds = 2.6) {
    banner.textContent = text;
    banner.dataset.tone = tone;
    banner.hidden = false;
    banner.classList.remove('is-in');
    void banner.offsetWidth; // restart the entrance
    banner.classList.add('is-in');
    bannerTimer = seconds;
  }
  app.append(root, strip, banner);

  // ── Each stage of a mission ─────────────────────────────────────────
  function renderMissions() {
    clear(missionRow);
    const g = lab.game;
    MISSIONS.forEach((m, i) => {
      const stars = g.stars[m.id] ?? 0;
      missionRow.append(el('button', {
        class: 'lab__mission',
        type: 'button',
        'aria-current': g.stage !== 'free' && g.index === i ? 'step' : null,
        'aria-label': `Mission ${i + 1}: ${m.title}, ${stars} of 3 stars`,
        title: m.title,
        onclick: () => lab.openMission(i),
      }, el('span', { class: 'lab__mission-n', text: String(i + 1) }), el('span', { class: 'lab__mission-stars', 'aria-hidden': 'true' }, [0, 1, 2].map((k) => el('span', { class: k < stars ? 'lab__pip is-won' : 'lab__pip' })))));
    });
    missionRow.append(el('button', { class: 'lab__mission lab__mission--free', type: 'button', 'aria-current': g.stage === 'free' ? 'step' : null, text: 'Free play', onclick: () => lab.freePlay() }));
    const { won, of } = starCount(g);
    score.textContent = `★ ${won} of ${of}${g.score ? ` · ${g.score.toLocaleString('en')} points` : ''}`;
  }

  const starRow = (n, big = false) => el('p', { class: big ? 'lab__stars lab__stars--big' : 'lab__stars', 'aria-label': `${n} of 3 stars` }, [0, 1, 2].map((k) => el('span', { class: k < n ? 'lab__star is-won' : 'lab__star', vars: { '--k': String(k) }, 'aria-hidden': 'true', text: '★' })));

  let runParts = null;
  function renderStage() {
    const g = lab.game;
    const m = MISSIONS[g.index];
    clear(stage);
    runParts = null;
    stage.dataset.stage = g.stage;
    const head = (kicker, title) => [el('p', { class: 'lab__step', text: kicker }), el('h2', { class: 'lab__title', id: 'lab-title', tabindex: '-1', text: title })];
    if (g.stage === 'free') {
      stage.append(...head('Free play', 'Do anything to it'),
        el('p', { class: 'lab__text', text: 'The cell is yours. Change its bath, poke it, flash it with UV, set it dividing. The chart shows where it is heading; point at a control to see what it would do first.' }));
      return;
    }
    if (g.stage === 'brief') {
      stage.append(...head(`Mission ${g.index + 1} of ${MISSIONS.length}`, m.title),
        el('p', { class: 'lab__text', text: m.brief }),
        el('p', { class: 'lab__goal' }, el('strong', { text: 'Goal: ' }), m.goal),
        el('p', { class: 'lab__meta', text: `★ reach the goal · ★ predict right · ★ do it ${m.clean}` }),
        el('div', { class: 'lab__buttons' }, el('button', { class: 'primary-button', type: 'button', text: 'Make your prediction', onclick: () => lab.toPredict() })));
      return;
    }
    if (g.stage === 'predict') {
      const answered = g.answer !== null;
      const choices = el('div', { class: 'lab__choices', role: 'group', 'aria-labelledby': 'lab-q' }, m.predict.choices.map((c, i) => {
        const state = !answered ? null : i === m.predict.answer ? 'right' : i === g.answer.choice ? 'wrong' : null;
        return el('button', {
          class: `lab__choice${state ? ` is-${state}` : ''}`,
          type: 'button',
          'aria-disabled': answered ? 'true' : null,
          onclick: () => {
            if (lab.game.answer) return;
            lab.answer(i);
            const right = lab.game.answer.right;
            if (right) sound?.right();
            else sound?.wrong();
          },
        }, el('span', { class: 'lab__choice-letter', 'aria-hidden': 'true', text: 'ABCD'[i] }), c);
      }));
      stage.append(...head(`Mission ${g.index + 1} · Predict`, m.title), el('p', { class: 'lab__q', id: 'lab-q', text: m.predict.q }), choices);
      if (answered) {
        stage.append(
          el('p', { class: `lab__verdict is-${g.answer.right ? 'right' : 'wrong'}`, text: g.answer.right ? `Right. +${POINTS.predict} points and a star.` : 'Not quite. Watch the experiment to see why.' }),
          el('p', { class: 'lab__text', text: m.predict.explain }),
          el('div', { class: 'lab__buttons' }, el('button', { class: 'primary-button', type: 'button', text: 'Start the experiment', onclick: () => lab.startRun() })));
      }
      return;
    }
    if (g.stage === 'run') {
      const bar = el('span', { class: 'lab__progress-bar' });
      const time = el('span', { class: 'lab__time' });
      const clean = el('span', { class: 'lab__chip' });
      const guess = el('span', { class: `lab__chip ${g.answer?.right ? 'is-on' : 'is-off'}`, text: g.answer?.right ? '★ predicted' : '☆ prediction missed' });
      stage.append(...head(`Mission ${g.index + 1} · Experiment`, m.title),
        el('p', { class: 'lab__goal' }, el('strong', { text: 'Goal: ' }), m.goal),
        el('div', { class: 'lab__progress', role: 'progressbar', 'aria-label': 'Progress toward the goal', 'aria-valuemin': '0', 'aria-valuemax': '100' }, bar),
        el('p', { class: 'lab__chips' }, time, clean, guess),
        el('div', { class: 'lab__buttons' }, el('button', { class: 'text-button', type: 'button', text: 'Start again', onclick: () => lab.startRun() })));
      runParts = { bar, time, clean, progress: stage.querySelector('.lab__progress'), m };
      return;
    }
    if (g.stage === 'won') {
      const stars = 1 + (g.answer?.right ? 1 : 0) + (g.run.clean ? 1 : 0);
      const points = POINTS.goal + (g.run.clean ? POINTS.clean : 0) + (g.answer?.right ? POINTS.predict : 0);
      const next = g.index + 1 < MISSIONS.length;
      stage.append(...[...head(`Mission ${g.index + 1} · Done`, 'Goal reached'), starRow(stars, true),
        el('p', { class: 'lab__points', text: `+${points} points` }),
        el('p', { class: 'lab__text', text: m.won }),
        g.run.clean ? null : el('p', { class: 'lab__meta', text: `For the third star: do it ${m.clean}.` }),
        el('div', { class: 'lab__buttons' },
          next ? el('button', { class: 'primary-button', type: 'button', text: `Next: ${MISSIONS[g.index + 1].title}`, onclick: () => lab.openMission(g.index + 1) })
            : el('button', { class: 'primary-button', type: 'button', text: 'Free play', onclick: () => lab.freePlay() }),
          el('button', { class: 'text-button', type: 'button', text: 'Try again', onclick: () => lab.startRun() }))].filter(Boolean));
      return;
    }
    if (g.stage === 'lost') {
      stage.append(...head(`Mission ${g.index + 1} · Lost`, FATES[g.run.fate] ?? 'The cell died'),
        el('p', { class: 'lab__text', text: LOST[g.run.fate] ?? '' }),
        el('div', { class: 'lab__buttons' },
          el('button', { class: 'primary-button', type: 'button', text: 'Try again', onclick: () => lab.startRun() }),
          el('button', { class: 'text-button', type: 'button', text: 'Read the brief', onclick: () => lab.openMission(g.index) })));
    }
  }

  /** During an experiment, the controls its mission needs are marked. */
  function cueControls() {
    const g = lab.game;
    const uses = g.stage === 'run' || g.stage === 'brief' ? MISSIONS[g.index].uses ?? [] : [];
    for (const n of root.querySelectorAll('[data-control]')) n.classList.toggle('is-cued', uses.includes(n.dataset.control));
  }

  function onEvent(type, detail) {
    if (type === 'game') {
      const g = lab.game;
      renderMissions();
      renderStage();
      cueControls();
      fcAge = 99;
      if (g.stage !== lastStage) {
        root.scrollTo?.({ top: 0, behavior: 'smooth' });
        if (g.stage === 'won') {
          const stars = g.stars[MISSIONS[g.index].id] ?? 1;
          sound?.chime(1 + (g.answer?.right ? 1 : 0) + (g.run.clean ? 1 : 0));
          say('Goal reached!', 'win');
          announce(`Mission ${g.index + 1} done: ${stars} stars.`);
        } else if (g.stage === 'run') say('Experiment running', 'ok', 1.6);
        lastStage = g.stage;
        // Moving between stages takes the keyboard to the new heading.
        if (root.contains(document.activeElement) || document.activeElement === document.body) stage.querySelector('#lab-title')?.focus?.({ preventScroll: true });
      }
    } else if (type === 'poke') {
      sound?.blip(980);
    } else if (type === 'uv') {
      sound?.blip(1700);
      say('UV: the DNA is broken', 'warn');
    } else if (type === 'divided') {
      sound?.chime(2);
      say(detail > 1 ? `Divided again: ${detail + 1} cells` : 'Two cells!', 'win');
      announce('The cell divided in two.');
    } else if (type === 'died') {
      sound?.alarm();
      say(FATES[detail] ?? 'The cell died', 'bad', 4);
      announce(FATES[detail] ?? 'The cell died.');
    } else if (type === 'new') {
      say('A fresh cell', 'ok', 1.4);
      fcAge = 99;
    } else if (type === 'tool') syncTools();
    else if (type === 'grab') sound?.tick();
  }

  function syncTools() {
    for (const b of toolButtons) b.setAttribute('aria-pressed', String(interact?.tool === b.dataset.tool));
    app.dataset.labTool = interact?.tool ?? 'look';
  }

  // ── The chart ───────────────────────────────────────────────────────
  function drawChart() {
    const g = chart.getContext?.('2d');
    if (!g || !lab) return;
    const W = chart.width;
    const H = chart.height;
    const css = getComputedStyle(root);
    const ink = css.getPropertyValue('--lab-ink').trim() || '#e8eef0';
    const soft = css.getPropertyValue('--lab-soft').trim() || 'rgba(232,238,240,0.18)';
    const atpC = css.getPropertyValue('--lab-atp').trim() || '#5fd3c6';
    const volC = css.getPropertyValue('--lab-vol').trim() || '#82aaff';
    g.clearRect(0, 0, W, H);
    const pad = { l: 8, r: 8, t: 14, b: 26 };
    const hist = lab.history;
    const past = 60; // seconds of history shown
    const ahead = fc ? fc[fc.length - 1].t : 40;
    const nowX = pad.l + ((W - pad.l - pad.r) * past) / (past + ahead);
    const x = (t) => nowX + ((t / (past + ahead)) * (W - pad.l - pad.r));
    const y = (v) => pad.t + (1 - clamp(v / 1.6)) * (H - pad.t - pad.b);
    // Grid: 50% and 100%, and the line at "now".
    g.strokeStyle = soft;
    g.lineWidth = 1;
    for (const v of [0.5, 1]) {
      g.beginPath();
      g.moveTo(pad.l, y(v));
      g.lineTo(W - pad.r, y(v));
      g.stroke();
    }
    g.fillStyle = ink;
    g.globalAlpha = 0.55;
    g.font = '600 18px Archivo, "Helvetica Neue", Arial, sans-serif';
    g.textBaseline = 'bottom';
    g.fillText('100%', pad.l + 2, y(1) - 2);
    g.textBaseline = 'top';
    g.fillText('past minute', pad.l + 2, H - pad.b + 4);
    g.textAlign = 'right';
    g.fillText(`next ${Math.round(ahead)} s`, W - pad.r - 2, H - pad.b + 4);
    g.textAlign = 'left';
    g.globalAlpha = 1;
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(nowX, pad.t - 6);
    g.lineTo(nowX, H - pad.b);
    g.strokeStyle = ink;
    g.globalAlpha = 0.5;
    g.stroke();
    g.globalAlpha = 1;
    const tNow = lab.cell.t;
    const line = (points, key, color, dashed) => {
      if (points.length < 2) return;
      g.setLineDash(dashed ? [10, 8] : []);
      g.strokeStyle = color;
      g.lineWidth = dashed ? 3 : 4;
      g.lineJoin = 'round';
      g.beginPath();
      points.forEach((p, i) => (i ? g.lineTo(p.x, y(p[key])) : g.moveTo(p.x, y(p[key]))));
      g.stroke();
    };
    const pastPts = hist.filter((h) => tNow - h.t <= past).map((h) => ({ ...h, x: x(h.t - tNow) }));
    pastPts.push({ ...lab.vitals, x: nowX });
    line(pastPts, 'volume', volC, false);
    line(pastPts, 'atp', atpC, false);
    if (fc) {
      const fPts = fc.map((f) => ({ ...f, x: x(f.t) }));
      line(fPts, 'volume', volC, true);
      line(fPts, 'atp', atpC, true);
      const death = fc.find((f) => f.fate !== 'alive');
      if (death) {
        const dx = x(death.t);
        g.setLineDash([]);
        g.strokeStyle = '#ff7a72';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(dx - 9, pad.t + 4);
        g.lineTo(dx + 9, pad.t + 22);
        g.moveTo(dx + 9, pad.t + 4);
        g.lineTo(dx - 9, pad.t + 22);
        g.stroke();
      }
    }
    g.setLineDash([]);
  }

  // ── Every frame ─────────────────────────────────────────────────────
  function update(dt) {
    if (!lab) return;
    const v = lab.vitals;
    for (const s of vitalSigns(v)) {
      const n = signs.find((x) => x.id === s.id);
      if (n.value.textContent !== s.value) n.value.textContent = s.value;
      n.bar.style.setProperty('--fill', clamp(s.bar).toFixed(3));
      if (n.node.dataset.tone !== s.tone) n.node.dataset.tone = s.tone;
    }
    // Controls follow the bath (a mission can change it).
    for (const { s, input, out, wrap } of sliders) {
      const val = lab.env[s.key];
      if (document.activeElement !== input && Number(input.value) !== val) input.value = String(val);
      const text = s.format(val);
      if (out.textContent !== text) out.textContent = text;
      wrap.classList.toggle('is-off-normal', Math.abs(val - ENV_RANGES[s.key].normal) > (ENV_RANGES[s.key].max - ENV_RANGES[s.key].min) * 0.04);
    }
    for (const { w, b } of switches) b.setAttribute('aria-checked', String(Boolean(lab.env[w.key])));
    pauseButton.setAttribute('aria-pressed', String(lab.paused));
    for (const b of speedButtons) b.setAttribute('aria-pressed', String(!lab.paused && Number(b.dataset.speed) === lab.speed));
    const alive = lab.cell.fate === 'alive';
    for (const b of [pokeButton, uvButton]) b.disabled = !alive;
    // The run's progress.
    if (runParts && lab.game.stage === 'run') {
      const p = missionProgress(lab.game, lab.cell, lab.env);
      runParts.bar.style.setProperty('--fill', p.toFixed(3));
      runParts.progress.setAttribute('aria-valuenow', String(Math.round(p * 100)));
      runParts.time.textContent = `${Math.floor(lab.game.run.elapsed)} s`;
      const ok = stillClean(lab.game, lab.cell, lab.env);
      runParts.clean.textContent = `${ok ? '★' : '☆'} ${runParts.m.clean}`;
      runParts.clean.className = `lab__chip ${ok ? 'is-on' : 'is-off'}`;
    }
    // The forecast, a few times a second, or at once for a setting pointed at.
    fcAge += dt;
    if (fcAge > 1) {
      fcAge = 0;
      fc = alive ? lab.forecast(previewPart ?? {}, 40) : null;
      forecastHead.textContent = previewPart ? `If you ${describePart(previewPart, lab.env)}` : 'If nothing changes';
      forecastText.textContent = fc ? describeForecast(fc) : 'The cell has died. Start a new cell, or try the mission again.';
      root.classList.toggle('is-previewing', Boolean(previewPart));
      chartAge = 99;
    }
    chartAge += dt;
    if (chartAge > 0.2) {
      chartAge = 0;
      drawChart();
    }
    if (lab.cell.fate !== lastFate) lastFate = lab.cell.fate;
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) banner.hidden = true;
    }
  }

  function attach(built) {
    detach();
    if (!built?.lab) return;
    lab = built.lab;
    interact = built.interact ?? null;
    off = lab.on(onEvent);
    root.hidden = false;
    strip.hidden = false;
    lastStage = lab.game.stage;
    renderMissions();
    renderStage();
    cueControls();
    syncTools();
    fcAge = 99;
    app.classList.add('has-lab');
  }

  function detach() {
    off?.();
    off = null;
    lab = null;
    interact = null;
    root.hidden = true;
    strip.hidden = true;
    banner.hidden = true;
    app.classList.remove('has-lab');
    delete app.dataset.labTool;
  }

  return {
    root,
    strip,
    attach,
    detach,
    update,
    get active() {
      return Boolean(lab);
    },
    get interact() {
      return interact;
    },
    /** Keyboard: 1–3 pick a tool, P pokes, space pauses. True if the key was used. */
    key(e) {
      if (!lab) return false;
      const k = e.key.toLowerCase();
      const t = TOOLS[Number(k) - 1];
      if (t) {
        interact?.setTool(t.id);
        return true;
      }
      if (k === 'p') {
        lab.poke();
        return true;
      }
      return false;
    },
    onOpenCard,
  };
}

/** A setting about to be chosen, in words: "raise glucose to 12 mM", "add insulin". */
export function describePart(part, env) {
  const [[key, value]] = Object.entries(part);
  const s = SLIDERS.find((x) => x.key === key);
  if (s) return `${value > env[key] ? 'raise' : value < env[key] ? 'lower' : 'keep'} ${s.label.toLowerCase()} to ${s.format(value)}`;
  const w = SWITCHES.find((x) => x.key === key);
  return `${value ? 'add' : 'take away'} ${w ? w.label.toLowerCase() : key}`;
}
