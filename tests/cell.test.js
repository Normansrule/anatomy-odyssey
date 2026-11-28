import { describe, expect, it } from 'vitest';
import { NORMAL_ENV, initialCell, step, poke, uvFlash, vitals, forecast, describeForecast, rates } from '../src/science/cellModel.js';
import { MISSIONS, newGame, toPredict, answer, startRun, tickRun, starCount, POINTS, LOST } from '../src/science/cellGame.js';

const rest = () => step(initialCell(), NORMAL_ENV, 30);
const run = (s, env, seconds) => step(s, env, seconds);

describe('the living cell model', () => {
  it('rests in the body’s own bath: ATP near 90%, about −70 mV, its own size', () => {
    const v = vitals(run(rest(), NORMAL_ENV, 60), NORMAL_ENV);
    expect(v.atp).toBeGreaterThan(0.85);
    expect(v.voltage).toBeGreaterThan(-75);
    expect(v.voltage).toBeLessThan(-65);
    expect(v.volume).toBeCloseTo(1, 1);
    expect(v.ph).toBeGreaterThan(7.1);
    expect(v.fate).toBe('alive');
  });

  it('makes most of its ATP in the mitochondria, so without oxygen ATP falls fast and the cell swells', () => {
    const env = { ...NORMAL_ENV, oxygen: 0 };
    const s = run(rest(), env, 20);
    expect(s.atp).toBeLessThan(0.4);
    expect(vitals(s, env).ph).toBeLessThan(7);
    expect(s.water).toBeGreaterThan(1.02);
    const later = run(s, env, 40);
    expect(later.fate).toBe('necrosis');
  });

  it('recovers when the oxygen comes back in time', () => {
    const low = run(rest(), { ...NORMAL_ENV, oxygen: 0 }, 18);
    const back = run(low, NORMAL_ENV, 30);
    expect(back.fate).toBe('alive');
    expect(back.atp).toBeGreaterThan(0.8);
  });

  it('a mitochondrial poison acts like no oxygen at all', () => {
    const s = run(rest(), { ...NORMAL_ENV, poison: true }, 20);
    expect(s.atp).toBeLessThan(0.4);
    expect(rates(s, { ...NORMAL_ENV, poison: true }).mitochondria).toBe(0);
  });

  it('swells and bursts in very dilute water, and shrinks in salty water', () => {
    expect(run(rest(), { ...NORMAL_ENV, osmolarity: 100 }, 30).fate).toBe('burst');
    const salty = run(rest(), { ...NORMAL_ENV, osmolarity: 600 }, 60);
    expect(salty.fate).toBe('alive');
    expect(salty.water).toBeLessThan(0.8);
    expect(salty.water).toBeGreaterThan(0.6);
  });

  it('can be rescued from dilute water by bringing the salt back before it bursts', () => {
    const swollen = run(rest(), { ...NORMAL_ENV, osmolarity: 100 }, 8);
    expect(swollen.water).toBeGreaterThan(1.3);
    const saved = run(swollen, NORMAL_ENV, 60);
    expect(saved.fate).toBe('alive');
    expect(saved.water).toBeLessThan(1.1);
  });

  it('lives on its stores for a while without glucose, then fails', () => {
    const env = { ...NORMAL_ENV, glucose: 0 };
    const s = run(rest(), env, 30);
    expect(s.fate).toBe('alive');
    expect(s.stores).toBeLessThan(0.7);
    expect(run(s, env, 90).fate).toBe('necrosis');
  });

  it('takes up glucose faster with insulin', () => {
    const starved = { ...rest(), glucose: 0.5 };
    const env = { ...NORMAL_ENV, glucose: 3 };
    expect(rates(starved, { ...env, insulin: true }).uptake).toBeGreaterThan(rates(starved, env).uptake * 2);
  });

  it('a poke lets in a flash of calcium that the pumps clear', () => {
    const s = poke(rest());
    expect(s.calcium).toBeGreaterThan(0.4);
    expect(run(s, NORMAL_ENV, 8).calcium).toBeLessThan(0.15);
  });

  it('with a growth signal it runs G1, S, G2 and M and divides; without one it rests', () => {
    expect(vitals(rest(), NORMAL_ENV).phase).toBe('G0');
    const env = { ...NORMAL_ENV, growth: true };
    const phases = new Set();
    let s = rest();
    for (let t = 0; t < 70; t++) {
      s = run(s, env, 1);
      phases.add(vitals(s, env).phase);
    }
    expect([...phases]).toEqual(expect.arrayContaining(['G1', 'S', 'G2', 'M']));
    expect(s.divisions).toBe(1);
  });

  it('holds the cycle while DNA is damaged, repairs it with ATP, and gives up past repair', () => {
    const env = { ...NORMAL_ENV, growth: true };
    const hurt = uvFlash({ ...rest(), phase: 0.95 }, 0.6);
    const s = run(hurt, env, 3);
    expect(s.phase).toBeLessThan(1); // held at G1/S
    expect(run(hurt, env, 40).damage).toBeLessThan(0.1);
    expect(run(uvFlash(uvFlash(rest(), 0.5), 0.5), NORMAL_ENV, 20).fate).toBe('apoptosis');
  });

  it('forecasts without changing the cell, and says what it sees', () => {
    const s = rest();
    const series = forecast(s, { ...NORMAL_ENV, oxygen: 0 }, 40);
    expect(series).toHaveLength(41);
    expect(s.atp).toBeGreaterThan(0.85);
    const text = describeForecast(series);
    expect(text).toMatch(/ATP falls/);
    expect(text).toMatch(/dies|necrosis/);
    expect(describeForecast(forecast(s, NORMAL_ENV, 20))).toMatch(/holds/);
    expect(describeForecast(forecast(s, { ...NORMAL_ENV, osmolarity: 100 }, 30))).toMatch(/bursts/);
  });
});

describe('the cell lab game', () => {
  it('has six experiments, each with a prediction, a goal and a reason it ends', () => {
    expect(MISSIONS).toHaveLength(6);
    for (const m of MISSIONS) {
      expect(m.predict.choices[m.predict.answer]).toBeTruthy();
      expect(m.predict.explain.length).toBeGreaterThan(60);
      expect(m.goal && m.clean && m.won && m.brief).toBeTruthy();
    }
    for (const f of ['burst', 'necrosis', 'apoptosis']) expect(LOST[f]).toBeTruthy();
  });

  it('scores a right prediction', () => {
    let g = toPredict(newGame());
    g = answer(g, MISSIONS[0].predict.answer);
    expect(g.answer.right).toBe(true);
    expect(g.score).toBe(POINTS.predict);
    expect(answer(toPredict(newGame()), 1).score).toBe(0);
  });

  // Play a mission with a strategy: each second, `act` may change the bath.
  const play = (i, act, seconds = 120) => {
    let g = answer(toPredict({ ...newGame(), index: i }), MISSIONS[i].predict.answer);
    const started = startRun(g);
    g = started.game;
    let { env, cell } = started;
    for (let t = 0; t < seconds && g.stage === 'run'; t++) {
      const out = act(t, env, cell) ?? {};
      env = out.env ?? env;
      cell = step(cell, env, 1);
      g = tickRun(g, cell, env, 1, { pokes: out.pokes ?? 0 });
    }
    return g;
  };

  it('each experiment can be won by doing the right thing, for three stars', () => {
    const wins = [
      play(0, () => ({ env: { ...NORMAL_ENV } })),
      play(1, (t) => ({ pokes: t < 3 ? 1 : 0 })),
      play(2, (t, env, cell) => (cell.atp < 0.35 ? { env: { ...env, oxygen: 1 } } : null)),
      play(3, (t, env) => (t === 2 ? { env: { ...env, osmolarity: 290 } } : null)),
      play(4, (t, env) => ({ env: { ...env, growth: true } })),
      play(5, () => null),
    ];
    for (const g of wins) {
      expect(g.stage, MISSIONS[g.index].id).toBe('won');
      expect(g.stars[MISSIONS[g.index].id], MISSIONS[g.index].id).toBe(3);
    }
  });

  it('is lost when the cell dies, and says how', () => {
    const g = play(3, () => null);
    expect(g.stage).toBe('lost');
    expect(g.run.fate).toBe('burst');
    expect(play(2, () => null).run.fate).toBe('necrosis');
  });

  it('counts stars across experiments', () => {
    expect(starCount({ stars: { power: 3, poke: 2 } })).toEqual({ won: 5, of: 18 });
  });
});
