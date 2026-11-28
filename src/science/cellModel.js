// A living human cell, simulated. Pure (no three.js, no DOM), so it is tested
// in Node; src/scenes/livingCell.js draws it and src/ui/cellLab.js plays it.
//
// It is a teaching model, not a fitted one: each number is set so the cell
// behaves the way a real one does in kind (which way things move, what fails
// first, what can be rescued), with time compressed so a minute of play shows
// what takes a cell minutes to a day. What it tracks, and why:
//
//   Fuel.  Glucose comes in through transporters (GLUT), faster with insulin.
//          Glycolysis splits it in the cytoplasm for 2 ATP; with oxygen, the
//          mitochondria burn what is left for about 28 more. Without oxygen
//          the rest becomes lactate, and the cell turns acid. Starved, the cell
//          eats its own stores (glycogen, and its own parts: autophagy).
//   ATP.   The cell's spendable energy, 0 to 1. Making it slows as it fills
//          (the enzymes are held back by ATP itself), so a fed cell sits near
//          90%. Everything below spends it.
//   Pump.  The sodium-potassium pump spends a third of the cell's ATP keeping
//          sodium out and potassium in. That gradient is the membrane's
//          voltage (about −70 mV) and it holds the cell's water in balance.
//   Water. Water follows salt through the membrane (osmosis). In dilute water
//          the cell swells and can burst; in salty water it shrinks. When the
//          pump fails, sodium leaks in, water follows, and the cell swells.
//   Calcium. Kept a ten-thousandth of the level outside. A poke opens
//          stretch-gated channels and lets a flash in; pumps clear it, if there
//          is ATP. Calcium that stays high is lethal.
//   DNA.   Ultraviolet light damages it. A guard protein (p53) pauses the cell
//          cycle while repair enzymes fix it, using ATP; damage beyond repair
//          makes the cell take itself apart cleanly (apoptosis).
//   Cycle. Given a growth signal the cell grows (G1), copies its DNA (S),
//          grows again (G2) and divides (M). Each phase costs ATP, and the
//          checkpoints between them wait while the DNA is damaged.

/** The bath the cell sits in, as it is in the body. */
export const NORMAL_ENV = Object.freeze({ glucose: 5, oxygen: 1, osmolarity: 290, insulin: false, growth: false, poison: false });

/** Settings the lab can change, with their ranges and the body's own value. */
export const ENV_RANGES = {
  glucose: { min: 0, max: 15, normal: 5, unit: 'mM' },
  oxygen: { min: 0, max: 1, normal: 1, unit: '' },
  osmolarity: { min: 100, max: 700, normal: 290, unit: 'mOsm' },
};

export const PARAMS = {
  transport: 1.2, // glucose transport, mM/s at full gradient
  insulinBoost: 2, // insulin brings out this many times more transporters
  glycolysisMax: 0.5, // mM glucose/s at full demand
  atpPerGlucose: { glycolysis: 2, mitochondria: 28 },
  atpScale: 0.0145, // ATP pool fraction per ATP-equivalent made
  basal: 0.02, // ATP/s spent just being alive
  pumpCost: 0.03,
  synthesisCost: 0.015,
  cycleCost: { S: 0.012, M: 0.02 },
  repairCost: 0.012,
  storeBurn: 0.03, // fraction of the stores burned per second when starved
  gradientTau: 4, // s for the sodium gradient to follow the pump
  waterTau: 20, // s for water to follow salt (compressed; real cells take seconds)
  inactive: 0.4, // the share of the cell that is not water free to move (solids)
  burst: 1.65, // swollen past this, the membrane tears
  lactateClear: 0.08,
  calciumClear: 0.7,
  repair: 0.06,
  phaseSeconds: 16, // each of G1, S, G2 and M (the whole cycle, about a day, in about a minute)
};

export const PHASES = ['G1', 'S', 'G2', 'M'];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** A healthy cell, resting in the body's own bath. */
export function initialCell() {
  return {
    t: 0,
    atp: 0.9,
    glucose: 4.2, // mM inside
    stores: 1, // glycogen and spare parts it can eat
    gradient: 0.94,
    water: 1, // relative volume from water alone
    mass: 1, // grows through the cycle, halves at division
    calcium: 0.1,
    lactate: 0,
    damage: 0,
    phase: 0, // 0–4 through G1, S, G2, M
    divisions: 0,
    secreted: 0,
    fate: 'alive', // alive | apoptosis | necrosis | burst
    fateAt: null,
    dying: 0, // 0–1 through its death, once it has begun
    clocks: { noAtp: 0, highCa: 0, damaged: 0 },
  };
}

/** The flows at this moment: what the cell makes and spends, and how its parts are working. */
export function rates(s, env) {
  const p = PARAMS;
  const alive = s.fate === 'alive';
  const demand = clamp((0.98 - s.atp) / 0.2, 0.05, 1);
  const uptake = p.transport * (1 + (env.insulin ? p.insulinBoost : 0)) * (env.glucose - s.glucose) / (2 + env.glucose + s.glucose);
  const glycolysis = alive ? p.glycolysisMax * (s.glucose / (1 + s.glucose)) * demand : 0;
  // Starved of glucose, the cell burns its stores to keep glycolysis fed.
  const starve = clamp((0.6 - s.glucose) / 0.6);
  const storeBurn = alive ? p.storeBurn * s.stores * starve * demand : 0;
  const oxygenUse = clamp(env.oxygen / (0.08 + env.oxygen)) * (env.poison ? 0 : 1);
  const fuel = glycolysis + storeBurn * 6;
  const made = fuel * (p.atpPerGlucose.glycolysis + p.atpPerGlucose.mitochondria * oxygenUse) * p.atpScale;
  const pump = alive ? s.atp / (0.25 + s.atp) : 0;
  const synthesis = alive ? s.atp * s.atp * (s.damage > 0.2 ? 0.4 : 1) : 0;
  const phase = PHASES[Math.min(3, Math.floor(s.phase))];
  const cycling = alive && env.growth && s.phase >= 1 ? (phase === 'S' ? p.cycleCost.S : phase === 'M' ? p.cycleCost.M : 0) : 0;
  const spent = alive ? p.basal + p.pumpCost * pump + p.synthesisCost * synthesis + cycling + p.repairCost * clamp(s.damage * 3) : 0;
  return {
    uptake, glycolysis, storeBurn, oxygenUse, made, spent, pump, synthesis,
    mitochondria: fuel > 0 ? clamp((fuel * oxygenUse) / (p.glycolysisMax * 0.45)) : 0,
    anaerobic: fuel * (1 - oxygenUse),
  };
}

/** What the cell can grow toward at its current phase: the checkpoints hold while DNA is damaged. */
export function checkpointHolds(s) {
  if (s.damage <= 0.2) return null;
  const into = Math.floor(s.phase);
  if (s.phase < 1 && s.phase > 0.9) return 'G1/S';
  if (into === 2 && s.phase > 2.9) return 'G2/M';
  return null;
}

/** Advance the cell by dt seconds in bath `env`. Returns a new state; `s` is left as it was. */
export function step(s0, env, dt) {
  let s = structuredClone(s0);
  const n = Math.max(1, Math.ceil(dt / 0.05));
  for (let i = 0; i < n; i++) s = tick(s, env, dt / n);
  return s;
}

function tick(s, env, dt) {
  const p = PARAMS;
  const r = rates(s, env);
  s.t += dt;
  if (s.fate !== 'alive') {
    // Dying takes a few seconds to show: apoptosis tidily, necrosis by swelling.
    s.dying = clamp(s.dying + dt / (s.fate === 'apoptosis' ? 9 : s.fate === 'necrosis' ? 5 : 1.2));
    s.atp = Math.max(0, s.atp - 0.1 * dt);
    if (s.fate === 'necrosis') s.water = Math.min(p.burst + 0.1, s.water + 0.08 * dt);
    if (s.fate === 'apoptosis') s.water = Math.max(0.55, s.water - 0.05 * dt);
    return s;
  }
  s.glucose = Math.max(0, s.glucose + (r.uptake - r.glycolysis) * dt);
  s.stores = Math.max(0, s.stores - r.storeBurn * dt);
  s.atp = clamp(s.atp + (r.made - r.spent) * dt);
  s.lactate = Math.max(0, s.lactate + (r.anaerobic * 0.4 - p.lactateClear * s.lactate) * dt);
  // The pump holds the sodium gradient; without ATP it runs down.
  const target = clamp(r.pump * 1.2);
  s.gradient += ((target - s.gradient) * dt) / p.gradientTau;
  // Water follows salt: the solids stay, the water moves to balance the salt inside and out.
  const inside = 290 * (1 + 0.45 * Math.max(0, 0.94 - s.gradient) + 0.04 * s.lactate);
  const settle = p.inactive + (1 - p.inactive) * (inside / env.osmolarity);
  s.water += ((settle - s.water) * dt) / p.waterTau;
  // Calcium: pumped out while there is ATP, leaking in as the gradient fails.
  s.calcium = clamp(s.calcium + ((0.1 - s.calcium) * p.calciumClear * r.pump + 0.12 * Math.max(0, 0.6 - s.gradient)) * dt);
  // DNA repair spends ATP and goes slower without it.
  s.damage = Math.max(0, s.damage - p.repair * s.damage * r.pump * dt);
  s.secreted += r.synthesis * 0.6 * dt;
  // The cycle: with a growth signal and enough ATP, unless a checkpoint holds.
  if (env.growth && s.atp > 0.45 && !checkpointHolds(s)) {
    s.phase += dt / p.phaseSeconds;
    if (Math.floor(s.phase) === 0 || Math.floor(s.phase) === 2) s.mass = Math.min(1.45, s.mass + (0.45 / (2 * p.phaseSeconds)) * dt);
    if (s.phase >= 4) {
      s.phase = 0;
      s.mass = Math.max(1, s.mass / 2 + 0.28);
      s.divisions += 1;
    }
  }
  // Fates. A tear is instant; the rest wait to be sure.
  s.clocks.noAtp = s.atp < 0.08 ? s.clocks.noAtp + dt : 0;
  s.clocks.highCa = s.calcium > 0.75 ? s.clocks.highCa + dt : 0;
  s.clocks.damaged = s.damage > 0.65 ? s.clocks.damaged + dt : 0;
  if (s.water >= p.burst) die(s, 'burst');
  else if (s.clocks.noAtp > 6 || s.clocks.highCa > 8) die(s, 'necrosis');
  else if (s.clocks.damaged > 6) die(s, 'apoptosis');
  return s;
}

function die(s, fate) {
  s.fate = fate;
  s.fateAt = s.t;
  s.dying = 0;
}

/** A poke on the membrane: stretch-gated channels open and a flash of calcium comes in. */
export function poke(s, strength = 1) {
  if (s.fate !== 'alive') return s;
  return { ...s, calcium: clamp(s.calcium + 0.35 * strength) };
}

/** A flash of ultraviolet light: it breaks bonds in DNA. */
export function uvFlash(s, dose = 0.5) {
  if (s.fate !== 'alive') return s;
  return { ...s, damage: clamp(s.damage + dose) };
}

/** What a monitor would read. */
export function vitals(s, env) {
  const r = rates(s, env);
  const phase = PHASES[Math.min(3, Math.floor(s.phase))];
  return {
    atp: s.atp,
    oxygen: env.oxygen,
    glucose: s.glucose,
    volume: s.water * s.mass,
    water: s.water,
    voltage: s.fate === 'alive' ? -75 * s.gradient + 30 * Math.max(0, s.calcium - 0.1) : 0, // mV
    calcium: s.calcium,
    ph: 7.2 - Math.min(0.9, 0.35 * s.lactate),
    damage: s.damage,
    phase: env.growth || s.phase > 0 ? phase : 'G0',
    phaseProgress: s.phase % 1,
    mitochondria: r.mitochondria,
    synthesis: r.synthesis,
    fate: s.fate,
    hold: checkpointHolds(s),
  };
}

/**
 * Run the cell forward without touching it: where it is heading if nothing
 * changes. Returns one snapshot every `every` seconds, the first one now.
 */
export function forecast(s, env, seconds = 40, every = 1) {
  const out = [{ t: 0, ...vitals(s, env) }];
  let x = s;
  for (let t = every; t <= seconds + 1e-9; t += every) {
    x = step(x, env, every);
    out.push({ t, ...vitals(x, env) });
  }
  return out;
}

/**
 * Say in words what a forecast shows, as a prediction the lab prints beside
 * the control you are about to touch.
 */
export function describeForecast(series) {
  const now = series[0];
  const end = series[series.length - 1];
  const pct = (x) => `${Math.round(x * 100)}%`;
  const death = series.find((f) => f.fate !== 'alive');
  const parts = [];
  const lowest = series.reduce((m, f) => (f.atp < m.atp ? f : m), now);
  if (end.atp < now.atp - 0.1) parts.push(`ATP falls from ${pct(now.atp)} to ${pct(lowest.atp)}`);
  else if (end.atp > now.atp + 0.1) parts.push(`ATP rises to ${pct(end.atp)}`);
  else parts.push(`ATP holds near ${pct(end.atp)}`);
  const dv = end.water / now.water - 1;
  if (Math.abs(dv) >= 0.06) parts.push(dv > 0 ? `the cell swells by ${Math.round(dv * 100)}%` : `the cell shrinks by ${Math.round(-dv * 100)}%`);
  if (end.ph < 6.95 && end.ph < now.ph - 0.05) parts.push('lactic acid builds up');
  if (end.phase !== now.phase && end.phase !== 'G0') parts.push(`the cycle reaches ${end.phase}`);
  if (death) {
    const how = { burst: 'it bursts', necrosis: 'it dies (necrosis)', apoptosis: 'it takes itself apart (apoptosis)' }[death.fate];
    parts.push(`${how} in about ${Math.max(1, Math.round(death.t))} s`);
  }
  const text = parts.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1) + '.';
}
