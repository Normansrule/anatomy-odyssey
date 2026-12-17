// Chemical formulas and equations as plain strings, the way a chemist writes
// them on one line: "C6H12O6", "HPO4^2-", "H+", "Hb(O2)4", "6 O2", "e-".
// parseFormula counts atoms and charge, pretty() sets subscripts and
// superscripts, and balance() checks an equation's atoms and charges.
// Tested in tests/formula.test.js.

const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', n: 'ₙ' };
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻' };

/**
 * Names a reaction may use in place of a formula, for carriers too big to
 * spell out on one line. Each stands for its real formula when balancing.
 */
export const ALIASES = {
  NADPH: 'C21H26N7O17P3^4-',
  'NADP+': 'C21H25N7O17P3^3-',
  NADH: 'C21H27N7O14P2^2-',
  'NAD+': 'C21H26N7O14P2^1-',
};

/** Split a trailing charge off a formula: "HPO4^2-" → ["HPO4", -2]; "H+" → ["H", 1]. */
function splitCharge(text) {
  const m = /^(.*?)(?:\^(\d*)([+-])|([+-]))$/.exec(text);
  if (!m) return [text, 0];
  if (m[4]) return [m[1], m[4] === '+' ? 1 : -1];
  const n = m[2] === '' ? 1 : Number(m[2]);
  return [m[1], m[3] === '+' ? n : -n];
}

/** Count the atoms in a formula body with nested parentheses: "Hb(O2)4" → { Hb: 1, O: 8 }. */
function countAtoms(body) {
  const stack = [{}];
  const re = /([A-Z][a-z]?)(\d*)|(\()|\)(\d*)/g;
  let i = 0;
  let m;
  const add = (into, el, n) => { into[el] = (into[el] ?? 0) + n; };
  while ((m = re.exec(body))) {
    if (m.index !== i) throw new SyntaxError(`can't read "${body}" at ${i}`);
    i = re.lastIndex;
    if (m[1]) add(stack.at(-1), m[1], m[2] === '' ? 1 : Number(m[2]));
    else if (m[0] === '(') stack.push({});
    else {
      const inner = stack.pop();
      if (!stack.length) throw new SyntaxError(`unbalanced ")" in "${body}"`);
      const k = m[4] === '' ? 1 : Number(m[4]);
      for (const [el, n] of Object.entries(inner)) add(stack.at(-1), el, n * k);
    }
  }
  if (i !== body.length || stack.length !== 1) throw new SyntaxError(`can't read "${body}"`);
  return stack[0];
}

/** Atoms and net charge of one formula. "e-" is an electron: no atoms, charge −1. */
export function parseFormula(text) {
  const real = ALIASES[text] ?? text;
  if (real === 'e-') return { atoms: {}, charge: -1 };
  const [body, charge] = splitCharge(real);
  return { atoms: countAtoms(body), charge };
}

/** "6 O2" → { coef: 6, formula: "O2" }. */
export function parseSpecies(text) {
  const m = /^(\d+)\s+(.+)$/.exec(text.trim());
  return m ? { coef: Number(m[1]), formula: m[2] } : { coef: 1, formula: text.trim() };
}

/** Set a formula in type: digits after atoms go down, the charge goes up. "HPO4^2-" → "HPO₄²⁻". */
export function pretty(text) {
  const { coef, formula } = parseSpecies(text);
  if (formula === 'e-') return `${coef > 1 ? `${coef} ` : ''}e⁻`;
  if (ALIASES[formula]) return `${coef > 1 ? `${coef} ` : ''}${formula.replace(/\+$/, '⁺')}`;
  const [body, charge] = splitCharge(formula);
  const set = body.replace(/([A-Za-z)])(\d+)/g, (_, a, d) => a + [...d].map((c) => SUB[c]).join(''));
  const q = charge === 0 ? '' : `${Math.abs(charge) > 1 ? Math.abs(charge) : ''}${charge > 0 ? '+' : '-'}`;
  return `${coef > 1 ? `${coef} ` : ''}${set}${[...q].map((c) => SUP[c]).join('')}`;
}

/** Hill order (carbon, hydrogen, then the rest A to Z) from a count of atoms, with a charge. */
export function hill(atoms, charge = 0) {
  const keys = Object.keys(atoms).filter((e) => atoms[e]);
  const order = keys.includes('C') ? ['C', 'H', ...keys.filter((e) => e !== 'C' && e !== 'H').sort()] : keys.sort();
  const body = order.filter((e) => atoms[e]).map((e) => `${e}${atoms[e] > 1 ? atoms[e] : ''}`).join('');
  if (!charge) return body;
  return `${body}^${Math.abs(charge) > 1 ? Math.abs(charge) : ''}${charge > 0 ? '+' : '-'}`;
}

/** Atoms and charge of one side of an equation: ["C6H12O6", "6 O2"]. */
export function sideTotal(side) {
  const atoms = {};
  let charge = 0;
  for (const text of side) {
    const { coef, formula } = parseSpecies(text);
    const p = parseFormula(formula);
    for (const [el, n] of Object.entries(p.atoms)) atoms[el] = (atoms[el] ?? 0) + coef * n;
    charge += coef * p.charge;
  }
  return { atoms, charge };
}

/**
 * Check a reaction written as stages (two or more sides, each a list of
 * species). Every stage must hold the same atoms and the same charge.
 * Returns { balanced, stages: [{ atoms, charge }] }.
 */
export function balance(stages) {
  const totals = stages.map(sideTotal);
  const key = (t) => `${hill(t.atoms)}|${t.charge}`;
  return { balanced: totals.every((t) => key(t) === key(totals[0])), stages: totals };
}

/** A reaction set in type: species joined by " + ", stages by their arrows. */
export function prettyReaction({ stages, arrows }) {
  return stages.map((side, i) => (i ? ` ${arrows[i - 1]} ` : '') + side.map(pretty).join(' + ')).join('');
}
