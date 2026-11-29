// The living-cell scene and the lab's pure parts: the scene builds in Node with
// its lab handle, a mission can be played through that handle, and the vital
// signs and forecast wording read right.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { buildLivingCell, mitosisStages } from '../src/scenes/livingCell.js';
import { MISSIONS, missionProgress, stillClean, newGame, toPredict, answer, startRun, tickRun } from '../src/science/cellGame.js';
import { NORMAL_ENV, step, vitals } from '../src/science/cellModel.js';
import { vitalSigns, describePart, SLIDERS, SWITCHES, TOOLS } from '../src/ui/cellLab.js';

describe('the living-cell scene', () => {
  const built = buildLivingCell({ reducedMotion: true });

  it('shows the cell on a dark field with a glow, and names a dozen parts on its chart', () => {
    expect(built.darkField).toBe(true);
    expect(built.glow.threshold).toBeGreaterThan(0.5);
    const ids = new Set();
    built.root.traverse((o) => o.userData.cardId && ids.add(o.userData.cardId));
    for (const id of built.chartParts) expect([...ids]).toContain(id);
    // Everything a human cell has, and no wall.
    for (const id of ['cell-membrane', 'cytosol', 'nucleus', 'nucleolus', 'chromatin', 'mitochondrion', 'rough-er', 'smooth-er', 'golgi', 'lysosome', 'peroxisome', 'centrosome', 'cytoskeleton', 'ribosome', 'transport-vesicle']) expect([...ids]).toContain(id);
  });

  it('draws each mitochondrion with its folded inner membrane, and sparks of ATP leaving only while it works', () => {
    const lively = buildLivingCell({ reducedMotion: false });
    const meshes = [];
    lively.root.traverse((o) => o.isInstancedMesh && meshes.push(o));
    const outer = meshes.find((m) => m.userData.cardId === 'mitochondrion');
    const inner = meshes.find((m) => m !== outer && m.count === outer.count && m.material.side === THREE.DoubleSide);
    expect(inner).toBeTruthy();
    const sparks = meshes.find((m) => m.count === 140);
    expect(sparks).toBeTruthy();
    const size = () => {
      const m = new THREE.Matrix4();
      let total = 0;
      for (let i = 0; i < sparks.count; i++) total += (sparks.getMatrixAt(i, m), m.getMaxScaleOnAxis());
      return total;
    };
    lively.lab.setEnv({ ...NORMAL_ENV });
    for (let i = 0; i < 20; i++) lively.update(0.1, {});
    expect(size()).toBeGreaterThan(10);
    // Without oxygen the mitochondria stop, and so do the sparks.
    lively.lab.setEnv({ ...NORMAL_ENV, oxygen: 0 });
    for (let i = 0; i < 100; i++) lively.update(0.1, {});
    expect(size()).toBeLessThan(0.01);
    lively.dispose();
  });

  it('plays a mission through its lab handle, and tells its listeners', () => {
    const events = [];
    const off = built.lab.on((type) => events.push(type));
    built.lab.openMission(0);
    built.lab.toPredict();
    built.lab.answer(MISSIONS[0].predict.answer);
    built.lab.startRun();
    expect(built.lab.game.stage).toBe('run');
    built.lab.setEnv({ ...NORMAL_ENV });
    for (let i = 0; i < 400 && built.lab.game.stage === 'run'; i++) built.update(0.1, {});
    expect(built.lab.game.stage).toBe('won');
    expect(built.lab.celebrating).toBeGreaterThan(0.9);
    expect(events).toContain('game');
    expect(built.lab.history.length).toBeGreaterThan(5);
    off();
  });

  it('pokes the membrane with the poke tool: a ray through the cell lands on it', () => {
    built.lab.freePlay();
    built.lab.newCell();
    built.interact.setTool('poke');
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 0, 60), new THREE.Vector3(0, 0, -1));
    const before = built.lab.cell.calcium;
    expect(built.interact.down(ray)).toBe(true);
    built.interact.up();
    expect(built.lab.cell.calcium).toBeGreaterThan(before + 0.2);
    // A ray that misses the cell is left to the camera.
    const miss = new THREE.Raycaster(new THREE.Vector3(40, 40, 60), new THREE.Vector3(0, 0, -1));
    expect(built.interact.down(miss)).toBe(false);
    built.interact.setTool('look');
    expect(built.interact.down(ray)).toBe(false);
  });

  it('draws mitosis in order: condense, line up, pull apart, pinch', () => {
    const at = (m) => mitosisStages(m);
    expect(at(0.1).condense).toBeGreaterThan(at(0.1).align);
    expect(at(0.4).align).toBeGreaterThan(at(0.4).separate);
    expect(at(0.7).separate).toBeGreaterThan(at(0.7).furrow);
    expect(at(1).furrow).toBeCloseTo(1, 1);
    expect(at(0.5).name).toBe('Anaphase');
  });
});

describe('the lab panel’s readings', () => {
  it('flags low ATP and a swollen cell, but not a cell grown to divide', () => {
    const base = { atp: 0.9, volume: 1, water: 1, voltage: -70, calcium: 0.1, ph: 7.2, damage: 0, phase: 'G1', phaseProgress: 0.5, hold: null };
    const tone = (v, id) => vitalSigns({ ...base, ...v }).find((s) => s.id === id).tone;
    expect(tone({}, 'atp')).toBe('ok');
    expect(tone({ atp: 0.2 }, 'atp')).toBe('bad');
    expect(tone({ water: 1.5, volume: 1.5 }, 'volume')).toBe('bad');
    expect(tone({ water: 1, volume: 1.45 }, 'volume')).toBe('ok');
    expect(tone({ calcium: 0.7 }, 'calcium')).toBe('bad');
    expect(vitalSigns(base).find((s) => s.id === 'calcium').value).toBe('100 nM');
    expect(vitalSigns({ ...base, hold: 'G2/M' }).find((s) => s.id === 'cycle').value).toBe('Held at G2/M');
  });

  it('says a setting about to be chosen in words', () => {
    expect(describePart({ glucose: 12 }, NORMAL_ENV)).toBe('raise glucose to 12.0 mM');
    expect(describePart({ oxygen: 0 }, NORMAL_ENV)).toBe('lower oxygen to 0%');
    expect(describePart({ insulin: true }, NORMAL_ENV)).toBe('add insulin');
    expect(describePart({ poison: false }, { ...NORMAL_ENV, poison: true })).toBe('take away cyanide');
  });

  it('offers every control a mission needs', () => {
    const controls = new Set([...SLIDERS.map((s) => s.key), ...SWITCHES.map((s) => s.key), ...TOOLS.map((t) => t.id)]);
    for (const m of MISSIONS) for (const u of m.uses) expect(controls.has(u), `${m.id}: ${u}`).toBe(true);
  });
});

describe('mission progress', () => {
  it('climbs from 0 to 1 as a mission is won', () => {
    let g = answer(toPredict({ ...newGame(), index: 3 }), MISSIONS[3].predict.answer);
    const s0 = startRun(g);
    g = s0.game;
    let { env, cell } = s0;
    expect(missionProgress(g, cell, env)).toBe(0);
    env = { ...env, osmolarity: 290 };
    let last = 0;
    for (let t = 0; t < 60 && g.stage === 'run'; t++) {
      cell = step(cell, env, 1);
      g = tickRun(g, cell, env, 1);
      if (g.stage === 'run') {
        expect(stillClean(g, cell, env)).toBe(true);
        last = missionProgress(g, cell, env);
      }
    }
    expect(last).toBeGreaterThan(0.5);
    expect(g.stage).toBe('won');
    expect(missionProgress(g, cell, env)).toBe(1);
  });
});
