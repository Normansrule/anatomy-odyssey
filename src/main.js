import '@fontsource/atkinson-hyperlegible-next/latin-400.css';
import '@fontsource/atkinson-hyperlegible-next/latin-700.css';
import '@fontsource-variable/archivo/standard.css';
import './styles/app.css';

import { chemFor, drawnFormula } from './science/compounds.js';
import { pretty } from './science/formula.js';
import { createRenderer, applySize } from './engine/renderer.js';
import { TierEngine } from './engine/tierEngine.js';
import { SCENES } from './scenes/registry.js';
import { SYSTEMS, DEFAULT_SYSTEMS } from './scenes/body.js';
import { loadBodyParts } from './scenes/bodyMeshes.js';
import { DIVES, TIERS, getDive, locateStep } from './data/dives.js';
import { getCard } from './data/cards.js';
import { statsFor } from './data/stats.js';
import { getLibraryEntry } from './data/library.js';
import { computeUsedBy, sideTripPath, routeTo } from './science/graph.js';
import { formatLength, gaugeFraction, GAUGE_TOP_EXP, GAUGE_BOTTOM_EXP } from './science/scale.js';
import { buildGauge, updateGauge, updateScaleBar } from './ui/gauge.js';
import { playPlateHead, releasePlateHead, seekPlateHead } from './ui/motion.js';
import { metersAtFraction, planSlide, keyStep } from './ui/scaleSlider.js';
import { createSheet } from './ui/sheet.js';
import { createKey } from './ui/key.js';
import { renderCard, renderPlanned } from './ui/panel.js';
import { renderAbout } from './ui/about.js';
import { buildIndex, search, normalizeQuery } from './ui/search.js';
import { createSceneControls } from './ui/sceneControls.js';
import { createCellLab } from './ui/cellLab.js';
import { openKeys } from './ui/keys.js';
import { createTour } from './ui/tour.js';
import { ZOOM, zoomAnchors, nearestToRay, zoomIntent } from './ui/zoomGuide.js';
import { Raycaster, Vector2, Vector3 } from 'three/webgpu';
import { AT } from './data/dives.js';
import { openQuiz, hasQuiz } from './ui/quiz.js';
import { openGlossary } from './ui/glossary.js';
import { renderAtlas } from './ui/atlas.js';
import { el, clear } from './ui/dom.js';
import { captionRows } from './ui/layerCaptions.js';
import { createSound } from './ui/sound.js';
import { progress } from './storage/progress.js';
import { FrameBenchmark, validMeasurement } from './engine/benchmark.js';
import { setSurfaceOptions, detailFor } from './engine/textures/surfaces.js';

const $ = (id) => document.getElementById(id);
const app = $('app');
const canvas = $('view');
const systemReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
// Wide screens show the card as a column on the right; narrower ones as a sheet along the bottom (app.css).
const wide = window.matchMedia('(min-width: 900px)');

const usedBy = computeUsedBy();
const index = buildIndex();

const settings = {
  motion: ['system', 'reduce', 'full'].includes(progress.pref('motion')) ? progress.pref('motion') : 'system',
  quality: ['low', 'auto', 'high'].includes(progress.pref('quality')) ? progress.pref('quality') : 'auto',
  speak: Boolean(progress.pref('speak', false)),
  benchmark: validMeasurement(progress.pref('benchmark', null)) ? progress.pref('benchmark', null) : null,
  look: ['natural', 'stain'].includes(progress.pref('look')) ? progress.pref('look') : 'natural',
  theme: ['system', 'light', 'dark'].includes(progress.pref('theme')) ? progress.pref('theme') : 'system',
};
// Light sheet or slate: the setting wins, otherwise the device's preference.
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (settings.theme === 'system' ? systemDark.matches : settings.theme === 'dark');
function applyTheme() {
  if (settings.theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = settings.theme;
}
applyTheme();
let applySurfaces = () => setSurfaceOptions({ look: settings.look, detail: detailFor(settings.quality, settings.benchmark?.tier) });
applySurfaces();
const reducedMotion = () => (settings.motion === 'system' ? systemReduce.matches : settings.motion === 'reduce');
// The page's own motion (headings, callouts, the neatline) follows the same choice as the camera.
function applyMotion() {
  document.documentElement.dataset.motion = reducedMotion() ? 'reduce' : 'full';
}
applyMotion();

const state = {
  dive: getDive('skeletal'),
  path: getDive('skeletal').steps,
  stepIndex: 0,
  openCard: null, // { kind: 'card' | 'library', id }
  expert: Boolean(progress.pref('expert', false)),
  systems: sanitizeSystems(progress.pref('systems', DEFAULT_SYSTEMS)),
};

function sanitizeSystems(list) {
  const ids = SYSTEMS.map((s) => s.id);
  return Array.isArray(list) ? list.filter((x) => ids.includes(x)) : [...DEFAULT_SYSTEMS];
}

/** Tier of a card's home step, wherever it lives. */
function tierOf(stepId) {
  const lib = getLibraryEntry(stepId);
  if (lib?.step) return lib.step.tier;
  return locateStep(stepId)?.dive.steps.find((s) => s.id === stepId)?.tier;
}

async function main() {
  // The detailed body anatomy downloads while the renderer starts.
  const anatomy = loadBodyParts();
  anatomy.catch((err) => {
    console.warn('Detailed anatomy unavailable; showing the simplified figure.', err);
    app.append(el('p', { class: 'notice', role: 'status', text: 'Showing the simplified figure: the measured body could not load.' }));
  });
  let renderer;
  let backend;
  try {
    ({ renderer, backend } = await createRenderer(canvas));
  } catch (err) {
    showFatal('Anatomy Odyssey could not start 3D graphics. It needs a browser with WebGPU or WebGL 2 enabled, such as a current Chrome, Edge, Firefox or Safari.');
    console.error(err);
    return;
  }

  const engine = new TierEngine({ renderer, canvas, scenes: SCENES, reducedMotion: reducedMotion() });
  engine.systems = state.systems;
  // Textures and studio reflections follow the picture setting and the device measurement.
  const setSurfaces = applySurfaces;
  applySurfaces = () => {
    const o = setSurfaces();
    engine.setEnvironment(o.detail > 0);
    return o;
  };
  applySurfaces();
  const resize = () => {
    applySize(renderer, engine.camera, canvas, settings.quality, settings.benchmark?.tier);
    // Bloom costs a few full-screen passes: on with the high setting, off with low, and on auto unless the device measured slow.
    engine.glowAllowed = settings.quality === 'high' || (settings.quality === 'auto' && settings.benchmark?.tier !== 'low');
  };
  // First launch (or after "Measure again"): time a few seconds of frames to tune "Balanced".
  let bench = settings.benchmark ? null : new FrameBenchmark();
  resize();
  new ResizeObserver(resize).observe(canvas);
  systemReduce.addEventListener('change', () => {
    engine.reducedMotion = reducedMotion();
    applyMotion();
  });
  engine.setTheme(isDark());
  systemDark.addEventListener('change', () => engine.setTheme(isDark()));

  const currentStep = () => state.path[state.stepIndex];
  const onSideTrip = () => state.path.some((s) => s.sideTrip);

  // ── Gauge, scale bar, track ───────────────────────────────────────
  const gauge = { marker: $('gauge-marker'), value: $('gauge-value'), stops: [], currentIndex: 0 };
  const scaleBar = { bar: $('scalebar-bar'), label: $('scalebar-label') };
  let trackItems = [];

  function setPath(path) {
    state.path = path;
    gauge.stops = buildGauge($('gauge-rail'), path);
    const list = clear($('track-steps'));
    trackItems = path.map((s, i) => {
      const btn = el('button', { class: `track__step${s.sideTrip ? ' track__step--side' : ''}`, onclick: () => goTo(i) },
        el('span', { class: 'track__num', text: String(i + 1) }),
        el('span', { class: 'track__title', text: s.title }),
      );
      list.append(el('li', {}, btn));
      return btn;
    });
    $('dive-button').textContent = state.dive.title;
  }

  function refreshTrack() {
    const visited = progress.visited();
    trackItems.forEach((btn, i) => {
      const s = state.path[i];
      const key = `${state.dive.id}:${s.id}`;
      btn.classList.toggle('is-current', i === state.stepIndex);
      btn.classList.toggle('is-visited', visited.has(key));
      if (i === state.stepIndex) {
        btn.setAttribute('aria-current', 'step');
        const list = btn.closest('.track__steps');
        if (list && list.scrollWidth > list.clientWidth) {
          list.scrollTo({ left: btn.offsetLeft - list.clientWidth / 2 + btn.offsetWidth / 2, behavior: reducedMotion() ? 'auto' : 'smooth' });
        }
      } else {
        btn.removeAttribute('aria-current');
      }
      btn.setAttribute('aria-label', `Tier ${s.tier}: ${s.title}${s.sideTrip ? ' (side trip)' : ''}${visited.has(key) ? ', visited' : ''}`);
    });
    const next = state.path[state.stepIndex + 1];
    $('back-button').disabled = state.stepIndex === 0;
    $('next-button').disabled = !next;
    $('next-button').textContent = next ? `Dive deeper: ${next.title}` : 'Deepest tier';
    gauge.currentIndex = state.stepIndex;
    $('systems').hidden = currentStep().scene !== 'body';
    app.dataset.tier = String(currentStep().tier);
    app.dataset.module = state.dive.kind === 'module' ? 'true' : 'false';
  }

  // ── Turn around (whole-body tier) ──────────────────────────────────
  // A wall chart of the body comes as a front plate and a back plate; this turns the model to show the other.
  // ── Sound (off until turned on; nothing is loaded, every cue is synthesized) ──
  const sound = createSound({ enabled: progress.pref('sound', false) === true });
  const soundButton = $('sound-button');
  const showSound = () => soundButton.setAttribute('aria-pressed', String(sound.enabled));
  showSound();
  soundButton.addEventListener('click', () => {
    sound.enabled = !sound.enabled;
    progress.setPref('sound', sound.enabled);
    showSound();
    sound.tick();
  });
  const turnButton = el('button', { class: 'system-chip system-chip--turn', type: 'button', 'aria-keyshortcuts': 'B', onclick: () => {
    if (!engine.busy) sound.whoosh(false);
    engine.turnAround();
  } },
    el('span', { class: 'system-chip__turn', 'aria-hidden': 'true', text: '↻' }), el('span', { class: 'system-chip__label', text: 'See the back' }));
  // Taking the body apart stands its systems in a row, like the plates of an anatomy atlas side by side.
  const apartButton = el('button', {
    class: 'system-chip system-chip--turn system-chip--apart',
    'aria-keyshortcuts': 'A',
    type: 'button',
    onclick: async () => {
      // Fit the row between the scale and the card, the part of the screen the plate shows.
      const f = plateFrame();
      const widthFraction = Math.min(1, Math.max(0.3, (f.right - f.left) / app.getBoundingClientRect().width));
      if (!engine.busy) sound.whoosh(!engine.current?.built.apart);
      if (await engine.setApart(!engine.current?.built.apart, { widthFraction })) {
        keyBuilt = null; // renumber for the new layout
        showFacing(engine.facing());
      }
    },
  }, el('span', { class: 'system-chip__turn', 'aria-hidden': 'true', text: '⇹' }), el('span', { class: 'system-chip__label', text: 'Take apart' }));
  // The X-ray: the body as the shadow it casts on a film, bone white and lungs black.
  const xrayButton = el('button', {
    class: 'system-chip system-chip--turn system-chip--xray',
    'aria-keyshortcuts': 'X',
    'aria-pressed': 'false',
    type: 'button',
    onclick: async () => {
      const built = engine.current?.built;
      if (!built?.setXray || engine.busy) return;
      if (built.apart) {
        const f = plateFrame();
        const widthFraction = Math.min(1, Math.max(0.3, (f.right - f.left) / app.getBoundingClientRect().width));
        await engine.setApart(false, { widthFraction });
      }
      if (!built.setXray(!built.xray)) return;
      sound.whoosh(built.xray);
      showFacing(engine.facing());
      if (built.xray) openCard('x-ray');
    },
  }, el('span', { class: 'system-chip__turn', 'aria-hidden': 'true', text: '◩' }), el('span', { class: 'system-chip__label', text: 'X-ray' }));
  $('systems').append(turnButton, xrayButton, apartButton);
  /** Say which side is in view and whether the body is apart: on the buttons, and under the plate's heading. */
  function showFacing(facing) {
    const apart = !!engine.current?.built.apart;
    turnButton.querySelector('.system-chip__label').textContent = facing === 'back' ? 'See the front' : 'See the back';
    apartButton.querySelector('.system-chip__label').textContent = apart ? 'Put together' : 'Take apart';
    const xray = !!engine.current?.built.xray;
    xrayButton.setAttribute('aria-pressed', String(xray));
    xrayButton.hidden = !engine.current?.built.setXray;
    app.classList.toggle('is-xray', xray); // the plate's heading lifts off the dark film
    const notes = [facing === 'back' && 'seen from behind', apart && 'systems apart', xray && 'X-ray'].filter(Boolean);
    $('plate-dive').textContent = [state.dive.title, ...notes].join(' · ');
    // Apart, each system's caption carries its own figure, so the plate's steps aside.
    $('plate-fact').classList.toggle('is-tucked', apart);
  }
  /** Under each system standing in the row, its name, as an atlas captions its plates. */
  const captionsEl = $('layer-captions');
  // Each caption is a button: its name, the system's headline figure under it, and
  // pointing at it lifts that system off the floor, as pointing at the figure does.
  function layerCaption(l) {
    const [fact] = statsFor(l.card);
    const lift = (id) => engine.current?.built.lift?.(id);
    return el('button', {
      type: 'button',
      class: 'layer-caption',
      dataset: { id: l.id },
      onclick: () => {
        if (!l.card) return;
        sound.pop();
        openCard(l.card);
      },
      onpointerenter: () => lift(l.id),
      onpointerleave: () => lift(null),
      onfocus: () => lift(l.id),
      onblur: () => lift(null),
    }, el('span', { class: 'layer-caption__name', text: l.label }), fact && el('span', { class: 'layer-caption__fact', text: `${fact.value} ${fact.unit}` }));
  }
  function placeLayerCaptions() {
    const layers = engine.busy ? [] : (engine.current?.built.layers?.() ?? []);
    if (captionsEl.childElementCount !== layers.length || [...captionsEl.children].some((c, i) => c.dataset.id !== layers[i].id)) {
      captionsEl.replaceChildren(...layers.map(layerCaption));
    }
    const root = engine.current?.built.root;
    const back = engine.facing?.() === 'back';
    // Captions stand on the floor in front of each figure, on the viewer's side.
    const points = layers.map(({ at: [x, y, z] }) => (root ? engine.toScreen(root.localToWorld(new Vector3(x, y, back ? -z : z))) : null));
    // Neighbouring figures closer than a caption is wide: stagger the captions
    // onto two rows; closer still (a phone), drop them and let the colored
    // system chips below serve as the legend.
    const { gap, drop } = captionRows(points.map((p) => p?.x));
    captionsEl.classList.toggle('layer-captions--tight', gap !== 'one');
    const lifted = engine.current?.built.lifted ?? null;
    layers.forEach((l, i) => {
      const at = points[i];
      const c = captionsEl.children[i];
      c.hidden = !at || gap === 'none';
      c.classList.toggle('is-lifted', l.id === lifted);
      if (at) c.style.transform = `translate(${at.x.toFixed(1)}px, ${(at.y + (drop && i % 2 ? drop : 0)).toFixed(1)}px) translate(-50%, 0)`;
    });
  }

  // ── Systems toggles (whole-body tier) ─────────────────────────────
  for (const sys of SYSTEMS) {
    const b = el('button', {
      class: `system-chip system-chip--${sys.id}`,
      'aria-pressed': String(state.systems.includes(sys.id)),
      onclick: () => {
        const on = state.systems.includes(sys.id);
        state.systems = on ? state.systems.filter((x) => x !== sys.id) : [...state.systems, sys.id];
        b.setAttribute('aria-pressed', String(!on));
        sound.tick();
        engine.setSystems(state.systems);
        progress.setPref('systems', state.systems);
        if (state.openCard) reopen();
      },
    }, el('span', { class: 'system-chip__swatch', 'aria-hidden': 'true' }), sys.label);
    $('systems').append(b);
  }
  function ensureSystems(ids = []) {
    let changed = false;
    for (const id of ids) {
      if (state.systems.includes(id)) continue;
      state.systems = [...state.systems, id];
      $('systems').querySelector(`.system-chip--${id}`)?.setAttribute('aria-pressed', 'true');
      changed = true;
    }
    if (changed) engine.setSystems(state.systems);
  }

  // ── Scene controls ────────────────────────────────────────────────
  const sceneControls = createSceneControls({
    panel: $('scene-controls'),
    label: $('scene-range-label'),
    value: $('scene-value'),
    range: $('scene-range'),
    presets: $('scene-presets'),
    readout: $('scene-readout'),
  });

  // ── Scale slider ──────────────────────────────────────────────────
  // The scale column is one slider from 10 m to 0.1 nm: drag it (or use the
  // arrow and Page keys) and the view zooms there, flying plate to plate.
  const gaugeEl = $('gauge');
  const slider = { target: null, dragging: false };
  const railFraction = (e) => {
    const r = $('gauge-rail').getBoundingClientRect();
    return (e.clientY - r.top) / r.height;
  };
  function startSlide(meters) {
    if (slider.target === null) {
      tour.stop();
      hideIntro();
    }
    slider.target = meters;
  }
  function stopSlide() {
    slider.target = null;
    slider.dragging = false;
    delete gaugeEl.dataset.dragging;
    engine.setZoomGoal(null);
  }
  /** Each frame: zoom within this plate, or fly on to the neighbor nearer the size asked for. */
  function slide() {
    if (slider.target === null || engine.busy) return;
    const plan = planSlide(state.path, state.stepIndex, slider.target);
    if (plan.kind === 'step') {
      engine.setZoomGoal(null);
      goTo(plan.index, { quick: true });
      return;
    }
    engine.setZoomGoal(plan.ratio);
    if (!slider.dragging && Math.abs(Math.log(engine.zoomRatio() / plan.ratio)) < 0.01) stopSlide();
  }
  gaugeEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    gaugeEl.setPointerCapture(e.pointerId);
    slider.dragging = true;
    gaugeEl.dataset.dragging = 'true';
    startSlide(metersAtFraction(railFraction(e)));
    e.preventDefault();
  });
  gaugeEl.addEventListener('pointermove', (e) => {
    if (slider.dragging) slider.target = metersAtFraction(railFraction(e));
  });
  for (const type of ['pointerup', 'pointercancel']) {
    gaugeEl.addEventListener(type, () => {
      slider.dragging = false;
      delete gaugeEl.dataset.dragging;
    });
  }
  gaugeEl.addEventListener('keydown', (e) => {
    const ends = { Home: GAUGE_TOP_EXP, End: GAUGE_BOTTOM_EXP };
    const decades = keyStep(e.key);
    if (!decades && !(e.key in ends)) return;
    e.preventDefault();
    e.stopPropagation();
    const from = Math.log10(slider.target ?? engine.viewMeters());
    const to = e.key in ends ? ends[e.key] : Math.min(GAUGE_TOP_EXP, Math.max(GAUGE_BOTTOM_EXP, from + decades));
    startSlide(10 ** to);
  });

  // ── Card panel ────────────────────────────────────────────────────
  const panel = $('panel');
  const panelBody = $('panel-body');
  const cardCtx = () => ({
    currentStep: currentStep(),
    nextStep: state.path[state.stepIndex + 1],
    onSideTrip: onSideTrip(),
    usedBy,
    expert: state.expert,
    tierOf,
    hasQuiz: hasQuiz(state.dive.id),
    keyParts: () => key.parts(),
    onDive: () => goTo(state.stepIndex + 1),
    onBranch: () => takeBranch(),
    onQuiz: () => startQuiz(),
    onRelated: (diveId) => switchDive(diveId),
    onOpenCard: (id) => openCard(id),
    onOpenLibrary: (id) => openLibrary(id),
    onExplore: (id) => explore(id),
    onJumpDive: (diveId, libraryId) => {
      const dive = getDive(diveId);
      if (!dive) return;
      const onMain = dive.steps.find((s) => s.shared === libraryId);
      const via = dive.steps.find((s) => s.branch?.via.includes(libraryId));
      switchDive(diveId, (onMain ?? via)?.id);
    },
    onToggleExpert: () => {
      state.expert = !state.expert;
      progress.setPref('expert', state.expert);
      reopen();
      panelBody.querySelector('.switch')?.focus();
    },
  });
  function openCard(id, { focus = true } = {}) {
    if (!getCard(id)) return;
    state.openCard = { kind: 'card', id };
    renderCard(panelBody, id, cardCtx());
    showPanel(focus);
  }
  function openLibrary(id) {
    state.openCard = { kind: 'library', id };
    renderPlanned(panelBody, id, cardCtx());
    showPanel(true);
  }
  function reopen() {
    if (!state.openCard) return;
    if (state.openCard.kind === 'card') renderCard(panelBody, state.openCard.id, cardCtx());
    else renderPlanned(panelBody, state.openCard.id, cardCtx());
  }
  function showPanel(focus) {
    // A card that opens on a phone starts low; one already open keeps its height.
    if (panel.hidden) sheet.set('peek');
    panel.hidden = false;
    panelBody.scrollTop = 0;
    const title = $('card-title');
    if (focus && title) {
      title.setAttribute('tabindex', '-1');
      title.focus({ preventScroll: true });
    }
  }
  function closePanel() {
    panel.hidden = true;
    state.openCard = null;
  }
  $('panel-close').addEventListener('click', closePanel);
  const sheet = createSheet({ panel, handle: $('panel-handle'), body: panelBody, isPhone: () => !wide.matches });

  // ── The living key ────────────────────────────────────────────────
  // Numbers on the model match the card's key; pointing at either lights both.
  const key = createKey({ app, marksEl: $('marks'), leaderEl: $('leader'), lineEl: $('leader-line'), calloutsEl: $('callouts'), engine, frame: plateFrame });
  // ── The cell lab: the game the living-cell scene plays ────────────
  const cellLab = createCellLab({ app, sound, announce });

  /** The open part of the plate, in pixels from the sheet's corner: where chart labels may go. */
  function plateFrame() {
    const box = app.getBoundingClientRect();
    const rect = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    const intro = $('intro');
    const left = Math.max(rect('.gauge').right, intro.hidden ? 0 : intro.getBoundingClientRect().right) - box.left + 20;
    const open = !panel.hidden;
    const labEl = cellLab.root;
    const right = (open ? panel.getBoundingClientRect().left : !labEl.hidden && labEl.offsetWidth ? labEl.getBoundingClientRect().left : box.right) - box.left - 20;
    // The heading sits in the plate's top left corner: parts beside or below it are labeled, and the
    // left column of labels starts under the heading and its key figure.
    const head = rect('.scalebar');
    const top = rect('.topbar').bottom - box.top + 12 + 16;
    const headBottom = Math.max(top, (head ? head.bottom : 0) - box.top + 12);
    let bottom = rect('.track').top - box.top;
    const strip = cellLab.strip;
    if (!strip.hidden && strip.offsetHeight) bottom = Math.min(bottom, strip.getBoundingClientRect().top - box.top);
    const chips = $('systems');
    if (!chips.hidden && chips.childElementCount) bottom = Math.min(bottom, chips.getBoundingClientRect().top - box.top);
    const fact = $('plate-fact');
    const chem = $('plate-chem');
    const lowest = [fact, chem].filter((n) => !n.hidden && n.offsetHeight).map((n) => n.getBoundingClientRect().bottom);
    const topLeft = lowest.length ? Math.max(headBottom, Math.max(...lowest) - box.top + 12) : headBottom;
    return { left, right, top, topLeft, bottom: bottom - 12 };
  }
  // Pointing at a chart label lights its part; clicking it opens the part's card.
  const marksEl = $('marks');
  const calloutOf = (e) => e.target.closest?.('.mark');
  marksEl.addEventListener('pointerover', (e) => {
    const m = calloutOf(e);
    if (!m) return;
    key.setHot(m.dataset.card);
    engine.hoverCard(m.dataset.card);
  });
  marksEl.addEventListener('pointerout', (e) => {
    const m = calloutOf(e);
    if (!m || m.contains(e.relatedTarget)) return;
    key.setHot(null);
    engine.setHover(null);
  });
  marksEl.addEventListener('click', (e) => {
    const m = calloutOf(e);
    if (m) openCard(m.dataset.card);
  });
  let keyBuilt = null;
  let keyFacing = 'front';
  /** Renumber the key when the model on screen changes, or is turned to show its other side. True if it did. */
  function syncKey() {
    const built = engine.current?.built ?? null;
    const facing = engine.busy ? keyFacing : engine.facing();
    if (built === keyBuilt && facing === keyFacing) return false;
    keyBuilt = built;
    keyFacing = facing;
    showFacing(facing);
    // A dive's own parts come first, so the muscular dive's chart names muscles before bones.
    const own = (id) => getCard(id)?.system === state.dive.id;
    const ids = engine.structures();
    // Then the ones in view from this side: a card seen from one side only (seen: 'back') ranks
    // first from that side and last from the other, and muscles under others (deep) come last.
    const inView = (id) => {
      const c = getCard(id);
      return c?.seen ? c.seen === facing : !c?.deep;
    };
    const mine = [...ids.filter((id) => own(id) && inView(id)), ...ids.filter((id) => own(id) && !inView(id))];
    // A part seen only from the other side, or buried under others, stays in the key but gets no label on the chart.
    // Taken apart, each system's caption names it and the parts are named when pointed at, so lines don't cross the row.
    const chartParts = engine.current?.built.chartParts;
    const behind = engine.current?.built.apart ? ids : chartParts ? ids.filter((id) => !chartParts.includes(id)) : ids.filter((id) => !inView(id));
    if (chartParts) mine.push(...chartParts.filter((id) => ids.includes(id) && !mine.includes(id)));
    // A dive's chart labels its own parts and only a few others; the whole body labels as many as fit.
    key.setParts([...mine, ...ids.filter((id) => !own(id))], { lead: mine.filter((id) => !behind.includes(id)).length, offChart: behind });
    return true;
  }
  const keyItem = (e) => e.target.closest?.('.key__item');
  const lightKey = (e) => {
    const b = keyItem(e);
    if (!b) return;
    key.setHot(b.dataset.card, b);
    engine.hoverCard(b.dataset.card);
  };
  const dimKey = (e) => {
    const b = keyItem(e);
    if (!b || b.contains(e.relatedTarget)) return;
    key.setHot(null);
    engine.setHover(null);
  };
  panelBody.addEventListener('pointerover', lightKey);
  panelBody.addEventListener('focusin', lightKey);
  panelBody.addEventListener('pointerout', dimKey);
  panelBody.addEventListener('focusout', dimKey);
  panelBody.addEventListener('click', (e) => {
    const b = keyItem(e);
    if (b) openCard(b.dataset.card, { focus: e.detail === 0 });
  });

  // ── Navigation ────────────────────────────────────────────────────
  async function goTo(i, { thenOpen, fromFocus, keepTour = false, quick = false } = {}) {
    if (i < 0 || i >= state.path.length) return false;
    if (!keepTour) tour.stop();
    if (i === state.stepIndex) {
      if (thenOpen) openCard(thenOpen);
      return true;
    }
    if (engine.busy) return false;
    const forward = i > state.stepIndex;
    state.stepIndex = i;
    beginMove();
    // Mid-drag, the key turns to the new plate as its model appears, not after the flight.
    const onSwap = quick && !panel.hidden && wide.matches
      ? () => {
          syncKey();
          openCard(state.path[i].card, { focus: false });
        }
      : undefined;
    await engine.transition(state.path[i], forward, { fromFocus, quick, onSwap });
    if (!quick) sound.step(state.path[i].tier, forward); // each plate's note, lower the deeper you go
    arrive(thenOpen);
    return true;
  }

  function beginMove() {
    app.dataset.busy = 'true';
    // While the scale slider drives, the key stays put (it refreshes on arrival), so the view doesn't shift sideways mid-drag.
    if (slider.target === null) closePanel();
    sceneControls.hide();
    cellLab.detach();
    app.classList.remove('is-darkfield');
    hideIntro();
    refreshTrack();
  }

  function arrive(thenOpen) {
    app.dataset.busy = 'false';
    const s = currentStep();
    // Back on the main path at or above a side trip's start: restore the main path.
    if (!s.sideTrip && state.path !== state.dive.steps && onSideTrip()) {
      setPath(state.dive.steps);
      state.stepIndex = state.dive.steps.findIndex((p) => p.id === s.id);
    }
    if (s.systems) ensureSystems(s.systems);
    progress.markVisited(`${state.dive.id}:${s.id}`);
    refreshTrack();
    sceneControls.attach(engine.current?.built.controls);
    attachLab();
    syncKey();
    setPlateHead(s);
    announce(`${TIERS[s.tier]} tier: ${s.title}${s.sideTrip ? ', side trip' : ''}. The view is about ${formatLength(s.frameMeters).text} tall.`);
    if (thenOpen) openCard(thenOpen, { focus: !tour.active });
    else if (wide.matches && !tour.active && !cellLab.active) openCard(s.card, { focus: false });
  }

  /** A scene that plays as a lab (the living cell) gets the lab's panel, and a dark microscope field. */
  let labFlown = null;
  let flyIn = null;
  const flyAxis = new Vector3(0, 1, 0);
  function attachLab() {
    const built = engine.current?.built;
    app.classList.toggle('is-darkfield', Boolean(built?.darkField));
    if (built?.lab) {
      if (built !== labFlown && !reducedMotion()) startFlyIn();
      labFlown = built;
      cellLab.attach(built);
    } else cellLab.detach();
  }

  // Arriving at the lab, the camera swings in from afar to the cell, as a microscope racks into focus.
  function startFlyIn() {
    const base = engine.camera.position.clone().sub(engine.controls.target);
    flyIn = { t: 0, base };
    stepFlyIn(0);
  }
  function stepFlyIn(dt) {
    if (!flyIn) return;
    flyIn.t = Math.min(1, flyIn.t + dt / 2.6);
    const e = 1 - (1 - flyIn.t) ** 3;
    const off = flyIn.base.clone().multiplyScalar(2.6 - 1.6 * e).applyAxisAngle(flyAxis, -0.9 * (1 - e));
    engine.camera.position.copy(engine.controls.target).add(off);
    engine.camera.lookAt(engine.controls.target);
    if (flyIn.t >= 1) flyIn = null;
  }
  // Any touch of the view hands the camera back at once.
  app.addEventListener('pointerdown', () => { flyIn = null; }, { capture: true });
  app.addEventListener('wheel', () => { flyIn = null; }, { capture: true, passive: true });

  /** The plate's heading, as a chart prints it: plate number and tier, the subject, the dive. */
  function setPlateHead(s) {
    const main = state.path.filter((p) => !p.sideTrip);
    const n = main.indexOf(s);
    const changed = $('plate-title').textContent !== s.title;
    if (changed) releasePlateHead(); // its letters back to plain text before the new title goes in
    $('plate-kicker').textContent = s.sideTrip ? `Side plate · ${TIERS[s.tier]} tier` : `Plate ${n + 1} of ${main.length} · ${TIERS[s.tier]} tier`;
    $('plate-title').textContent = s.title;
    $('plate-dive').textContent = state.dive.title;
    // The plate's headline number, printed under the heading like a chart's key figure.
    const [fact] = statsFor(s.card);
    $('plate-fact').hidden = !fact;
    if (fact) {
      $('plate-fact-value').textContent = fact.value;
      $('plate-fact-unit').textContent = fact.unit;
      $('plate-fact-label').textContent = fact.label.replace(/\s*\([^)]*\d{4}\)$/, ''); // the card cites the source
    }
    // Molecules carry their chemistry under the figure: the formula, and the reaction they take part in.
    // The plate keeps them short so the model stays clear: the full sheet is on the card.
    const chem = chemFor(s.card);
    const reaction = chem?.reactions[0];
    const formula = chem?.compound ? pretty(drawnFormula(chem.compound)) : '';
    $('plate-chem-formula').textContent = formula.length <= 18 ? formula : '';
    $('plate-chem-eq').textContent = reaction && reaction.text.length <= 36 ? reaction.text : '';
    $('plate-chem-label').textContent = reaction?.label ?? '';
    $('plate-chem').hidden = !$('plate-chem-formula').textContent && !reaction;
    // A new subject sets itself in type again: the heading rises out of its baseline.
    if (changed && !playPlateHead($('plate-head'))) restartAnimation($('plate-head'), 'is-set');
  }

  async function takeBranch() {
    const i = state.stepIndex;
    const path = sideTripPath(state.dive, i);
    if (!path || engine.busy) return;
    setPath(path);
    await goTo(i + 1, { fromFocus: engine.current?.built.branchFocus });
  }

  /** Switch to another dive or module, flying to `stepId` (default: its first step). */
  async function switchDive(diveId, stepId) {
    const dive = getDive(diveId);
    if (!dive || dive.status !== 'built' || engine.busy) return false;
    tour.stop();
    const target = Math.max(0, dive.steps.findIndex((s) => s.id === stepId));
    const step = dive.steps[target];
    const from = currentStep();
    state.dive = dive;
    setPath(dive.steps);
    state.stepIndex = target;
    progress.setPref('dive', dive.id);
    if (from.id === step.id && engine.retarget(step)) {
      arrive();
      return true;
    }
    beginMove();
    await engine.transition(step, step.frameMeters < engine.viewMeters());
    arrive();
    return true;
  }

  /** Fly along a route from routeTo(): a dive, a path through it (possibly with a detour), and the step to show. */
  async function travel(route, { thenOpen } = {}) {
    const dive = route && getDive(route.diveId);
    if (!dive || engine.busy) return false;
    tour.stop();
    const step = route.path[route.index];
    const from = currentStep();
    const forward = step.frameMeters < engine.viewMeters();
    state.dive = dive;
    setPath(route.path);
    state.stepIndex = route.index;
    progress.setPref('dive', dive.id);
    if (from.id === step.id && engine.retarget(step)) {
      arrive(thenOpen);
      return true;
    }
    beginMove();
    await engine.transition(step, forward);
    arrive(thenOpen);
    return true;
  }

  /** Zoom into a shared building block: from here if what you are looking at is made of it, otherwise by the best route. */
  function explore(libraryId) {
    const entry = getLibraryEntry(libraryId);
    if (!entry || entry.status !== 'built') {
      openLibrary(libraryId);
      return;
    }
    travel(routeTo(libraryId, { diveId: state.dive.id, path: state.path, index: state.stepIndex }));
  }

  $('back-button').addEventListener('click', () => goTo(state.stepIndex - 1));
  $('next-button').addEventListener('click', () => goTo(state.stepIndex + 1));

  // ── Dive picker ───────────────────────────────────────────────────
  const diveButton = $('dive-button');
  const diveMenu = $('dive-menu');
  // Each entry shows its color, the size range it covers and how many of its steps you have seen.
  const scaleRange = (d) => {
    const frames = d.steps.map((st) => st.frameMeters);
    const top = formatLength(Math.max(...frames), 2).text;
    const bottom = formatLength(Math.min(...frames), 2).text;
    return top === bottom ? `About ${top} across` : `${top} to ${bottom}`;
  };
  const menuColumns = el('div', { class: 'menu__columns' });
  diveMenu.append(menuColumns);
  const menuEntries = [];
  const addMenuGroup = (heading, dives) => {
    const col = el('div', { class: 'menu__group', role: 'group', 'aria-label': heading }, el('p', { class: 'menu__heading', text: heading }));
    for (const d of dives) {
      const pips = el('span', { class: 'menu__pips', 'aria-hidden': 'true' }, d.steps.map(() => el('span', { class: 'menu__pip' })));
      const item = el('button', {
        class: 'menu__item',
        role: 'menuitem',
        vars: { '--swatch': d.swatch ?? 'var(--accent)' },
        'aria-disabled': d.status === 'planned' ? 'true' : null,
        onclick: () => {
          if (d.status !== 'built') return;
          toggleMenu(false);
          switchDive(d.id);
        },
      },
      el('span', { class: 'menu__swatch', 'aria-hidden': 'true' }),
      el('span', { class: 'menu__title' }, d.title, d.badge ? el('span', { class: 'menu__badge', text: d.badge }) : null),
      el('span', { class: 'menu__summary', text: d.summary }),
      el('span', { class: 'menu__meta' }, el('span', { text: scaleRange(d) }), pips),
      );
      col.append(item);
      menuEntries.push({ d, item, pips });
    }
    menuColumns.append(col);
  };
  addMenuGroup('Dives', DIVES.filter((d) => d.kind === 'dive'));
  addMenuGroup('Modules', DIVES.filter((d) => d.kind === 'module'));
  function refreshMenu() {
    const visited = progress.visited();
    for (const { d, item, pips } of menuEntries) {
      const seen = d.steps.filter((st) => visited.has(`${d.id}:${st.id}`)).length;
      [...pips.children].forEach((pip, i) => pip.classList.toggle('is-seen', i < seen));
      item.setAttribute('aria-label', `${d.title}. ${d.summary} ${seen} of ${d.steps.length} steps visited.`);
      item.classList.toggle('is-current', d.id === state.dive.id);
      if (d.id === state.dive.id) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    }
  }
  function toggleMenu(open = diveMenu.hidden) {
    if (open) refreshMenu();
    diveMenu.hidden = !open;
    diveButton.setAttribute('aria-expanded', String(open));
    if (open) diveMenu.querySelector('button:not([aria-disabled])')?.focus();
  }
  diveButton.addEventListener('click', () => toggleMenu());

  // ── Search and jump ───────────────────────────────────────────────
  const input = $('search-input');
  const results = $('search-results');
  let active = -1;
  let current = [];
  function whereIs(cardId) {
    const card = getCard(cardId);
    if (!card) return null;
    const inPath = state.path.findIndex((s) => s.id === card.home);
    if (inPath >= 0) return { dive: state.dive, index: inPath, local: true };
    const found = locateStep(card.home, state.dive.id);
    return found ? { ...found, local: false } : null;
  }
  function renderResults() {
    clear(results);
    current.forEach((entry, i) => {
      let where = 'Planned building block';
      if (entry.kind === 'card') {
        const w = whereIs(entry.id);
        where = w ? `${w.local ? state.path[w.index].title : w.dive.title}` : getLibraryEntry(getCard(entry.id)?.home) ? 'Shared building block' : '';
      }
      results.append(el('li', {
        role: 'option',
        id: `sr-${i}`,
        class: `search__result${i === active ? ' is-active' : ''}`,
        'aria-selected': String(i === active),
        onmousedown: (e) => {
          e.preventDefault();
          choose(entry);
        },
      }, el('span', { class: 'search__title', text: entry.title }), el('span', { class: 'search__where', text: where })));
    });
    if (!current.length && normalizeQuery(input.value)) {
      results.append(el('li', { class: 'search__empty', role: 'option', 'aria-disabled': 'true', 'aria-selected': 'false', text: 'Nothing by that name yet. Try femur, heart, sarcomere or antibody.' }));
    }
    const open = Boolean(normalizeQuery(input.value));
    results.hidden = !open;
    input.setAttribute('aria-expanded', String(open));
    if (active >= 0) input.setAttribute('aria-activedescendant', `sr-${active}`);
    else input.removeAttribute('aria-activedescendant');
  }
  async function goToCard(cardId) {
    const card = getCard(cardId);
    if (!card) return;
    const w = whereIs(cardId);
    if (!w) {
      // Lives only in a shared scene reached by side trips or "made of" links.
      if (getLibraryEntry(card.home)) await travel(routeTo(card.home, { diveId: state.dive.id, path: state.path, index: state.stepIndex }), { thenOpen: card.id });
      return;
    }
    if (card.system) ensureSystems([card.system]);
    if (w.local) {
      goTo(w.index, { thenOpen: card.id });
    } else {
      await switchDive(w.dive.id, w.dive.steps[w.index].id);
      openCard(card.id);
    }
  }
  function choose(entry) {
    input.value = '';
    current = [];
    active = -1;
    renderResults();
    input.blur();
    if (entry.kind === 'library') openLibrary(entry.id);
    else goToCard(entry.id);
  }
  input.addEventListener('input', () => {
    current = search(index, input.value);
    active = current.length ? 0 : -1;
    renderResults();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && current.length) {
      active = (active + 1) % current.length;
      renderResults();
      e.preventDefault();
    } else if (e.key === 'ArrowUp' && current.length) {
      active = (active - 1 + current.length) % current.length;
      renderResults();
      e.preventDefault();
    } else if (e.key === 'Enter' && current[active]) {
      choose(current[active]);
      e.preventDefault();
    } else if (e.key === 'Escape') {
      input.value = '';
      current = [];
      renderResults();
      input.blur();
    }
  });
  input.addEventListener('blur', () => setTimeout(() => (results.hidden = true), 120));

  // ── Tour ──────────────────────────────────────────────────────────
  const tourButton = $('tour-button');
  const tour = createTour({
    caption: $('caption'),
    text: $('caption-text'),
    stopButton: $('caption-stop'),
    speakEnabled: () => settings.speak,
    currentStep,
    isLast: () => state.stepIndex >= state.path.length - 1,
    goNext: () => goTo(state.stepIndex + 1, { keepTour: true }),
    onChange: (on) => {
      tourButton.setAttribute('aria-pressed', String(on));
      tourButton.textContent = on ? 'Stop tour' : 'Play tour';
      app.dataset.tour = String(on);
    },
  });
  async function startTour() {
    if (tour.active) {
      tour.stop();
      return;
    }
    if (engine.busy) return;
    hideIntro();
    if (state.path !== state.dive.steps || state.stepIndex !== 0) {
      const top = state.dive.steps[0];
      setPath(state.dive.steps);
      state.stepIndex = 0;
      beginMove();
      await engine.transition(top, false);
      arrive();
    }
    closePanel();
    tour.play();
  }
  tourButton.addEventListener('click', startTour);

  // ── Quiz and glossary ─────────────────────────────────────────────
  function startQuiz() {
    openQuiz($('quiz'), $('quiz-body'), {
      diveId: state.dive.id,
      title: state.dive.title,
      onDone: (score, total) => progress.setPref(`quiz:${state.dive.id}`, `${score}/${total}`),
    });
  }
  $('glossary-button').addEventListener('click', () => openGlossary($('glossary'), $('glossary-body'), { onGo: goToCard }));
  $('atlas-button').addEventListener('click', () => renderAtlas($('atlas'), $('atlas-body'), {
    current: { diveId: state.dive.id, stepId: currentStep().id },
    onStep: (diveId, stepId) => switchDive(diveId, stepId),
    onTrip: (diveId, stepId) => {
      const dive = getDive(diveId);
      const from = dive.steps.findIndex((s) => s.branch?.via.includes(stepId));
      const path = sideTripPath(dive, from);
      travel({ diveId, path, index: path.findIndex((s) => s.sideTrip && s.id === stepId) });
    },
    onLibrary: (id) => explore(id),
  }));

  // ── About and settings ────────────────────────────────────────────
  const about = $('about');
  $('about-button').addEventListener('click', () => {
    renderAbout($('about-body'), {
      backend,
      settings,
      onClose: () => about.close(),
      onSetting: (name, value) => {
        settings[name] = value;
        progress.setPref(name, value);
        if (name === 'motion') {
          engine.reducedMotion = reducedMotion();
          applyMotion();
        }
        if (name === 'theme') {
          applyTheme();
          engine.setTheme(isDark());
        }
        if (name === 'quality') resize();
        if (name === 'look' || name === 'quality') {
          applySurfaces();
          engine.rebuild();
          sceneControls.attach(engine.current?.built.controls);
        }
      },
      onRemeasure: () => {
        settings.benchmark = null;
        progress.setPref('benchmark', null);
        resize();
        bench = new FrameBenchmark({ warmup: 20 });
        announce('Measuring this device for a few seconds.');
      },
      onReset: () => {
        progress.clear();
        refreshTrack();
        announce('Progress cleared.');
      },
    });
    about.showModal();
  });
  for (const d of [about, $('glossary'), $('quiz'), $('atlas'), $('keys')]) {
    d.addEventListener('click', (e) => {
      if (e.target === d) d.close();
    });
  }

  // ── Intro ─────────────────────────────────────────────────────────
  const intro = $('intro');
  function hideIntro() {
    if (!intro.hidden) {
      intro.hidden = true;
      progress.setPref('introSeen', true);
    }
  }
  if (!progress.pref('introSeen', false)) intro.hidden = false;
  $('intro-start').addEventListener('click', () => {
    hideIntro();
    goTo(1);
  });
  $('intro-tour').addEventListener('click', () => startTour());
  $('intro-game').addEventListener('click', () => {
    hideIntro();
    switchDive('living-cell');
  });
  // "Or start somewhere else": one button per dive, in its color.
  const introDives = $('intro-dives');
  for (const d of DIVES.filter((x) => x.kind === 'dive' && x.id !== 'skeletal')) {
    introDives.append(el('button', {
      class: 'intro__dive',
      vars: { '--swatch': d.swatch },
      onclick: () => {
        hideIntro();
        switchDive(d.id);
      },
    }, el('span', { class: 'menu__swatch', 'aria-hidden': 'true' }), d.title.replace(' dive', '')));
  }
  $('intro-explore').addEventListener('click', () => {
    hideIntro();
    openCard('body');
  });

  // ── Free zoom with a guide (src/ui/zoomGuide.js) ──────────────────
  const anchors = zoomAnchors(DIVES, [{ diveId: 'reflex', point: AT.knee, title: 'Knee-jerk reflex' }]);
  const guideEl = $('zoom-guide');
  const guideText = $('zoom-guide-text');
  const guideGo = $('zoom-guide-go');
  let guide = null; // { intent, act, text } currently shown
  let guideArmed = true; // re-armed once the view zooms back out of the trigger range
  let aimNdc = new Vector2(0, 0); // where the zoom is aimed: the pointer, or the middle of a pinch
  let locked = null; // the dive the zoom is heading for, kept until the view zooms back out
  const aimRay = new Raycaster();
  /** The dive under the aim point: nearest to the line of sight through it. */
  function aimedAnchor() {
    aimRay.setFromCamera(aimNdc, engine.camera);
    const { origin, direction } = aimRay.ray;
    return nearestToRay(anchors, origin.toArray(), direction.toArray());
  }
  function headingFor() {
    if (engine.zoomRatio() > 0.85) locked = null;
    else if (!locked) locked = aimedAnchor();
    return locked;
  }

  /** Fly from the whole body into the dive at an anchor, aiming at the anchor's point. */
  async function diveAt(anchor) {
    const dive = getDive(anchor.diveId);
    const index = dive?.steps.findIndex((s) => s.id === anchor.stepId) ?? -1;
    if (index < 0 || engine.busy) return;
    tour.stop();
    state.dive = dive;
    setPath(dive.steps);
    state.stepIndex = index;
    progress.setPref('dive', dive.id);
    beginMove();
    await engine.transition(dive.steps[index], true, { fromFocus: anchor.point });
    arrive();
  }

  function zoomTarget() {
    const s = currentStep();
    const r = engine.zoomRatio();
    const i = state.stepIndex;
    const onBody = s.scene === 'body';
    const next = state.path[i + 1];
    const prev = state.path[i - 1];
    const intent = zoomIntent(r, { canIn: onBody ? anchors.length > 0 : !!next, canOut: !!prev });
    if (!intent) return null;
    if (intent.endsWith('in')) {
      if (onBody) {
        const a = headingFor();
        if (!a) return null;
        return { intent, key: `a:${a.diveId}`, label: a.title, anchor: a, act: () => diveAt(a) };
      }
      return { intent, key: `n:${next.id}`, label: next.title, act: () => goTo(i + 1) };
    }
    return { intent, key: `p:${prev.id}`, label: prev.title, act: () => goTo(i - 1) };
  }

  function updateZoomGuide() {
    const t = !engine.busy && !tour.active && slider.target === null && engine.current ? zoomTarget() : null;
    if (!t) {
      if (guide) {
        guideEl.hidden = true;
        guide = null;
      }
      guideArmed = true;
      return;
    }
    const inward = t.intent.endsWith('in');
    const text = inward ? `Keep zooming in to reach: ${t.label}` : `Keep zooming out to go back to: ${t.label}`;
    if (!guide || guide.key !== t.key || guide.text !== text) {
      guideText.textContent = text;
      guideGo.textContent = inward ? `Go to ${t.label}` : 'Zoom out';
      guideEl.hidden = false;
    }
    guide = { ...t, text };
    if (t.intent.startsWith('go') && guideArmed && pressed.size === 0) {
      guideArmed = false;
      guideEl.hidden = true;
      guide = null;
      t.act();
    }
  }
  guideGo.addEventListener('click', () => guide?.act());
  // A pinch or drag in progress never triggers a move; it waits for the fingers to lift.
  const pressed = new Map(); // pointer id → [x, y]
  const ndcVector = (x, y) => {
    const r = canvas.getBoundingClientRect();
    return new Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  };
  canvas.addEventListener('pointerdown', (e) => {
    pressed.set(e.pointerId, [e.clientX, e.clientY]);
    stopSlide();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pressed.has(e.pointerId)) return;
    pressed.set(e.pointerId, [e.clientX, e.clientY]);
    if (pressed.size === 2) {
      // A pinch zooms toward the point between the fingers.
      const [[ax, ay], [bx, by]] = [...pressed.values()];
      aimNdc = ndcVector((ax + bx) / 2, (ay + by) / 2);
      engine.zoomAt(aimNdc);
    }
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) canvas.addEventListener(type, (e) => pressed.delete(e.pointerId));
  // Each wheel step zooms toward the point under the pointer. On the whole body,
  // zooming in also draws the view toward the nearest dive, so a zoom anywhere
  // ends somewhere there is more to see.
  canvas.addEventListener(
    'wheel',
    (e) => {
      stopSlide();
      aimNdc = ndcVector(e.clientX, e.clientY);
      engine.zoomAt(aimNdc);
      if (e.deltaY >= 0 || engine.busy || currentStep().scene !== 'body') return;
      const a = headingFor();
      if (a && engine.zoomRatio() < 0.8) engine.nudgeCursorZoom(new Vector3(...a.point), ZOOM.magnet);
    },
    { passive: true, capture: true },
  );

  // ── Picking and hover labels ──────────────────────────────────────
  const tooltip = $('tooltip');
  let down = null;
  const ndcOf = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 };
  };
  // A lab tool (poke, grab) takes a press on the cell before the camera sees it: this listener
  // runs in the capture phase on the sheet, ahead of the orbit controls' own on the canvas.
  let toolHeld = null;
  app.addEventListener('pointerdown', (e) => {
    const tools = cellLab.active ? cellLab.interact : null;
    if (e.target !== canvas || !tools || tools.tool === 'look' || e.button !== 0) return;
    if (!tools.down(engine.rayAt(ndcOf(e)))) return;
    toolHeld = e.pointerId;
    engine.controls.enabled = false;
    canvas.setPointerCapture?.(e.pointerId);
    down = null; // so the press opens no card
    e.preventDefault();
  }, { capture: true });
  canvas.addEventListener('pointermove', (e) => {
    if (toolHeld === e.pointerId) cellLab.interact?.move(engine.rayAt(ndcOf(e)));
  });
  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, (e) => {
      if (toolHeld !== e.pointerId) return;
      toolHeld = null;
      cellLab.interact?.up();
      engine.controls.enabled = true;
    });
  }
  canvas.addEventListener('pointerdown', (e) => (down = toolHeld === null ? { x: e.clientX, y: e.clientY } : null));
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    down = null;
    const hit = engine.pickAt(ndcOf(e));
    // A scene can take a tap for itself (the MRI scanner's Find it answers by a tap on the picture).
    if (hit && engine.current?.built.tap?.(hit)) {
      sound.tick();
      return;
    }
    if (hit) {
      sound.pop();
      openCard(hit.cardId, { focus: false });
    }
  });
  let hoverQueued = null;
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    hoverQueued = e;
    const at = ndcOf(e);
    engine.setLightAim(at.x, at.y); // the key light leans toward the pointer
  });
  canvas.addEventListener('pointerleave', () => {
    engine.setLightAim(0, 0);
    engine.current?.built.lift?.(null);
    hoverQueued = null;
    tooltip.hidden = true;
    engine.setHover(null);
    key.setHot(null);
  });
  function updateHover() {
    if (!hoverQueued) return;
    const e = hoverQueued;
    hoverQueued = null;
    if (e.buttons) {
      tooltip.hidden = true;
      engine.setHover(null);
      return;
    }
    const hit = engine.pickAt(ndcOf(e));
    const built = engine.current?.built;
    if (built?.apart) {
      const was = built.lifted;
      built.lift(hit ? built.systemOf(hit.object) : null);
      if (built.lifted && built.lifted !== was) sound.tick(); // a figure picked up
    }
    canvas.style.cursor = hit ? 'pointer' : '';
    engine.setHover(hit);
    key.setHot(hit?.cardId ?? null);
    if (!hit) {
      tooltip.hidden = true;
      return;
    }
    tooltip.textContent = hit.label ?? getCard(hit.cardId)?.title ?? '';
    tooltip.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 12}px)`;
    tooltip.hidden = false;
  }

  // ── Keyboard ──────────────────────────────────────────────────────
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') {
      if (tour.active) tour.stop();
      else if (!diveMenu.hidden) toggleMenu(false);
      else if (!panel.hidden) closePanel();
      return;
    }
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && cellLab.key(e)) {
      e.preventDefault(); // the lab's own keys: 1–3 pick a tool, P pokes
      return;
    }
    if (e.key === '?') {
      openKeys($('keys'), $('keys-body'));
      e.preventDefault();
    } else if (e.key === '/') {
      input.focus();
      e.preventDefault();
    } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
      goTo(state.stepIndex + 1);
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      goTo(state.stepIndex - 1);
      e.preventDefault();
    } else if (e.key === 'g' || e.key === 'G') {
      $('glossary-button').click();
    } else if (e.key === 'm' || e.key === 'M') {
      $('atlas-button').click();
    } else if (e.key === 't' || e.key === 'T') {
      startTour();
    } else if (e.key === 's' || e.key === 'S') {
      soundButton.click();
    } else if ((e.key === 'a' || e.key === 'A') && apartButton.isConnected && !apartButton.closest('[hidden]')) {
      apartButton.click(); // take the body apart, or put it together
    } else if ((e.key === 'x' || e.key === 'X') && xrayButton.isConnected && !xrayButton.closest('[hidden]') && !xrayButton.hidden) {
      xrayButton.click(); // see the body as an X-ray, or as itself
    } else if ((e.key === 'b' || e.key === 'B') && turnButton.isConnected && !turnButton.closest('[hidden]')) {
      turnButton.click(); // see the back, or the front again
    }
  });
  document.addEventListener('click', (e) => {
    if (!diveMenu.hidden && !diveMenu.contains(e.target) && e.target !== diveButton) toggleMenu(false);
  });

  // ── Start ─────────────────────────────────────────────────────────
  const params = new URLSearchParams(location.search);
  const startDive = getDive(params.get('dive'));
  if (startDive?.status === 'built') state.dive = startDive;
  setPath(state.dive.steps);
  const startParam = params.get('step');
  let startIndex = Math.max(0, state.path.findIndex((s) => s.id === startParam));
  // ?trip=1 (or a library step not on this dive's main path) opens the side trip or detour
  // that reaches it, preferring this dive (used by links and screenshot tests).
  if (startParam && getLibraryEntry(startParam) && (params.get('trip') || state.path[startIndex]?.id !== startParam)) {
    const from = state.dive.steps.findIndex((s) => s.branch?.via.includes(startParam));
    const route = from >= 0 ? null : routeTo(startParam, { diveId: state.dive.id, path: state.dive.steps, index: state.dive.steps.length - 1 });
    if (from >= 0) {
      setPath(sideTripPath(state.dive, from));
      startIndex = state.path.findIndex((s) => s.id === startParam);
    } else if (route) {
      state.dive = getDive(route.diveId);
      setPath(route.path);
      startIndex = route.index;
    }
  }
  state.stepIndex = startIndex;
  const first = currentStep();
  if (first.systems) {
    ensureSystems(first.systems);
    engine.systems = state.systems;
  }
  // Scenes drawn from the anatomy bundle (body.js, the digestive tract and the measured femur, heart, brain, lungs, kidney, pancreas and liver), with a simpler stand-in until it loads.
  const BODY_SCENES = new Set(['body', 'skeleton', 'digestive-tract', 'urinary-tract', 'femur', 'heart', 'heart-scan', 'mri', 'brain', 'lungs', 'kidney', 'pancreas', 'liver']);
  if (BODY_SCENES.has(first.scene)) await anatomy.catch(() => null);
  engine.show(first);
  // If the anatomy arrives while the simplified figure is on screen, swap it in place.
  anatomy.then(() => {
    if (BODY_SCENES.has(engine.current?.step.scene) && !engine.current.built.detailed) engine.rebuild();
  }, () => {});
  progress.markVisited(`${state.dive.id}:${first.id}`);
  refreshTrack();
  setPlateHead(first);
  sceneControls.attach(engine.current?.built.controls);
  attachLab();
  if (startIndex > 0 || startDive) {
    hideIntro();
    if (wide.matches && !cellLab.active) openCard(first.card, { focus: false });
  }

  let last = performance.now();
  let lastMeters = 0;
  renderer.setAnimationLoop((now) => {
    const rawMs = now - last;
    const dt = Math.min(0.1, Math.max(0, rawMs / 1000)); // rAF time can precede the first performance.now()
    last = now;
    if (bench && !document.hidden) {
      const result = bench.push(rawMs);
      if (result) {
        bench = null;
        settings.benchmark = { ...result, at: new Date().toISOString().slice(0, 10) };
        progress.setPref('benchmark', settings.benchmark);
        resize();
        applySurfaces(); // texture detail follows the measurement from the next scene on
      }
    }
    const insets = viewInsets();
    engine.setViewInsets(insets.top, insets.bottom);
    engine.setViewShift(viewShift(), viewShiftY(insets.bottom));
    slide();
    engine.update(dt);
    engine.render();
    if (syncKey() && state.openCard && !engine.busy) reopen();
    key.update(dt, { busy: engine.busy, reducedMotion: reducedMotion(), chart: wide.matches });
    updateHover();
    placeLayerCaptions();
    updateZoomGuide();
    sceneControls.sync();
    stepFlyIn(dt);
    cellLab.update(dt);
    const meters = engine.viewMeters();
    if (Math.abs(meters - lastMeters) / meters > 0.002) {
      lastMeters = meters;
      updateGauge(gauge, meters);
      updateScaleBar(scaleBar, engine.metersPerPixel());
      gaugeEl.setAttribute('aria-valuenow', Math.log10(meters).toFixed(2));
      gaugeEl.setAttribute('aria-valuetext', formatLength(meters, 2).text);
    }
    // While dragging, the marker stays under the finger; the view catches up.
    if (slider.dragging) gauge.marker.style.top = `${gaugeFraction(slider.target) * 100}%`;
  });
  app.dataset.ready = 'true';
  // For automated screenshot tests.
  window.__anatomyOdyssey = {
    engine, goTo, openCard, switchDive, takeBranch, startTour, backend, state,
    zoomHeading: () => locked?.diveId ?? null,
    seekPlateHead,
    // Where each dive starts on the whole body, in screen pixels (the guide's body picture).
    bodyAnchors: () => anchors.map((a) => ({ diveId: a.diveId, ...engine.toScreen(new Vector3(...a.point)) })),
  };
}

/** Center the subject in the uncovered part of the screen, between the gauge (or intro) and the card panel. */
function viewShift() {
  let gaugeRight = document.querySelector('.gauge')?.getBoundingClientRect().right ?? 0;
  const introEl = document.getElementById('intro');
  if (!introEl.hidden && wide.matches) gaugeRight = Math.max(gaugeRight, introEl.getBoundingClientRect().right);
  const panelEl = document.getElementById('panel');
  const labEl = document.getElementById('lab');
  const side = !panelEl.hidden ? panelEl : labEl && !labEl.hidden ? labEl : null;
  const sidePanel = side && wide.matches ? window.innerWidth - side.getBoundingClientRect().left : 0;
  return (sidePanel - gaugeRight * 0.8) / 2;
}

/**
 * The screen band the scene is framed into: below the top bar and above the
 * step track (and the body-system chips when they show). Returns the pixels
 * covered at the top and at the bottom of the canvas.
 */
function viewInsets() {
  const box = canvas.getBoundingClientRect();
  const visible = (node) => node && !node.hidden && node.offsetParent !== null && node.getBoundingClientRect().height > 0;
  const topbar = document.querySelector('.topbar');
  const top = visible(topbar) ? topbar.getBoundingClientRect().bottom - box.top + 6 : 0;
  let bottomEdge = box.bottom;
  // On phones the card is a sheet over the lower screen, so the view frames above it.
  const sheet = wide.matches ? null : document.getElementById('panel');
  // The lab's vital signs strip runs along the bottom of the plate; on phones its panel is a sheet too.
  const labSheet = wide.matches ? null : document.getElementById('lab');
  for (const node of [document.querySelector('.track'), document.getElementById('systems'), sheet, wide.matches ? document.getElementById('lab-vitals') : null, labSheet]) {
    if (visible(node) && node.childElementCount > 0) bottomEdge = Math.min(bottomEdge, node.getBoundingClientRect().top - 6);
  }
  return { top, bottom: box.bottom - bottomEdge };
}

/** On phones, lift the subject further when the scene controls panel covers the lower screen. */
function viewShiftY(bottomInset) {
  if (wide.matches) return 0;
  const controlsEl = document.getElementById('scene-controls');
  // Hidden, or tucked away by CSS while the card is open.
  if (!controlsEl || controlsEl.hidden || controlsEl.offsetParent === null) return 0;
  const covered = canvas.getBoundingClientRect().bottom - controlsEl.getBoundingClientRect().top;
  return Math.max(0, (covered - bottomInset) / 2);
}

/** Play a CSS animation keyed to `className` again from its start. */
function restartAnimation(node, className) {
  node.classList.remove(className);
  void node.offsetWidth; // a layout read, so the browser sees the class leave before it returns
  node.classList.add(className);
}

function announce(text) {
  $('announcer').textContent = text;
}

function showFatal(message) {
  app.dataset.ready = 'error';
  app.append(el('div', { class: 'fatal', role: 'alert' }, el('h1', { text: 'This browser cannot show the 3D view' }), el('p', { text: message })));
}

main();
