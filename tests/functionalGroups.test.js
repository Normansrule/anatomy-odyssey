import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { functionalGroups, atomName } from '../src/science/functionalGroups.js';

const MOLS = JSON.parse(readFileSync(new URL('../src/library/data/molecules.json', import.meta.url), 'utf8')).molecules;
const graph = (id) => ({ atoms: MOLS[id].atoms.map(([el, , , , charge]) => ({ el, charge })), bonds: MOLS[id].bonds });
const kinds = (id) => {
  const { atoms, bonds } = graph(id);
  return functionalGroups(atoms, bonds).groups.map((g) => g.kind).sort();
};

describe('functional groups', () => {
  it('finds the groups a chemist would circle', () => {
    expect(kinds('gly')).toEqual(['ammonium', 'carboxylate']);
    expect(kinds('glucose')).toEqual(['ether', 'hydroxyl', 'hydroxyl', 'hydroxyl', 'hydroxyl', 'hydroxyl']);
    expect(kinds('atp')).toEqual(['amine', 'ether', 'hydroxyl', 'hydroxyl', 'imidazole', 'phosphate', 'phosphate', 'phosphate']);
    expect(kinds('acetylcholine')).toEqual(['ester', 'quaternary']);
    expect(kinds('arg')).toEqual(['ammonium', 'carboxylate', 'guanidinium']);
    expect(kinds('gmp')).toContain('amine'); // guanine's –NH₂ sits on a ring carbon: not a guanidinium
    expect(kinds('vanillin')).toEqual(['aldehyde', 'benzene', 'ether', 'hydroxyl']);
    expect(kinds('cys')).toContain('thiol');
    expect(kinds('thyroxine').filter((k) => k === 'iodo')).toHaveLength(4);
    expect(kinds('bilirubin')).toEqual(['carboxyl', 'carboxyl', 'lactam', 'lactam']);
    expect(kinds('water')).toEqual([]);
  });
  it('gives each atom at most one group, and hydrogens follow their atom', () => {
    for (const id of Object.keys(MOLS)) {
      const { atoms, bonds } = graph(id);
      const { groups, groupOf } = functionalGroups(atoms, bonds);
      const seen = groups.flatMap((g) => g.atoms);
      expect(new Set(seen).size, id).toBe(seen.length);
      for (const [i, j] of bonds) {
        const h = atoms[i].el === 'H' ? i : atoms[j].el === 'H' ? j : -1;
        if (h === -1) continue;
        const heavy = h === i ? j : i;
        if (groupOf[h] !== -1) expect(groupOf[h], id).toBe(groupOf[heavy]);
      }
    }
  });
  it('names an atom by element and group', () => {
    const { atoms, bonds } = graph('glucose');
    const found = functionalGroups(atoms, bonds);
    const oh = atoms.findIndex((a, i) => a.el === 'O' && found.groups[found.groupOf[i]]?.kind === 'hydroxyl');
    expect(atomName(atoms, oh, found)).toBe('Oxygen atom (O), hydroxyl group');
    expect(atomName(atoms, atoms.findIndex((a) => a.el === 'C'), found)).toMatch(/^Carbon atom \(C\)/);
  });
});
