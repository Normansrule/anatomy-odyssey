import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseFormula, pretty, hill, balance, prettyReaction, parseSpecies } from '../src/science/formula.js';
import { COMPOUNDS, REACTIONS, CARD_CHEM, chemFor, drawnFormula, formulaLine } from '../src/science/compounds.js';
import { getCard } from '../src/data/cards.js';

const MOLS = JSON.parse(readFileSync(new URL('../src/library/data/molecules.json', import.meta.url), 'utf8')).molecules;

describe('formulas', () => {
  it('counts atoms and charge', () => {
    expect(parseFormula('C6H12O6')).toEqual({ atoms: { C: 6, H: 12, O: 6 }, charge: 0 });
    expect(parseFormula('HPO4^2-')).toEqual({ atoms: { H: 1, P: 1, O: 4 }, charge: -2 });
    expect(parseFormula('H+')).toEqual({ atoms: { H: 1 }, charge: 1 });
    expect(parseFormula('Hb(O2)4').atoms).toEqual({ Hb: 1, O: 8 });
    expect(parseFormula('e-')).toEqual({ atoms: {}, charge: -1 });
    expect(() => parseFormula('C6(H')).toThrow();
  });
  it('sets subscripts and superscripts', () => {
    expect(pretty('C6H12O6')).toBe('C₆H₁₂O₆');
    expect(pretty('HPO4^2-')).toBe('HPO₄²⁻');
    expect(pretty('6 O2')).toBe('6 O₂');
    expect(pretty('C10H12N5O13P3^4-')).toBe('C₁₀H₁₂N₅O₁₃P₃⁴⁻');
    expect(pretty('Hb(O2)4')).toBe('Hb(O₂)₄');
    expect(pretty('NADP+')).toBe('NADP⁺');
  });
  it('writes Hill order', () => {
    expect(hill({ O: 4, P: 1, H: 1 }, -2)).toBe('HO4P^2-');
    expect(hill({ O: 6, C: 6, H: 12 })).toBe('C6H12O6');
  });
  it('catches an unbalanced equation', () => {
    expect(balance([['C6H12O6', '6 O2'], ['6 CO2', '6 H2O']]).balanced).toBe(true);
    expect(balance([['C6H12O6', '6 O2'], ['6 CO2', '5 H2O']]).balanced).toBe(false);
    expect(balance([['H2O'], ['OH-', 'H+']]).balanced).toBe(true);
    expect(balance([['H2O'], ['OH-', 'H']]).balanced).toBe(false);
  });
});

describe('compounds', () => {
  it('matches every model to the atoms it draws', () => {
    for (const [id, c] of Object.entries(COMPOUNDS)) {
      if (!c.model) continue;
      const m = MOLS[c.model];
      expect(m, id).toBeTruthy();
      const p = parseFormula(drawnFormula(c));
      expect(hill(p.atoms), id).toBe(m.formula);
      expect(p.charge, id).toBe(m.charge);
    }
  });
  it('differs from the drawn form only by protons', () => {
    for (const [id, c] of Object.entries(COMPOUNDS)) {
      if (!c.modelFormula) continue;
      const a = parseFormula(c.formula);
      const b = parseFormula(c.modelFormula);
      expect(a.atoms.H - b.atoms.H, id).toBe(a.charge - b.charge);
      expect({ ...a.atoms, H: 0 }, id).toEqual({ ...b.atoms, H: 0 });
    }
  });
  it('names every small molecule, and says why a protein has no IUPAC name', () => {
    for (const [id, c] of Object.entries(COMPOUNDS)) {
      expect(c.iupac || c.iupacNote, id).toBeTruthy();
      expect(c.name, id).toBeTruthy();
    }
  });
});

describe('reactions', () => {
  it('balances atoms and charge in every reaction', () => {
    for (const [id, r] of Object.entries(REACTIONS)) {
      expect(r.arrows.length, id).toBe(r.stages.length - 1);
      expect(balance(r.stages).balanced, `${id}: ${prettyReaction(r)}`).toBe(true);
    }
  });
  it('uses each compound’s formula when it appears in its own reactions', () => {
    // The compound a card shows appears, in its drawn form, in each reaction the card lists.
    for (const [card, entry] of Object.entries(CARD_CHEM)) {
      if (!entry.compound || ['hemoglobin', 'pi', 'h2co3', 'water', 'h3o', 'o2', 'co2', 'retinal-11-cis', 'cgmp', 'hco3'].includes(entry.compound)) continue;
      const c = COMPOUNDS[entry.compound];
      for (const r of entry.reactions) {
        const norm = (f) => { const p = parseFormula(f); return hill(p.atoms, p.charge); };
        const species = REACTIONS[r].stages.flat().map((s) => norm(parseSpecies(s).formula));
        expect(species.includes(norm(drawnFormula(c))) || species.includes(norm(c.formula)), `${card} in ${r}`).toBe(true);
      }
    }
  });
  it('points only at cards, compounds and reactions that exist', () => {
    for (const [card, entry] of Object.entries(CARD_CHEM)) {
      expect(getCard(card), card).toBeTruthy();
      if (entry.compound) expect(COMPOUNDS[entry.compound], card).toBeTruthy();
      for (const r of entry.reactions) expect(REACTIONS[r], `${card} → ${r}`).toBeTruthy();
    }
  });
  it('prints a card’s chemistry', () => {
    const g = chemFor('glucose');
    expect(g.compound.iupac).toMatch(/oxane-2,3,4,5-tetrol/);
    expect(g.reactions[0].text).toBe('C₆H₁₂O₆ + 6 O₂ → 6 CO₂ + 6 H₂O');
    expect(chemFor('atp').reactions[0].text).toBe('C₁₀H₁₂N₅O₁₃P₃⁴⁻ + H₂O → C₁₀H₁₂N₅O₁₀P₂³⁻ + HPO₄²⁻ + H⁺');
    expect(chemFor('blood').reactions.map((r) => r.text)).toEqual(['Hb + 4 O₂ ⇌ Hb(O₂)₄', 'CO₂ + H₂O ⇌ H₂CO₃ ⇌ HCO₃⁻ + H⁺']);
    expect(formulaLine(COMPOUNDS.atp)).toBe('C₁₀H₁₆N₅O₁₃P₃ (drawn as C₁₀H₁₂N₅O₁₃P₃⁴⁻ at body pH)');
    expect(chemFor('femur')).toBeNull();
  });
});

describe('isomerizations', () => {
  it('name the shapes when the formula stays the same', () => {
    for (const [id, r] of Object.entries(REACTIONS)) {
      const same = new Set(r.stages.map((s) => s.join('+'))).size === 1;
      if (same) expect(r.display, id).toBeTruthy();
    }
    expect(chemFor('retinal').reactions[0].text).toMatch(/^11-cis \+ hν → all-trans/);
  });
});

describe('search by formula', () => {
  it('finds a molecule by its formula or IUPAC name', async () => {
    const { buildIndex, search } = await import('../src/ui/search.js');
    const index = buildIndex();
    expect(search(index, 'C6H12O6')[0].id).toBe('glucose');
    expect(search(index, 'H2O')[0].id).toBe('water-molecule');
    expect(search(index, 'hco3')[0].id).toBe('bicarbonate');
    expect(search(index, '4-hydroxy-3-methoxybenzaldehyde')[0].id).toBe('vanillin');
    expect(search(index, 'C10H16N5O13P3')[0].id).toBe('atp');
  });
});
