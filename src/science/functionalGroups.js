// Find the functional groups in a molecule from its atoms and bonds alone,
// the way a chemist reads a skeletal formula: a P with its oxygens is a
// phosphate, an O carrying one H on a carbon is a hydroxyl, and so on.
// atoms: [{ el, charge? }], bonds: [[i, j, order]], hydrogens drawn explicitly.
// Returns { groups: [{ kind, name, short, atoms: [i] }], groupOf: [index | -1] }.
// Tested in tests/functionalGroups.test.js.

export const ELEMENT_NAME = {
  H: 'Hydrogen', C: 'Carbon', N: 'Nitrogen', O: 'Oxygen', P: 'Phosphorus', S: 'Sulfur', I: 'Iodine', Fe: 'Iron', Zn: 'Zinc',
};

/** The kinds this finder knows, with the name and short form a label prints. */
export const GROUP_KINDS = {
  phosphate: { name: 'Phosphate group', short: '–PO₄' },
  guanidinium: { name: 'Guanidinium group', short: '–C(NH₂)₂⁺' },
  carboxylate: { name: 'Carboxylate group', short: '–COO⁻' },
  carboxyl: { name: 'Carboxyl group', short: '–COOH' },
  ester: { name: 'Ester group', short: '–COO–' },
  amide: { name: 'Amide group', short: '–CONH–' },
  lactam: { name: 'Ring amide (lactam)', short: 'C=O' },
  aldehyde: { name: 'Aldehyde group', short: '–CHO' },
  ketone: { name: 'Ketone group', short: 'C=O' },
  quaternary: { name: 'Quaternary ammonium', short: '–N(CH₃)₃⁺' },
  ammonium: { name: 'Amino group (charged)', short: '–NH₃⁺' },
  amine: { name: 'Amine group', short: '–NH₂' },
  hydroxyl: { name: 'Hydroxyl group', short: '–OH' },
  ether: { name: 'Ether oxygen', short: '–O–' },
  thiol: { name: 'Thiol group', short: '–SH' },
  thioether: { name: 'Thioether', short: '–S–' },
  iodo: { name: 'Iodine atom (iodo group)', short: '–I' },
  benzene: { name: 'Benzene ring', short: 'C₆ ring' },
  imidazole: { name: 'Imidazole ring', short: 'C₃N₂ ring' },
};

export function functionalGroups(atoms, bonds) {
  const n = atoms.length;
  const adj = atoms.map(() => []);
  const order = new Map();
  const key = (i, j) => (i < j ? `${i},${j}` : `${j},${i}`);
  for (const [i, j, o = 1] of bonds) {
    adj[i].push(j);
    adj[j].push(i);
    order.set(key(i, j), o);
  }
  const el = (i) => atoms[i].el;
  const heavy = (i) => adj[i].filter((k) => el(k) !== 'H');
  const hs = (i) => adj[i].filter((k) => el(k) === 'H');
  const bo = (i, j) => order.get(key(i, j)) ?? 1;
  const groups = [];
  const groupOf = new Array(n).fill(-1);

  // A bond lies in a ring when its ends stay connected without it.
  const inRingBond = (a, b) => {
    const seen = new Set([a]);
    const stack = [a];
    while (stack.length) {
      const i = stack.pop();
      for (const k of adj[i]) {
        if ((i === a && k === b) || seen.has(k)) continue;
        if (k === b) return true;
        seen.add(k);
        stack.push(k);
      }
    }
    return false;
  };
  const ringAtom = atoms.map((_, i) => el(i) !== 'H' && heavy(i).some((k) => inRingBond(i, k)));

  const claim = (kind, list) => {
    const free = list.filter((i) => groupOf[i] === -1);
    if (!free.length) return;
    const g = groups.length;
    groups.push({ kind, ...GROUP_KINDS[kind], atoms: free });
    for (const i of free) groupOf[i] = g;
  };
  const withH = (list) => [...new Set(list.flatMap((i) => [i, ...hs(i)]))];
  // A terminal oxygen: bonded to nothing heavy but this one atom.
  const terminalO = (o) => el(o) === 'O' && heavy(o).length === 1;

  // 1. Phosphates: each phosphorus with its oxygens.
  for (let i = 0; i < n; i++) if (el(i) === 'P') claim('phosphate', withH([i, ...heavy(i).filter((k) => el(k) === 'O')]));

  for (let i = 0; i < n; i++) {
    if (el(i) !== 'C' || groupOf[i] !== -1) continue;
    const nb = heavy(i);
    const ns = nb.filter((k) => el(k) === 'N');
    const os = nb.filter((k) => el(k) === 'O');
    const dblO = os.find((o) => terminalO(o) && bo(i, o) === 2);
    // 2. Guanidinium: one carbon holding three nitrogens (arginine).
    if (ns.length === 3 && !ringAtom[i]) { claim('guanidinium', withH([i, ...ns])); continue; }
    // 3. Carboxyl or carboxylate: a carbon with two end oxygens.
    const endOs = os.filter(terminalO);
    if (endOs.length === 2 && os.length === 2 && nb.length === 3) {
      claim(endOs.some((o) => hs(o).length) ? 'carboxyl' : 'carboxylate', withH([i, ...endOs]));
      continue;
    }
    if (dblO === undefined) continue;
    const singleO = os.find((o) => o !== dblO && heavy(o).length === 2);
    // 4. Ester: C(=O)–O–C.
    if (singleO !== undefined) { claim('ester', [i, dblO, singleO]); continue; }
    // 5. Amide, or a ring amide (lactam) such as the C=O beside an N–H in a base.
    if (ns.length) {
      const ringed = ringAtom[i] && ns.some((k) => ringAtom[k]);
      claim(ringed ? 'lactam' : 'amide', withH(ringed ? [i, dblO] : [i, dblO, ...ns]));
      continue;
    }
    // 6. Aldehyde (C=O with an H) or ketone (C=O between two carbons).
    if (hs(i).length) claim('aldehyde', withH([i, dblO]));
    else if (nb.filter((k) => el(k) === 'C').length === 2) claim('ketone', [i, dblO]);
  }

  for (let i = 0; i < n; i++) {
    if (groupOf[i] !== -1) continue;
    const nb = heavy(i);
    const h = hs(i).length;
    const single = nb.every((k) => bo(i, k) === 1);
    if (el(i) === 'N') {
      // 7–9. Nitrogens: N(CH₃)₃⁺, –NH₃⁺, –NH₂ (ring nitrogens belong to their ring).
      if (nb.length === 4) claim('quaternary', withH([i, ...nb.filter((k) => hs(k).length === 3)]));
      else if (h === 3) claim('ammonium', withH([i]));
      else if (h === 2 && single && !ringAtom[i]) claim('amine', withH([i]));
    } else if (el(i) === 'O') {
      // 10–11. Oxygens: –OH on a carbon, or C–O–C.
      if (h === 1 && nb.length === 1 && el(nb[0]) === 'C') claim('hydroxyl', withH([i]));
      else if (h === 0 && nb.length === 2 && nb.every((k) => el(k) === 'C')) claim('ether', [i]);
    } else if (el(i) === 'S') {
      if (h === 1) claim('thiol', withH([i]));
      else if (nb.length === 2) claim('thioether', [i]);
    } else if (el(i) === 'I') claim('iodo', [i]);
  }

  // 12. Rings worth naming: benzene (six carbons) and imidazole (two N, three C in five).
  for (const ring of smallRings(atoms, adj, ringAtom)) {
    const els = ring.map(el);
    const doubles = ring.filter((a, k) => bo(a, ring[(k + 1) % ring.length]) === 2).length;
    if (ring.length === 6 && els.every((e) => e === 'C') && doubles >= 2) claim('benzene', withH(ring));
    else if (ring.length === 5 && els.filter((e) => e === 'N').length === 2 && els.filter((e) => e === 'C').length === 3 && doubles >= 1) claim('imidazole', withH(ring));
  }
  return { groups, groupOf };
}

/** Rings of five or six heavy atoms, each listed once in walking order. */
function smallRings(atoms, adj, ringAtom) {
  const found = new Map();
  const ok = (i) => ringAtom[i];
  for (let s = 0; s < atoms.length; s++) {
    if (!ok(s)) continue;
    const walk = (path) => {
      const last = path.at(-1);
      for (const k of adj[last]) {
        if (!ok(k)) continue;
        if (k === s && path.length >= 5) {
          const sorted = [...path].sort((a, b) => a - b).join(',');
          if (!found.has(sorted)) found.set(sorted, [...path]);
        } else if (!path.includes(k) && k > s && path.length < 6) walk([...path, k]);
      }
    };
    walk([s]);
  }
  return [...found.values()];
}

/** What to call one atom: its element, and the group it sits in. */
export function atomName(atoms, i, found) {
  const e = atoms[i].el;
  const base = `${ELEMENT_NAME[e] ?? e} atom (${e})`;
  const g = found.groupOf[i];
  return g === -1 ? base : `${base}, ${found.groups[g].name.toLowerCase()}`;
}
