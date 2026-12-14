// Findings a radiologist looks for, drawn into the MRI slices: a stroke, a cyst in
// the liver or a kidney, a mass in a lung. Each is a small ball of tissue placed in
// the measured organ; a slice that crosses it shows its cut as a round patch, larger
// where the slice passes through its middle, in the grey that tissue has on each
// weighting. Teaching drawings, not real cases.
import { PLANES, toImageUV } from './mriSlice.js';

/**
 * Each finding: where it sits (the organ's card, a side for a pair, an offset in
 * meters from the organ's middle), its radius, its tissue (a SIGNAL key) and what it
 * looks like on the scan, said as a radiologist would teach it.
 */
export const FINDINGS = [
  { id: 'none', label: 'None', name: 'No finding' },
  {
    id: 'stroke',
    label: 'Stroke',
    name: 'Stroke',
    card: 'brain',
    offset: [0.03, 0.012, -0.012],
    radius: 0.017,
    tissue: 'edema',
    preset: 'Brain',
    look: 'A stroke a day or two old: the brain tissue that lost its blood supply swells with water, so on T2 it is a bright patch in one side of the brain and on T1 a darker one.',
    dye: 'With dye the stroke barely changes: in its first days the dead tissue has lost its blood supply, so little dye reaches it. A tumour in the brain would light up instead.',
    diffusion: 'On diffusion the stroke shines white: its swollen cells hold the water still. It would have shone like this within minutes of starting, hours before T2 shows it.',
  },
  {
    id: 'liver-cyst',
    label: 'Liver cyst',
    name: 'Liver cyst',
    card: 'liver',
    offset: [-0.02, 0, 0.01],
    radius: 0.024,
    tissue: 'cyst',
    preset: 'Liver',
    look: 'A simple liver cyst: a smooth round pocket of clear fluid, black on T1 and as bright as the fluid round the brain on T2. Common and usually harmless.',
    dye: 'With dye the liver brightens round the cyst but the cyst stays black: it is only fluid, with no blood supply. That is how a radiologist knows it is a cyst and not a tumour.',
    diffusion: 'On diffusion the cyst goes dark: its clear fluid lets water wander freely. A solid lump would stay bright.',
  },
  {
    id: 'kidney-cyst',
    label: 'Kidney cyst',
    name: 'Kidney cyst',
    card: 'kidney',
    right: true,
    offset: [-0.012, 0.015, 0],
    radius: 0.02,
    tissue: 'cyst',
    preset: 'Kidneys',
    look: 'A simple kidney cyst: round, clear fluid in the right kidney, dark on T1 and bright on T2. Most people over fifty have one.',
    dye: 'With dye the kidney shines brightest of all the organs, and the cyst stays a black hole in it: fluid takes up no dye. Easier to see than on T1 or T2.',
    diffusion: 'On diffusion the cyst is a dark hole in the kidney: free fluid, nothing holding the water still.',
  },
  {
    id: 'lung-mass',
    label: 'Lung mass',
    name: 'Lung mass',
    card: 'lungs',
    offset: [0.085, 0.05, 0],
    radius: 0.02,
    tissue: 'mass',
    preset: 'Heart',
    look: 'A mass in the left lung: solid tissue where there should be only air, so it stands out grey against the black lung on every weighting, its edge a little rough. It needs a closer look, often a CT and a biopsy.',
    dye: 'With dye the mass lights up: it is living tissue with its own blood supply. A lump that takes up dye needs a closer look; a cyst never does.',
    diffusion: 'On diffusion the mass stays bright against the black lung: tightly packed cells hold the water still, as many tumours do.',
  },
];

export const findingOf = (id) => FINDINGS.find((f) => f.id === id) ?? FINDINGS[0];

/**
 * Where each finding's ball sits in the body (meters), given each organ's middle
 * (`centerOf(card, right)` → [x, y, z] or null). Findings whose organ is missing are left out.
 */
export function placeFindings(centerOf) {
  const out = {};
  for (const f of FINDINGS) {
    if (!f.card) continue;
    const c = centerOf(f.card, f.right);
    if (c) out[f.id] = c.map((x, i) => x + f.offset[i]);
  }
  return out;
}

/**
 * The slice with a finding drawn in, if the slice crosses its ball: a round patch
 * (a little uneven for a mass or a stroke, smooth for a cyst) laid over the organ.
 * `named` adds its name to the slice's names, so it can be pointed at and labelled.
 */
export function withLesion(slice, finding, center, { named = true } = {}) {
  if (!finding?.card || !center) return slice;
  const n = PLANES[slice.plane].normal;
  const along = center[0] * n[0] + center[1] * n[1] + center[2] * n[2] - slice.depth;
  if (Math.abs(along) >= finding.radius) return slice;
  const r = Math.sqrt(finding.radius ** 2 - along ** 2);
  const [cu, cv] = toImageUV(center, slice.plane);
  const rough = finding.tissue === 'cyst' ? 0 : 0.13;
  const loop = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const k = 1 + rough * (0.6 * Math.sin(3 * a + 1.1) + 0.4 * Math.sin(5 * a + 0.3));
    loop.push([cu + Math.cos(a) * r * k, cv + Math.sin(a) * r * k]);
  }
  const step = { tissue: finding.tissue, how: 'solid', card: 'finding', loops: [loop] };
  const names = named ? [{ text: finding.name, at: [cu, cv], area: Math.PI * r * r, loops: [loop], over: true }, ...slice.names] : slice.names;
  return { ...slice, steps: [...slice.steps, step], names };
}
