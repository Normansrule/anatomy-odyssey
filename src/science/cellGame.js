// The cell lab's game: a run of experiments on the living cell. Each one asks
// you to predict what the cell will do, then sets up the experiment and gives
// you a goal to reach with the lab's controls. Pure (no DOM), so it is tested
// in Node; src/ui/cellLab.js shows it.
//
// A mission is worth up to three stars: one for reaching its goal, one for
// predicting right, and one for doing it cleanly (each mission says what clean
// means). Points: 100 for a right prediction, 200 for the goal, 100 for clean.

import { NORMAL_ENV, initialCell, step, uvFlash } from './cellModel.js';

const settled = () => step(initialCell(), NORMAL_ENV, 30);

export const MISSIONS = [
  {
    id: 'power',
    title: 'Switch the power on',
    brief: 'This cell is starving: its bath has almost no glucose or oxygen, and its ATP, the energy it spends on everything, is running low.',
    predict: {
      q: 'Most of a cell’s ATP is made in its mitochondria. What do they need?',
      choices: ['Glucose and oxygen', 'Light and water', 'Calcium and salt', 'DNA and ribosomes'],
      answer: 0,
      explain: 'Mitochondria burn the pieces of glucose with oxygen and make about 28 ATP from each glucose, on top of the 2 that glycolysis makes in the cytoplasm.',
    },
    goal: 'Raise glucose and oxygen until ATP is above 85%, and hold it there for 5 seconds.',
    clean: 'within 25 seconds',
    uses: ['glucose', 'oxygen'],
    setup: () => ({ env: { ...NORMAL_ENV, glucose: 0.3, oxygen: 0.04 }, cell: { ...settled(), atp: 0.42, glucose: 0.2, stores: 0.3 } }),
    check: (c) => (c.held('atp > 0.85', c.s.atp > 0.85, 5) ? 'won' : null),
    isClean: (c) => c.elapsed < 25,
    progress: (c) => (c.s.atp > 0.85 ? 0.6 + 0.4 * Math.min(1, (c.holds['atp > 0.85'] ?? 0) / 5) : 0.6 * Math.max(0, (c.s.atp - 0.42) / 0.43)),
    won: 'Fed and breathing, its mitochondria glow: they are making ATP as fast as the cell spends it.',
  },
  {
    id: 'poke',
    title: 'Touch',
    brief: 'A cell feels being pressed. Choose the Poke tool and press on the cell’s membrane, its soft outer skin.',
    predict: {
      q: 'You press the membrane. What rushes in, through channels that stretching opens?',
      choices: ['Glucose', 'Calcium ions', 'DNA', 'Mitochondria'],
      answer: 1,
      explain: 'Stretch-gated channels open and calcium ions rush in. The cell keeps calcium ten thousand times lower inside than out, so a little that leaks in is a loud signal.',
    },
    goal: 'Poke the membrane three times and watch each calcium flash spread and fade.',
    clean: 'within 15 seconds',
    uses: ['poke'],
    setup: () => ({ env: { ...NORMAL_ENV }, cell: settled() }),
    check: (c) => (c.pokes >= 3 ? 'won' : null),
    isClean: (c) => c.elapsed < 15,
    progress: (c) => Math.min(1, c.pokes / 3),
    won: 'Each flash fades as pumps in the membrane and the ER push the calcium back out, spending ATP.',
  },
  {
    id: 'hypoxia',
    title: 'Cut the oxygen',
    brief: 'A blood clot blocks the vessel that feeds this cell, as in a heart attack or a stroke. Its oxygen is about to stop.',
    predict: {
      q: 'Oxygen stops. What happens to the cell’s ATP?',
      choices: ['Nothing: glycolysis makes enough', 'It rises', 'It falls slowly, over hours', 'It falls fast, because the mitochondria stop'],
      answer: 3,
      explain: 'Without oxygen the mitochondria stop, and glycolysis alone makes only 2 ATP per glucose instead of about 30. The pump slows, sodium and water leak in, and the cell swells.',
    },
    goal: 'Watch ATP fall below 40%, then turn the oxygen back up before the cell dies, and bring ATP back above 80%.',
    clean: 'without ATP ever falling below 15%',
    uses: ['oxygen'],
    setup: () => ({ env: { ...NORMAL_ENV, oxygen: 0 }, cell: settled() }),
    check: (c) => {
      if (c.s.atp < 0.4) c.flags.low = true;
      return c.flags.low && c.s.atp > 0.8 ? 'won' : null;
    },
    isClean: (c) => c.lowest.atp >= 0.15,
    progress: (c) => (c.flags.low ? 0.5 + 0.5 * Math.max(0, Math.min(1, (c.s.atp - 0.4) / 0.4)) : 0.5 * Math.max(0, Math.min(1, (0.91 - c.s.atp) / 0.51))),
    won: 'Saved. In the body, clearing a blocked vessel fast is what saves heart muscle and brain: time is tissue.',
  },
  {
    id: 'osmosis',
    title: 'Too much water',
    brief: 'The cell is dropped into very dilute water, with far less salt outside than in.',
    predict: {
      q: 'What will the cell do?',
      choices: ['Shrink', 'Swell as water rushes in, and maybe burst', 'Nothing: the membrane keeps water out', 'Divide'],
      answer: 1,
      explain: 'Water crosses the membrane toward the saltier side (osmosis), so it pours in. Human cells have no stiff wall to stop them swelling, as plant cells and bacteria do.',
    },
    goal: 'Save it: bring the salt back to normal (about 290) before it bursts, and let it settle.',
    clean: 'without it swelling past half again its size',
    uses: ['osmolarity'],
    setup: () => ({ env: { ...NORMAL_ENV, osmolarity: 100 }, cell: settled() }),
    check: (c) => (c.env.osmolarity >= 240 && c.env.osmolarity <= 340 && c.s.water < 1.15 && c.elapsed > 3 ? 'won' : null),
    isClean: (c) => c.highest.water < 1.5,
    progress: (c) => (c.env.osmolarity >= 240 && c.env.osmolarity <= 340 ? 0.5 + 0.5 * Math.max(0, Math.min(1, (1.5 - c.s.water) / 0.35)) : 0.2 * Math.max(0, Math.min(1, (c.env.osmolarity - 100) / 140))),
    won: 'This is why a drip in hospital is saline at the body’s own saltiness, not plain water.',
  },
  {
    id: 'divide',
    title: 'Make two cells',
    brief: 'Your body makes millions of new cells every second. Give this one the signal to grow and divide.',
    predict: {
      q: 'Before a cell divides in two, what must it do?',
      choices: ['Copy all of its DNA', 'Throw away its nucleus', 'Stop making ATP', 'Swell until it bursts'],
      answer: 0,
      explain: 'Each daughter needs a full copy of the genome, so the cell copies all 6 billion letters of its DNA in S phase, then packs each copy into chromosomes and pulls them apart in mitosis.',
    },
    goal: 'Switch on the growth signal and keep the cell fed through G1, S, G2 and mitosis until it divides.',
    clean: 'with ATP above 60% all the way',
    uses: ['growth', 'glucose'],
    setup: () => ({ env: { ...NORMAL_ENV }, cell: settled() }),
    check: (c) => (c.s.divisions >= 1 ? 'won' : null),
    isClean: (c) => c.lowest.atp >= 0.6,
    progress: (c) => Math.min(1, (c.s.divisions >= 1 ? 4 : c.s.phase) / 4),
    won: 'Two cells. Each will grow and could divide again: a fertilized egg does this about 40 times to make you.',
  },
  {
    id: 'uv',
    title: 'Sunburn',
    brief: 'A burst of ultraviolet light from the sun hits the cell and breaks its DNA. The cell was about to divide.',
    predict: {
      q: 'A guard protein, p53, senses the damage. What does it do?',
      choices: ['Speeds up division', 'Pauses the cycle while the DNA is repaired', 'Nothing: DNA cannot be repaired', 'Makes more ATP'],
      answer: 1,
      explain: 'p53 holds the cell at a checkpoint while repair enzymes fix the DNA. If the damage is too great, it orders apoptosis instead, so a broken genome is not passed on. Most skin cancers carry broken p53.',
    },
    goal: 'Keep the cell fed (repair runs on ATP) until its DNA damage is under 10%. Too many flashes and it will take itself apart.',
    clean: 'within 40 seconds',
    uses: ['glucose', 'oxygen'],
    setup: () => ({ env: { ...NORMAL_ENV, growth: true }, cell: uvFlash({ ...settled(), phase: 0.85 }, 0.55) }),
    check: (c) => (c.s.damage < 0.1 ? 'won' : null),
    isClean: (c) => c.elapsed < 40,
    progress: (c) => Math.max(0, Math.min(1, (0.55 - c.s.damage) / 0.45)),
    won: 'Repaired: the checkpoint lets the cycle carry on. Sunscreen means fewer breaks to fix.',
  },
];

/** Points for each part of a mission. */
export const POINTS = { predict: 100, goal: 200, clean: 100 };

/** A new game, at the first mission's brief. */
export function newGame(best = {}) {
  return { index: 0, stage: 'brief', score: 0, stars: { ...best }, run: null, answer: null };
}

/** Open mission `i` (its brief); returns the game. */
export function openMission(game, i) {
  return { ...game, index: Math.max(0, Math.min(MISSIONS.length - 1, i)), stage: 'brief', run: null, answer: null };
}

/** Move to the prediction. */
export function toPredict(game) {
  return { ...game, stage: 'predict', answer: null };
}

/** Answer the prediction (index of a choice): records it and scores it. */
export function answer(game, choice) {
  const m = MISSIONS[game.index];
  const right = choice === m.predict.answer;
  return { ...game, answer: { choice, right }, score: game.score + (right ? POINTS.predict : 0) };
}

/** Start the experiment: returns the game in its run stage, plus the bath and cell to start from. */
export function startRun(game) {
  const m = MISSIONS[game.index];
  const { env, cell } = m.setup();
  const run = { elapsed: 0, pokes: 0, flags: {}, holds: {}, lowest: { atp: cell.atp, water: cell.water }, highest: { atp: cell.atp, water: cell.water } };
  return { game: { ...game, stage: 'run', run }, env, cell };
}

/**
 * One frame of a running experiment: the cell `s` in bath `env` after `dt`
 * seconds. Returns the game, moved on to 'won' or 'lost' when the experiment ends.
 */
export function tickRun(game, s, env, dt, { pokes = 0 } = {}) {
  if (game.stage !== 'run') return game;
  const m = MISSIONS[game.index];
  const run = { ...game.run, elapsed: game.run.elapsed + dt, pokes: game.run.pokes + pokes, flags: { ...game.run.flags }, holds: { ...game.run.holds } };
  run.lowest = { atp: Math.min(run.lowest.atp, s.atp), water: Math.min(run.lowest.water, s.water) };
  run.highest = { atp: Math.max(run.highest.atp, s.atp), water: Math.max(run.highest.water, s.water) };
  const ctx = {
    s, env, elapsed: run.elapsed, pokes: run.pokes, flags: run.flags, lowest: run.lowest, highest: run.highest,
    // Whether `when` has been true for `seconds` in a row (timed by name).
    held: (name, when, seconds) => {
      run.holds[name] = when ? (run.holds[name] ?? 0) + dt : 0;
      return run.holds[name] >= seconds;
    },
  };
  if (s.fate !== 'alive') return { ...game, stage: 'lost', run: { ...run, fate: s.fate } };
  if (m.check(ctx) !== 'won') return { ...game, run };
  const clean = m.isClean(ctx);
  const stars = 1 + (game.answer?.right ? 1 : 0) + (clean ? 1 : 0);
  return {
    ...game,
    stage: 'won',
    run: { ...run, clean },
    score: game.score + POINTS.goal + (clean ? POINTS.clean : 0),
    stars: { ...game.stars, [m.id]: Math.max(game.stars[m.id] ?? 0, stars) },
  };
}

/**
 * How far a running mission has got toward its goal (0 to 1), for the lab's
 * progress bar. Reads the run without changing it.
 */
export function missionProgress(game, s, env) {
  if (game.stage === 'won') return 1;
  if (game.stage !== 'run' || !game.run) return 0;
  const m = MISSIONS[game.index];
  const r = game.run;
  const ctx = { s, env, elapsed: r.elapsed, pokes: r.pokes, flags: r.flags, holds: r.holds, lowest: r.lowest, highest: r.highest };
  return Math.max(0, Math.min(1, m.progress?.(ctx) ?? 0));
}

/** Whether a running mission is still on course for its clean star. */
export function stillClean(game, s, env) {
  if (game.stage !== 'run' || !game.run) return false;
  const r = game.run;
  return MISSIONS[game.index].isClean({ s, env, elapsed: r.elapsed, pokes: r.pokes, flags: r.flags, holds: r.holds, lowest: r.lowest, highest: r.highest });
}

/** Total stars won, and how many there are to win. */
export function starCount(game) {
  return { won: MISSIONS.reduce((n, m) => n + (game.stars[m.id] ?? 0), 0), of: MISSIONS.length * 3 };
}

/** What a lost experiment says, by how the cell died. */
export const LOST = {
  burst: 'It burst: water swelled it past what the membrane can stretch to, and it tore open. Try again, faster.',
  necrosis: 'It died of energy failure (necrosis): with no ATP its pumps stopped, it swelled and broke open, spilling its insides, which in the body sets off inflammation.',
  apoptosis: 'It took itself apart (apoptosis): the damage was beyond repair, so it shrank, packed itself into neat pieces and left them for immune cells to clear. Tidy, but the cell is gone.',
};
