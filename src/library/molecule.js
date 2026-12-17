// Small-molecule helpers shared by the glutamate and gas scenes.
// Geometry is built from idealized bond lengths and angles, in ångströms.
import * as THREE from 'three/webgpu';
import { pick, cylinderBetween } from '../scenes/kit.js';
import { functionalGroups, atomName, ELEMENT_NAME } from '../science/functionalGroups.js';

/** CPK-style colors; ball radii for ball-and-stick; van der Waals radii for space-filling (Bondi, 1964). */
export const ELEMENTS = {
  H: { color: 0xf2f0fa, ball: 0.22, vdw: 1.2 },
  C: { color: 0x8f86b8, ball: 0.36, vdw: 1.7 },
  N: { color: 0x5a8deb, ball: 0.36, vdw: 1.55 },
  O: { color: 0xff5a5a, ball: 0.38, vdw: 1.52 },
  P: { color: 0xf2a65a, ball: 0.44, vdw: 1.8 },
  S: { color: 0xe8c45a, ball: 0.44, vdw: 1.8 },
  I: { color: 0x9a5ac8, ball: 0.52, vdw: 1.98 },
};

// ── Labels on the model ─────────────────────────────────────────────
// Every molecule can print each atom's element on the atom itself and tag
// its functional groups (–OH, –PO₄, –COO⁻ …). One switch, shared by every
// molecule scene, picks what shows: both, atoms, groups or nothing.
export const chemLabels = { mode: 'both' };
export const LABEL_MODES = [
  { label: 'Atoms + groups', value: 'both' },
  { label: 'Atoms', value: 'atoms' },
  { label: 'Groups', value: 'groups' },
  { label: 'Off', value: 'off' },
];
const LABEL_TEXT = {
  both: 'Letters name each atom (C carbon, H hydrogen, O oxygen, N nitrogen, P phosphorus, S sulfur, I iodine); tags name its functional groups. Point at any atom for its full name.',
  atoms: 'Letters name each atom: C carbon, H hydrogen, O oxygen, N nitrogen, P phosphorus, S sulfur, I iodine. Point at any atom for its full name.',
  groups: 'Tags name the functional groups: the small clusters of atoms that give a molecule its chemistry.',
  off: 'Labels off: just the atoms, colored by element.',
};

/** A row of buttons for the scene controls that switches the labels. */
export function labelRow() {
  return {
    label: 'Labels',
    options: LABEL_MODES,
    get value() {
      return chemLabels.mode;
    },
    set(v) {
      chemLabels.mode = v;
      return LABEL_TEXT[v];
    },
  };
}

/** The short tag a group prints: "Hydroxyl –OH", "Benzene ring". */
export function groupTag(g) {
  if (g.kind === 'iodo') return 'Iodo –I';
  const name = g.name.replace(/ group$/, '').replace(/ \(.*\)$/, '');
  return /ring|oxygen|ammonium|Thioether/.test(g.name) ? name : `${name} ${g.short}`;
}

const textures = new Map();
const plane = new THREE.PlaneGeometry(1, 1);
plane.userData.shared = true;

/** A text texture, made once per text and kept: [texture, width ÷ height]. */
function textTexture(text, { pill = false, accent = '#8f7ff0' } = {}) {
  const key = `${pill ? 'pill' : 'atom'}|${text}|${accent}`;
  if (textures.has(key)) return textures.get(key);
  if (typeof document === 'undefined') return [null, 1];
  const H = 96;
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const font = `700 ${pill ? 50 : 70}px Inter, "Segoe UI", system-ui, sans-serif`;
  g.font = font;
  const w = Math.ceil(pill ? g.measureText(text).width + 52 : Math.max(H, g.measureText(text).width + 24));
  canvas.width = w;
  canvas.height = H;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (pill) {
    const r = H / 2 - 6;
    g.beginPath();
    g.roundRect(4, 6, w - 8, H - 12, r);
    g.fillStyle = 'rgba(14, 12, 28, 0.82)';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = accent;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.fillText(text, w / 2, H / 2 + 2);
  } else {
    g.lineJoin = 'round';
    g.lineWidth = 14;
    g.strokeStyle = 'rgba(12, 10, 24, 0.9)';
    g.strokeText(text, w / 2, H / 2 + 3);
    g.fillStyle = '#ffffff';
    g.fillText(text, w / 2, H / 2 + 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const out = [tex, w / H];
  textures.set(key, out);
  return out;
}

const GROUP_ACCENT = {
  phosphate: '#f2a65a', hydroxyl: '#ff6b6b', carboxylate: '#ff8a5c', carboxyl: '#ff8a5c', ester: '#e8c45a', amide: '#5a8deb',
  lactam: '#5a8deb', aldehyde: '#ff6b6b', ketone: '#ff6b6b', quaternary: '#7aa8ff', ammonium: '#7aa8ff', amine: '#7aa8ff',
  guanidinium: '#7aa8ff', ether: '#ff9a9a', thiol: '#e8c45a', thioether: '#e8c45a', iodo: '#b57ae0', benzene: '#b3a8e8', imidazole: '#8fb4ff',
};

/** A camera-facing label quad that the pointer passes through. */
function labelQuad(M, text, height, opts) {
  const [map, aspect] = textTexture(text, opts);
  const mat = M.basic(0xffffff, { map, transparent: true, depthWrite: false, depthTest: !opts.pill, toneMapped: false });
  const q = new THREE.Mesh(plane, mat);
  q.scale.set(height * aspect, height, 1);
  q.raycast = () => {};
  q.renderOrder = opts.pill ? 12 : 11;
  return q;
}

const TETRA = Math.acos(-1 / 3); // 109.47°

function anyPerpendicular(v) {
  const a = Math.abs(v.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  return new THREE.Vector3().crossVectors(v, a).normalize();
}

/**
 * Unit directions for the bonds an sp3 atom still needs, given the unit
 * directions of the bonds it already has (1 to 3 of them).
 * `twist` rotates the free bonds around the existing one (1-bond case).
 */
export function tetrahedralRest(existing, twist = 0) {
  if (existing.length === 1) {
    const b = existing[0];
    const u = anyPerpendicular(b);
    const w = new THREE.Vector3().crossVectors(b, u);
    return [0, 1, 2].map((k) => {
      const t = twist + (k * 2 * Math.PI) / 3;
      return b.clone().multiplyScalar(Math.cos(TETRA)).add(u.clone().multiplyScalar(Math.sin(TETRA) * Math.cos(t))).add(w.clone().multiplyScalar(Math.sin(TETRA) * Math.sin(t))).normalize();
    });
  }
  if (existing.length === 2) {
    const [b1, b2] = existing;
    const m = b1.clone().add(b2).multiplyScalar(-1).normalize();
    const n = new THREE.Vector3().crossVectors(b1, b2).normalize();
    const half = TETRA / 2;
    return [1, -1].map((s) => m.clone().multiplyScalar(Math.cos(half)).add(n.clone().multiplyScalar(s * Math.sin(half))).normalize());
  }
  if (existing.length === 3) return [existing.reduce((a, b) => a.add(b.clone()), new THREE.Vector3()).multiplyScalar(-1).normalize()];
  return [];
}

/** The two remaining 120° directions of a trigonal (sp2) atom, in the plane with normal `n`. */
export function trigonalRest(b, n) {
  const w = new THREE.Vector3().crossVectors(n, b).normalize();
  return [1, -1].map((s) => b.clone().multiplyScalar(-0.5).add(w.clone().multiplyScalar(s * Math.sqrt(3) / 2)).normalize());
}

/**
 * Build meshes for atoms and bonds.
 * atoms: [{ el, p: Vector3, card, label }]; bonds: [[i, j, order]]
 * Returns { group, setStyle(f) } where f = 0 is ball-and-stick and 1 is space-filling.
 */
export function buildMolecule(atoms, bonds, M, { defaultCard, labels = true }) {
  const group = new THREE.Group();
  const sphere = new THREE.SphereGeometry(1, 24, 18);
  const found = functionalGroups(atoms, bonds);
  // The name the pointer shows: the scene's own label, then the element and its group.
  const nameOf = (a, i) => {
    const full = atomName(atoms, i, found);
    if (!a.label) return full;
    const el = (ELEMENT_NAME[a.el] ?? a.el).toLowerCase();
    return a.label.toLowerCase().includes(el) ? `${a.label} · ${a.el}${found.groupOf[i] === -1 ? '' : `, ${found.groups[found.groupOf[i]].name.toLowerCase()}`}` : `${a.label} · ${full}`;
  };
  const balls = atoms.map((a, i) => {
    const e = ELEMENTS[a.el];
    // An optional tint (a part's color) glows faintly so groups such as a side chain stand out.
    const opts = a.tint === undefined ? { roughness: 0.32 } : { roughness: 0.32, emissive: a.tint, emissiveIntensity: 0.45 };
    const m = new THREE.Mesh(sphere, M(e.color, opts));
    m.position.copy(a.p);
    m.scale.setScalar(e.ball);
    group.add(pick(m, a.card ?? defaultCard, nameOf(a, i)));
    m.userData.atomIndex = i;
    return { mesh: m, e };
  });
  const sticks = new THREE.Group();
  const stickMat = M(0xd6d0ea, { roughness: 0.4 });
  for (const [i, j, order = 1] of bonds) {
    const a = atoms[i].p;
    const b = atoms[j].p;
    const dir = b.clone().sub(a).normalize();
    const side = anyPerpendicular(dir).multiplyScalar(0.11);
    const offsets = order === 1 ? [0] : order === 2 ? [-1, 1] : [-1.4, 0, 1.4];
    for (const k of offsets) {
      const o = side.clone().multiplyScalar(k);
      const r = order === 1 ? 0.1 : 0.065;
      sticks.add(pick(cylinderBetween(a.clone().add(o).toArray(), b.clone().add(o).toArray(), r, r, stickMat, 10), atoms[i].card ?? defaultCard, 'Bond'));
    }
  }
  group.add(sticks);
  let style = 0;
  const layer = labels && atoms.length > 1 && typeof document !== 'undefined' ? labelLayer(atoms, found, balls, M, () => style) : null;
  if (layer) group.add(layer.atomsGroup, layer.tagsGroup);
  return {
    group,
    sphere,
    groups: found.groups,
    setStyle(f) {
      style = f;
      for (const { mesh, e } of balls) mesh.scale.setScalar(THREE.MathUtils.lerp(e.ball, e.vdw * 0.92, f));
      sticks.visible = f < 0.6;
    },
  };
}

/**
 * Letters on the atoms and tags on the groups. Each frame, just before the
 * first atom draws, every label turns to face the camera and sits on the
 * near side of its atom, so it reads whichever way the molecule spins.
 */
function labelLayer(atoms, found, balls, M, styleOf) {
  const atomsGroup = new THREE.Group();
  const tagsGroup = new THREE.Group();
  const showH = atoms.length <= 30; // on a big molecule, hydrogens name themselves on pointing
  const letters = [];
  atoms.forEach((a, i) => {
    if (a.el === 'H' && !showH) return;
    const q = labelQuad(M, a.el, a.el === 'H' ? 0.32 : 0.5, {});
    atomsGroup.add(q);
    letters.push({ q, i, e: ELEMENTS[a.el] });
  });
  const center = atoms.reduce((s, a) => s.add(a.p), new THREE.Vector3()).multiplyScalar(1 / atoms.length);
  // Tags grow with the molecule, since the camera frames a bigger one from farther away.
  const extent = Math.max(...atoms.map((a) => a.p.distanceTo(center)));
  const tagHeight = Math.max(0.46, extent * 0.09);
  const tags = found.groups.map((g) => {
    const heavy = g.atoms.filter((i) => atoms[i].el !== 'H');
    const mid = heavy.reduce((s, i) => s.add(atoms[i].p), new THREE.Vector3()).multiplyScalar(1 / heavy.length);
    const out = mid.clone().sub(center);
    const at = out.lengthSq() < 0.01 ? mid.clone().add(new THREE.Vector3(0, 1.4, 0)) : mid.clone().addScaledVector(out.normalize(), 1.5);
    const q = labelQuad(M, groupTag(g), tagHeight, { pill: true, accent: GROUP_ACCENT[g.kind] });
    tagsGroup.add(q);
    return { q, at };
  });
  const cam = new THREE.Vector3();
  const inv = new THREE.Quaternion();
  const toCam = new THREE.Vector3();
  const host = balls[0].mesh;
  host.onBeforeRender = (renderer, scene, camera) => {
    const mode = chemLabels.mode;
    atomsGroup.visible = mode === 'both' || mode === 'atoms';
    tagsGroup.visible = mode === 'both' || mode === 'groups';
    const parent = atomsGroup.parent;
    if (!parent || mode === 'off') return;
    cam.copy(camera.getWorldPosition(cam));
    parent.worldToLocal(cam);
    parent.getWorldQuaternion(inv).invert();
    const face = inv.multiply(camera.getWorldQuaternion(new THREE.Quaternion()));
    const f = styleOf();
    for (const { q, i, e } of letters) {
      const p = atoms[i].p;
      const r = THREE.MathUtils.lerp(e.ball, e.vdw * 0.92, f) + 0.03;
      q.position.copy(p).addScaledVector(toCam.copy(cam).sub(p).normalize(), r);
      q.quaternion.copy(face);
    }
    for (const { q, at } of tags) {
      q.position.copy(at).addScaledVector(toCam.copy(cam).sub(at).normalize(), 0.8);
      q.quaternion.copy(face);
    }
    atomsGroup.updateMatrixWorld(true);
    tagsGroup.updateMatrixWorld(true);
  };
  return { atomsGroup, tagsGroup };
}

/** Controls for switching a molecule between ball-and-stick and space-filling views. */
export function styleControls(mols, readouts) {
  const controls = {
    label: 'Atom size',
    unit: '',
    min: 0,
    max: 1,
    step: 0.01,
    value: 0,
    format: (v) => (v < 0.5 ? 'Ball and stick' : 'Space filling'),
    presets: [
      { label: 'Ball and stick', value: 0 },
      { label: 'Space filling', value: 1 },
    ],
    set(v) {
      controls.value = v;
      for (const m of mols) m.setStyle(v);
      return v < 0.5 ? readouts[0] : readouts[1];
    },
    groups: [labelRow()],
  };
  return controls;
}
