// Tier 5: a living human cell, simulated. 1 scene unit = 1 µm.
//
// A rounded human cell about 20 µm across, seen as through a microscope, with
// everything inside it working: the nucleus with its pores, nucleolus and
// chromatin; mitochondria that glow as they make ATP; the rough ER and its
// ribosomes; the Golgi stack; vesicles carrying proteins out to the surface;
// lysosomes, peroxisomes; microtubules radiating from the centrosome; pumps,
// transporters and channels in the membrane; and, outside, the glucose, oxygen
// and salt of its bath (molecules drawn thousands of times too large).
//
// It is driven by src/science/cellModel.js: the membrane swells and shrinks
// with water, mitochondria brighten and dim with respiration, vesicles flow as
// fast as the cell can afford to make proteins, a poke sends a calcium flash
// across the membrane (green, like the dye biologists use to watch calcium),
// and with a growth signal the cell copies its DNA, condenses chromosomes,
// lines them up, pulls them apart and pinches in two. It can also die, three
// ways. The lab panel (src/ui/cellLab.js) plays it as a game.
//
// A human cell has no cell wall (plants and bacteria do): only its membrane,
// held in shape from inside by its cytoskeleton.
import * as THREE from 'three/webgpu';
import { abs, acos, clamp, dot, exp, float, materialOpacity, normalize, normalView, positionLocal, positionViewDirection, pow, uniform, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { materialBank, pick, seeded, disposeTree, fibonacciSphere, capsuleBetween } from './kit.js';
import { NORMAL_ENV, initialCell, step, poke as pokeCell, uvFlash, vitals, forecast, rates } from '../science/cellModel.js';
import { newGame, openMission, toPredict, answer as answerGame, startRun, tickRun, MISSIONS } from '../science/cellGame.js';

/** The cell's size (µm) and where its parts sit. */
export const CELL = { radius: 10, flatten: 0.86 };
const NUC = new THREE.Vector3(-1.2, 0.3, 0);
const NUC_R = 4.1;
const CENTROSOME = new THREE.Vector3(3.6, 1.0, 0.8);
const GOLGI = new THREE.Vector3(5.2, -0.4, 1.2);
const WAVES = 4; // calcium flashes that can be crossing the membrane at once

const lerp = (a, b, t) => a + (b - a) * t;
const ramp = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A point inside the cell's cytoplasm (not in the nucleus), from a random source. */
function cytoplasmPoint(rand, min = 0.2, max = 0.88) {
  for (;;) {
    const p = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
    const l = p.length();
    if (l > 1 || l < 1e-3) continue;
    p.multiplyScalar(CELL.radius * lerp(min, max, Math.cbrt(rand())) / l);
    p.y *= CELL.flatten;
    if (p.distanceTo(NUC) < NUC_R + 0.7) continue;
    return p;
  }
}

/** Mitosis, by progress through M (0–1): what each stage of the drawing shows. */
export function mitosisStages(m) {
  return {
    envelope: 1 - ramp(m, 0.02, 0.2) + ramp(m, 0.78, 0.95), // breaks down, then re-forms round each set
    condense: ramp(m, 0.0, 0.22), // chromatin to chromosomes
    align: ramp(m, 0.2, 0.42), // to the metaphase plate
    separate: ramp(m, 0.48, 0.72), // anaphase: pulled to the poles
    furrow: ramp(m, 0.7, 0.98), // cytokinesis: the pinch
    name: m < 0.2 ? 'Prophase' : m < 0.45 ? 'Metaphase' : m < 0.72 ? 'Anaphase' : 'Telophase',
  };
}

/**
 * The folded inner membrane of a mitochondrion (cristae): wavy shelves across the
 * long axis, each reaching in from alternate sides, as cutaway drawings show them.
 * Sits inside the outer capsule (radius 0.38, long axis along x).
 */
function cristaeGeometry() {
  const parts = [];
  const N = 9;
  for (let i = 0; i < N; i++) {
    const x = -0.98 + (1.96 * i) / (N - 1);
    const r = 0.31;
    const side = i % 2 ? 1 : -1;
    const shape = new THREE.Shape();
    const a0 = side > 0 ? -0.35 : Math.PI - 0.35;
    const span = Math.PI * 1.55;
    for (let k = 0; k <= 28; k++) {
      const a = a0 + (span * k) / 28;
      const rr = r * (1 + 0.06 * Math.sin(a * 7 + i));
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (k === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    // The free edge curls inward like the lip of a fold.
    shape.quadraticCurveTo(side * 0.02, -side * 0.02, Math.cos(a0) * r, Math.sin(a0) * r);
    const g = new THREE.ShapeGeometry(shape, 2);
    g.rotateY(Math.PI / 2);
    g.rotateZ(side * 0.14);
    g.translate(x, 0, 0);
    parts.push(g);
  }
  // A thin inner tube ties the shelves into one membrane.
  const tube = new THREE.CylinderGeometry(0.3, 0.3, 2.0, 18, 1, true);
  tube.rotateZ(Math.PI / 2);
  parts.push(tube.toNonIndexed());
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of flat) {
    g.deleteAttribute('uv');
  }
  const merged = mergeGeometries(flat, false);
  merged.computeVertexNormals();
  return merged;
}

export function buildLivingCell({ reducedMotion = false } = {}) {
  const M = materialBank();
  const root = new THREE.Group();
  const cellGroup = new THREE.Group(); // the cell itself, which slides when it divides
  root.add(cellGroup);
  const rand = seeded(2026);
  const own = []; // geometries and materials made here, disposed with the scene

  // ── The simulation and the game ─────────────────────────────────────
  let env = { ...NORMAL_ENV };
  let cell = step(initialCell(), env, 30);
  let game = newGame(loadStars());
  let speed = 1;
  let paused = false;
  let pokesThisFrame = 0;
  const history = []; // vitals every half second, for the lab's chart
  let sample = 0;
  const listeners = new Set();
  const emit = (type, detail) => listeners.forEach((f) => f(type, detail));

  // ── The membrane: a soft, deformable skin ──────────────────────────
  const memGeo = new THREE.SphereGeometry(1, 112, 72);
  own.push(memGeo);
  const unit = Float32Array.from(memGeo.attributes.position.array); // each vertex's direction
  const waves = Array.from({ length: WAVES }, () => uniform(new THREE.Vector4(0, 1, 0, 99)));
  const caGlow = uniform(0);
  const memFade = uniform(1); // the torn membrane of a burst cell fades away
  const uvGlow = uniform(0); // the violet of a UV flash
  const cheerGlow = uniform(0); // the gold rim of a mission won
  const memMat = new THREE.MeshStandardNodeMaterial({ color: 0xd9a3e0, roughness: 0.32, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.FrontSide });
  {
    const dir = normalize(positionLocal);
    let flash = float(0);
    for (const w of waves) {
      const angle = acos(clamp(dot(dir, normalize(w.xyz)), -1, 1));
      const front = w.w.mul(1.15);
      const ring = exp(angle.sub(front).pow(2).negate().div(0.035)).mul(exp(w.w.mul(-0.85)));
      const core = exp(angle.pow(2).negate().div(0.04)).mul(exp(w.w.mul(-2.5)));
      flash = flash.add(ring.add(core));
    }
    const facing = abs(dot(normalView, positionViewDirection));
    const edge = pow(float(1).sub(facing), 2.2);
    memMat.opacityNode = clamp(materialOpacity.add(edge.mul(0.7)).add(flash.mul(0.4)).add(uvGlow.mul(0.3)).add(cheerGlow.mul(0.35)), 0, 1).mul(memFade);
    memMat.emissiveNode = vec3(0.05, 1.0, 0.25).mul(flash.mul(1.25).add(caGlow.mul(0.3))).add(vec3(0.55, 0.36, 0.7).mul(edge.mul(0.45))).add(vec3(0.62, 0.3, 1).mul(uvGlow.mul(2.2))).add(vec3(1, 0.78, 0.3).mul(cheerGlow.mul(edge.add(0.25)).mul(2.4)));
  }
  own.push(memMat);
  const membrane = pick(new THREE.Mesh(memGeo, memMat), 'cell-membrane', 'Cell membrane (a lipid bilayer; human cells have no wall)');
  membrane.renderOrder = 4;
  membrane.userData.pickPriority = -1; // look and click through it to what is inside
  cellGroup.add(membrane);
  // The cytosol: the watery inside, faintly lit, glowing green with calcium.
  const cytoMat = new THREE.MeshStandardNodeMaterial({ color: 0x6e5a9a, roughness: 0.9, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.BackSide });
  cytoMat.emissiveNode = vec3(0.1, 0.7, 0.3).mul(caGlow.mul(0.22));
  own.push(cytoMat);
  const cytosol = pick(new THREE.Mesh(memGeo, cytoMat), 'cytosol', 'Cytosol');
  cytosol.userData.pickPriority = -2;
  cytosol.renderOrder = 1;
  cytosol.scale.setScalar(0.985);
  cellGroup.add(cytosol);

  // Dents from pokes, each springing back; blebs when the cell dies tidily.
  const dents = [];
  const blebs = fibonacciSphere(14).map((d, i) => ({ dir: new THREE.Vector3(...d), size: 0.6 + ((i * 37) % 10) / 18 }));
  const tmp = new THREE.Vector3();
  let shapeTime = 0;
  function shapeMembrane(v, ms) {
    const pos = memGeo.attributes.position.array;
    const R = CELL.radius * Math.cbrt(v.volume);
    const furrow = ms ? ms.furrow : 0;
    const stretch = ms ? 1 + 0.2 * ms.separate + 0.16 * furrow : 1;
    const dying = cell.fate === 'apoptosis' ? cell.dying : 0;
    const torn = cell.fate === 'burst' ? cell.dying : 0;
    const wob = reducedMotion ? 0 : 1;
    for (let i = 0; i < pos.length; i += 3) {
      const x = unit[i];
      const y = unit[i + 1];
      const z = unit[i + 2];
      let r = 1 + wob * (0.012 * Math.sin(3 * x + shapeTime * 0.9) * Math.cos(2 * y - shapeTime * 0.7) + 0.008 * Math.sin(5 * z + shapeTime * 1.3));
      for (const d of dents) {
        const c = x * d.dir.x + y * d.dir.y + z * d.dir.z;
        if (c < 0.8) continue;
        const a2 = 2 * (1 - c);
        r -= d.amp * Math.exp(-a2 / 0.012) * Math.exp(-d.age * 3.2) * Math.cos(d.age * 9);
      }
      if (dying > 0) for (const b of blebs) {
        const c = x * b.dir.x + y * b.dir.y + z * b.dir.z;
        if (c > 0.85) r += 0.22 * b.size * dying * Math.exp(-(2 * (1 - c)) / 0.02);
      }
      if (torn > 0) r += torn * 0.28 * (0.5 + 0.5 * Math.sin(x * 9 + y * 7 + z * 11));
      // Cytokinesis: longer along x, pinched at the middle.
      let px = x * stretch;
      if (furrow > 0) r *= 1 - 0.62 * furrow * Math.exp(-(px * px) / 0.08);
      pos[i] = px * R * r;
      pos[i + 1] = y * R * r * CELL.flatten;
      pos[i + 2] = z * R * r;
    }
    memGeo.attributes.position.needsUpdate = true;
    memGeo.computeVertexNormals();
    memGeo.computeBoundingSphere();
    return R;
  }

  // ── Proteins in the membrane: pumps, transporters, channels ────────
  const knobGeo = new THREE.SphereGeometry(0.22, 8, 6);
  own.push(knobGeo);
  const knobDirs = fibonacciSphere(150).map((d) => new THREE.Vector3(...d));
  const kinds = [
    { card: 'sodium-potassium-pump', label: 'Sodium-potassium pump', color: 0x55c6d6 },
    { card: 'glucose-transporter', label: 'Glucose transporter (GLUT)', color: 0x8fd16a },
    { card: 'ion-channel', label: 'Calcium channel (opens when stretched)', color: 0xf0b44c },
  ];
  const knobs = kinds.map((k, j) => {
    const dirs = knobDirs.filter((_, i) => i % 3 === j);
    const mesh = new THREE.InstancedMesh(knobGeo, M(k.color, { roughness: 0.35, emissive: k.color, emissiveIntensity: 0.25 }), dirs.length);
    pick(mesh, k.card, k.label);
    cellGroup.add(mesh);
    return { mesh, dirs, kind: k };
  });

  // ── The nucleus ────────────────────────────────────────────────────
  const nucleus = new THREE.Group();
  nucleus.position.copy(NUC);
  cellGroup.add(nucleus);
  const envMat = M(0x6f7fe8, { roughness: 0.35, transparent: true, opacity: 0.42, depthWrite: false, emissive: 0x3040a0, emissiveIntensity: 0.25 });
  const envelope = pick(new THREE.Mesh(new THREE.SphereGeometry(NUC_R, 48, 32), envMat), 'nucleus', 'Nucleus (its envelope holds the DNA)');
  own.push(envelope.geometry);
  envelope.renderOrder = 3;
  nucleus.add(envelope);
  const poreGeo = new THREE.TorusGeometry(0.12, 0.034, 5, 14);
  own.push(poreGeo);
  const poreDirs = fibonacciSphere(170);
  const pores = new THREE.InstancedMesh(poreGeo, M(0x9aa6f4, { roughness: 0.45, transparent: true, opacity: 0.55, depthWrite: false, emissive: 0x5060c0, emissiveIntensity: 0.2 }), poreDirs.length);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    poreDirs.forEach((d, i) => {
      const n = new THREE.Vector3(...d);
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      pores.setMatrixAt(i, m.compose(n.clone().multiplyScalar(NUC_R), q, new THREE.Vector3(1, 1, 1)));
    });
  }
  nucleus.add(pick(pores, 'nuclear-pore', 'Nuclear pore'));
  const nucleolus = pick(new THREE.Mesh(new THREE.SphereGeometry(1.25, 28, 20), M(0x3b2a86, { roughness: 0.55, emissive: 0x2a1a70, emissiveIntensity: 0.3 })), 'nucleolus', 'Nucleolus (makes ribosomes)');
  own.push(nucleolus.geometry);
  nucleolus.position.set(0.9, 0.7, 0.8);
  nucleus.add(nucleolus);
  // Chromatin: DNA wound on proteins, in loose clouds through the nucleus.
  // Chromatin as beaded fibres (DNA wound on histones) wandering through the nucleus.
  const chromGeo = new THREE.IcosahedronGeometry(0.19, 1);
  own.push(chromGeo);
  const chromPts = [];
  const lim = NUC_R * 0.86;
  for (let f = 0; f < 34; f++) {
    const at = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize().multiplyScalar(lim * Math.cbrt(rand()));
    const dir = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize();
    for (let b = 0; b < 13; b++) {
      chromPts.push(at.clone());
      dir.add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.9)).normalize();
      at.addScaledVector(dir, 0.3);
      if (at.length() > lim) {
        dir.reflect(at.clone().normalize());
        at.setLength(lim);
      }
    }
  }
  const chromMat = M(0x9b6be0, { roughness: 0.5, emissive: 0x7040c0, emissiveIntensity: 0.25 });
  const chromatin = pick(new THREE.InstancedMesh(chromGeo, chromMat, chromPts.length), 'chromatin', 'Chromatin (DNA wound on histones)');
  nucleus.add(chromatin);

  // Chromosomes, for mitosis: 12 shown (a human cell has 46), each a pair of sister chromatids.
  const chromosomes = [];
  // Stained as a biologist stains DNA (a blue dye such as DAPI), so the chromosomes shine.
  const chromoMat = M(0x8fdcff, { roughness: 0.35, emissive: 0x2a9cff, emissiveIntensity: 1.2 });
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group();
    const len = 0.9 + rand() * 0.7;
    const sisters = [-1, 1].map((sd) => {
      const s = capsuleBetween([0, -len, 0], [0, len, 0], 0.24, chromoMat, 8);
      s.rotation.z = sd * 0.25;
      s.position.x = sd * 0.16;
      g.add(s);
      return s;
    });
    g.traverse((o) => pick(o, 'chromatin', 'Chromosome (two sister chromatids)'));
    g.visible = false;
    cellGroup.add(g);
    const home = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize().multiplyScalar(NUC_R * 0.6 * Math.cbrt(rand())).add(NUC);
    const plate = new THREE.Vector3(0, (i - 5.5) * 0.75, (rand() - 0.5) * 2.2);
    chromosomes.push({ g, sisters, home, plate, spin: rand() * 6 });
  }
  // The spindle: microtubules from two poles to the chromosomes, during mitosis.
  const spindleGeo = new THREE.BufferGeometry();
  const spindle = new THREE.LineSegments(spindleGeo, M.line(0x8fffc0, { transparent: true, opacity: 0, toneMapped: false }));
  own.push(spindleGeo);
  cellGroup.add(spindle);
  const spindlePos = new Float32Array(chromosomes.length * 2 * 2 * 3);
  spindleGeo.setAttribute('position', new THREE.BufferAttribute(spindlePos, 3));
  // Daughter nuclei, re-forming in telophase.
  const daughterNuclei = [-1, 1].map(() => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(NUC_R * 0.72, 32, 22), M(0x6f7fe8, { roughness: 0.35, transparent: true, opacity: 0, depthWrite: false, emissive: 0x3040a0, emissiveIntensity: 0.25 }));
    own.push(d.geometry);
    d.visible = false;
    pick(d, 'nuclear-envelope', 'Nuclear envelope, re-forming');
    cellGroup.add(d);
    return d;
  });

  // ── Mitochondria ───────────────────────────────────────────────────
  // A see-through outer membrane over the folded inner one (cristae), which glows with respiration.
  const mitoGeo = new THREE.CapsuleGeometry(0.38, 1.7, 8, 20);
  mitoGeo.rotateZ(Math.PI / 2);
  const cristaeGeo = cristaeGeometry();
  own.push(mitoGeo, cristaeGeo);
  const mitoMat = M(0xffa070, { roughness: 0.18, transparent: true, opacity: 0.34, depthWrite: false, emissive: 0xff6a30, emissiveIntensity: 0.18 });
  const cristaeMat = M(0xff6a36, { roughness: 0.45, side: THREE.DoubleSide, emissive: 0xff4a10, emissiveIntensity: 0.6 });
  const MITO = 26;
  const mito = pick(new THREE.InstancedMesh(mitoGeo, mitoMat, MITO), 'mitochondrion', 'Mitochondrion (makes ATP)');
  mito.userData.pickPriority = 2;
  mito.renderOrder = 2;
  const mitoInner = new THREE.InstancedMesh(cristaeGeo, cristaeMat, MITO);
  mitoInner.raycast = () => {};
  cellGroup.add(mitoInner, mito);
  // ATP made by each mitochondrion, shown as sparks drifting out into the cytosol.
  const SPARK = reducedMotion ? 0 : 140;
  const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
  own.push(sparkGeo);
  const sparkMat = M(0xfff0a0, { roughness: 0.3, emissive: 0xffc840, emissiveIntensity: 2.2 });
  const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, Math.max(1, SPARK));
  sparks.raycast = () => {};
  sparks.visible = SPARK > 0;
  cellGroup.add(sparks);
  // Gold and teal flakes for a mission won.
  const CONF = 180;
  const confGeo = new THREE.TetrahedronGeometry(0.55, 0);
  own.push(confGeo);
  const flakeMesh = (color, n) => {
    const m = new THREE.InstancedMesh(confGeo, M(color, { roughness: 0.3, emissive: color, emissiveIntensity: 2.2 }), n);
    m.raycast = () => {};
    m.visible = false;
    root.add(m);
    return m;
  };
  const confetti = [flakeMesh(0xffc94a, CONF - 60), flakeMesh(0x5fd3c6, 60)];
  const confDirs = fibonacciSphere(CONF);
  const confettiState = confDirs.map((d, i) => ({ mesh: i < CONF - 60 ? 0 : 1, slot: i < CONF - 60 ? i : i - (CONF - 60), dir: new THREE.Vector3(...d), speed: 0.6 + rand() * 0.8, size: 0.6 + rand() * 0.9, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, rand() * 6)) }));
  let cheer = 0;
  const sparkState = Array.from({ length: SPARK }, (_, i) => ({ src: i % MITO, life: (i * 0.618) % 1, dir: new THREE.Vector3(...fibonacciSphere(SPARK)[i]) }));
  const mitos = Array.from({ length: MITO }, () => {
    const home = cytoplasmPoint(rand, 0.4, 0.85);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, rand() * 6));
    return { home, at: home.clone(), q, vel: new THREE.Vector3(), phase: rand() * 6, swell: 1 };
  });

  // ── Endoplasmic reticulum, Golgi, centrosome, microtubules ─────────
  const erMat = M(0xe4709c, { roughness: 0.55, side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false, emissive: 0x80304c, emissiveIntensity: 0.2 });
  const ribosomes = [];
  for (let k = 0; k < 4; k++) {
    const r = NUC_R + 0.7 + k * 0.55;
    const sheet = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 24, 0.9 + k * 0.2, Math.PI * (1.15 - k * 0.12), 0.5, Math.PI - 1.0), erMat);
    own.push(sheet.geometry);
    sheet.position.copy(NUC);
    sheet.rotation.y = Math.PI * 0.55;
    sheet.renderOrder = 2;
    cellGroup.add(pick(sheet, 'rough-er', 'Rough endoplasmic reticulum'));
    // Ribosomes stud its outer face.
    const pa = sheet.geometry.attributes.position;
    for (let i = 0; i < pa.count; i += 3) ribosomes.push(new THREE.Vector3().fromBufferAttribute(pa, i).multiplyScalar(1.02).applyEuler(sheet.rotation).add(NUC));
  }
  const riboGeo = new THREE.SphereGeometry(0.09, 5, 4);
  own.push(riboGeo);
  const ribo = pick(new THREE.InstancedMesh(riboGeo, M(0x3c2c8a, { roughness: 0.5 }), ribosomes.length), 'ribosome', 'Ribosome (builds proteins)');
  ribosomes.forEach((p, i) => ribo.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)));
  cellGroup.add(ribo);
  // Smooth ER: a tangle of tubules further out.
  const smoothPts = [];
  for (let i = 0; i < 7; i++) {
    let p = cytoplasmPoint(rand, 0.45, 0.75);
    const pts = [p.clone()];
    for (let j = 0; j < 5; j++) {
      p = p.clone().add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(2.2));
      pts.push(p.clone());
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.16, 6), M(0xf08cb4, { roughness: 0.5 }));
    own.push(tube.geometry);
    cellGroup.add(pick(tube, 'smooth-er', 'Smooth endoplasmic reticulum (makes lipids)'));
    smoothPts.push(pts);
  }
  // Golgi: curved stacked sacs, cupped toward the nucleus.
  const golgiMat = M(0xf2c14e, { roughness: 0.35, emissive: 0x8a6010, emissiveIntensity: 0.25, side: THREE.DoubleSide });
  for (let k = 0; k < 5; k++) {
    const sac = new THREE.Mesh(new THREE.SphereGeometry(2.6 + k * 0.35, 28, 12, 0, Math.PI * 2, 0, 0.55 - k * 0.03), golgiMat);
    own.push(sac.geometry);
    sac.scale.set(1, 0.16, 1);
    sac.position.copy(GOLGI).add(new THREE.Vector3(k * 0.32, 0, 0));
    sac.rotation.z = Math.PI / 2;
    sac.position.x -= 2.6;
    cellGroup.add(pick(sac, 'golgi', 'Golgi apparatus (packs and ships proteins)'));
  }
  // Centrosome: two centrioles at right angles.
  const centMat = M(0x9fffd0, { roughness: 0.3, emissive: 0x40c080, emissiveIntensity: 0.6 });
  const centrioles = [0, 1].map((k) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 9), centMat);
    own.push(c.geometry);
    c.position.copy(CENTROSOME);
    if (k) c.rotation.z = Math.PI / 2;
    cellGroup.add(pick(c, 'centrosome', 'Centrosome (two centrioles)'));
    return c;
  });
  // Microtubules: tracks radiating from the centrosome to the edge.
  const mtSegs = [];
  for (const d of fibonacciSphere(70)) {
    const dir = new THREE.Vector3(...d);
    const end = dir.clone().multiplyScalar(CELL.radius * 0.93);
    end.y *= CELL.flatten;
    const mid = CENTROSOME.clone().lerp(end, 0.5).add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(1.6));
    const curve = new THREE.QuadraticBezierCurve3(CENTROSOME, mid, end);
    const pts = curve.getPoints(14);
    if (pts.some((p) => p.distanceTo(NUC) < NUC_R + 0.25)) continue;
    for (let i = 0; i < pts.length - 1; i++) mtSegs.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
  }
  const mtGeo = new THREE.BufferGeometry();
  mtGeo.setAttribute('position', new THREE.Float32BufferAttribute(mtSegs, 3));
  own.push(mtGeo);
  const mtMat = M.line(0x7ff0c0, { transparent: true, opacity: 0.38, toneMapped: false });
  const microtubules = pick(new THREE.LineSegments(mtGeo, mtMat), 'cytoskeleton', 'Microtubules (the cytoskeleton’s tracks)');
  cellGroup.add(microtubules);

  // ── Small things in the cytoplasm ──────────────────────────────────
  const smallGeo = new THREE.SphereGeometry(1, 12, 9);
  own.push(smallGeo);
  const lysoMat = M(0x5a3a8a, { roughness: 0.4, emissive: 0x6a2aa0, emissiveIntensity: 0.2 });
  const LYSO = 9;
  const lyso = pick(new THREE.InstancedMesh(smallGeo, lysoMat, LYSO), 'lysosome', 'Lysosome (digests worn-out parts)');
  const lysos = Array.from({ length: LYSO }, () => ({ at: cytoplasmPoint(rand, 0.35, 0.8), r: 0.35 + rand() * 0.25 }));
  cellGroup.add(lyso);
  const PERO = 7;
  const pero = pick(new THREE.InstancedMesh(smallGeo, M(0x7fd67a, { roughness: 0.4, emissive: 0x2a8a2a, emissiveIntensity: 0.25 }), PERO), 'peroxisome', 'Peroxisome (breaks down fats and peroxide)');
  const peros = Array.from({ length: PERO }, () => ({ at: cytoplasmPoint(rand, 0.4, 0.8), r: 0.28 + rand() * 0.12 }));
  cellGroup.add(pero);
  // Vesicles: bubbles carrying new proteins from the ER, through the Golgi, to the surface.
  const VES = 36;
  const vesMat = M(0xffe08a, { roughness: 0.3, emissive: 0xffc040, emissiveIntensity: 0.5 });
  const ves = pick(new THREE.InstancedMesh(smallGeo, vesMat, VES), 'transport-vesicle', 'Transport vesicle (carries proteins out)');
  cellGroup.add(ves);
  const vesicles = Array.from({ length: VES }, (_, i) => ({ t: i / VES, out: new THREE.Vector3(...fibonacciSphere(VES)[i]), live: rand() < 0.7 }));
  // The crowded cytosol: free ribosomes and proteins jiggling (Brownian motion).
  const JIG = 520;
  const jig = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 4, 3), M(0xbfb0ff, { roughness: 0.6, emissive: 0x6050a0, emissiveIntensity: 0.3 }), JIG);
  own.push(jig.geometry);
  const jigs = Array.from({ length: JIG }, () => ({ at: cytoplasmPoint(rand, 0.1, 0.94), v: new THREE.Vector3() }));
  jig.raycast = () => {};
  cellGroup.add(jig);

  // ── The bath outside: glucose, oxygen, salt (drawn hugely enlarged) ─
  const outside = (min, max) => {
    const d = new THREE.Vector3(rand() * 2 - 1, (rand() * 2 - 1) * 0.8, rand() * 2 - 1).normalize();
    return d.multiplyScalar(CELL.radius * lerp(min, max, rand()));
  };
  const glucoseGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.1, 6);
  own.push(glucoseGeo);
  const GLU = 90;
  const glu = pick(new THREE.InstancedMesh(glucoseGeo, M(0xa8e86a, { roughness: 0.35, emissive: 0x58a020, emissiveIntensity: 0.35 }), GLU), 'glucose', 'Glucose (enlarged)');
  const glus = Array.from({ length: GLU }, () => ({ at: outside(1.12, 1.6), spin: new THREE.Euler(rand() * 6, rand() * 6, rand() * 6), into: null }));
  root.add(glu);
  const O2 = 90;
  const o2Geo = new THREE.SphereGeometry(0.13, 8, 6);
  own.push(o2Geo);
  const oxy = pick(new THREE.InstancedMesh(o2Geo, M(0x8fd0ff, { roughness: 0.3, emissive: 0x3080d0, emissiveIntensity: 0.35 }), O2 * 2), 'oxygen-molecule', 'Oxygen (enlarged)');
  const oxys = Array.from({ length: O2 }, (_, i) => ({ at: i % 3 === 0 ? cytoplasmPoint(rand, 0.2, 0.9) : outside(1.08, 1.6), v: new THREE.Vector3(), spin: rand() * 6, inside: i % 3 === 0 }));
  root.add(oxy);
  const SALT = 200;
  const salt = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 5, 4), M(0xffffff, { roughness: 0.4, emissive: 0x9090a0, emissiveIntensity: 0.4 }), SALT);
  own.push(salt.geometry);
  pick(salt, 'osmosis', 'Salt ions in the bath (enlarged)');
  const salts = Array.from({ length: SALT }, () => ({ at: outside(1.06, 1.6), v: new THREE.Vector3() }));
  root.add(salt);
  // Water crossing the membrane, when osmosis is moving it.
  const WATER = 90;
  const water = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 6, 5), M(0x7fd8ff, { roughness: 0.2, transparent: true, opacity: 0.85, emissive: 0x2a90d0, emissiveIntensity: 0.5 }), WATER);
  own.push(water.geometry);
  pick(water, 'water-molecule', 'Water crossing the membrane (enlarged)');
  const waters = Array.from({ length: WATER }, () => ({ dir: new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize(), t: rand() }));
  root.add(water);

  // ── A sister cell, after a division ────────────────────────────────
  const sisters = [];
  function addSister(atX) {
    const g = new THREE.Group();
    const skin = new THREE.Mesh(new THREE.SphereGeometry(CELL.radius * 0.92, 48, 32), M(0xd9a3e0, { roughness: 0.32, transparent: true, opacity: 0.18, depthWrite: false, emissive: 0x6a4480, emissiveIntensity: 0.25 }));
    own.push(skin.geometry);
    skin.scale.y = CELL.flatten;
    skin.renderOrder = 4;
    g.add(pick(skin, 'cell-cycle', 'A daughter cell'));
    const n = new THREE.Mesh(new THREE.SphereGeometry(NUC_R * 0.9, 32, 22), M(0x6f7fe8, { roughness: 0.35, transparent: true, opacity: 0.55, depthWrite: false }));
    own.push(n.geometry);
    n.position.copy(NUC);
    g.add(pick(n, 'nucleus', 'Its nucleus'));
    for (let i = 0; i < 10; i++) {
      const mm = new THREE.Mesh(mitoGeo, mitoMat);
      mm.add(Object.assign(new THREE.Mesh(cristaeGeo, cristaeMat), { raycast: () => {} }));
      mm.position.copy(cytoplasmPoint(rand, 0.45, 0.82));
      mm.quaternion.setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, rand() * 6));
      g.add(pick(mm, 'mitochondrion', 'Mitochondrion'));
    }
    g.position.set(atX, 0, 0);
    root.add(g);
    const slot = sisters.length;
    const target = new THREE.Vector3(...[[23, -4, -6], [-22, 6, -9], [4, 17, -12], [-6, -17, -10]][slot % 4]);
    sisters.push({ g, target });
    if (sisters.length > 4) {
      const old = sisters.shift();
      root.remove(old.g);
    }
  }

  // ── Pointer tools: look, poke, grab ────────────────────────────────
  let tool = 'look';
  let grabbed = null; // { index, plane, offset }
  const sphere = new THREE.Sphere();
  const inv = new THREE.Matrix4();
  function hitMembrane(ray) {
    sphere.set(cellGroup.position, CELL.radius * Math.cbrt(vitals(cell, env).volume) * 0.97);
    const p = ray.ray.intersectSphere(sphere, new THREE.Vector3());
    return p;
  }
  const interact = {
    get tool() {
      return tool;
    },
    setTool(t) {
      tool = t;
      emit('tool', t);
    },
    /** A press on the view: true if the tool took it (the camera then stays still). */
    down(ray) {
      if (tool === 'poke') {
        const p = hitMembrane(ray);
        if (!p) return false;
        const local = cellGroup.worldToLocal(p.clone()).normalize();
        local.y /= CELL.flatten;
        api.poke(local.normalize());
        return true;
      }
      if (tool === 'grab') {
        const hits = ray.intersectObject(mito, false);
        if (!hits.length) return false;
        const index = hits[0].instanceId;
        const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(ray.ray.direction.clone().negate(), hits[0].point);
        grabbed = { index, plane };
        emit('grab', index);
        return true;
      }
      return false;
    },
    move(ray) {
      if (!grabbed) return;
      const p = ray.ray.intersectPlane(grabbed.plane, new THREE.Vector3());
      if (!p) return;
      const local = cellGroup.worldToLocal(p);
      const lim = CELL.radius * 0.85;
      if (local.length() > lim) local.setLength(lim);
      mitos[grabbed.index].at.copy(local);
      mitos[grabbed.index].vel.set(0, 0, 0);
    },
    up() {
      if (grabbed) emit('release', grabbed.index);
      grabbed = null;
    },
  };

  // ── The lab's handle on the cell ───────────────────────────────────
  const api = {
    /** How much of a win's celebration is still playing, 1 when it starts, 0 when done. */
    get celebrating() {
      return cheer;
    },
    get cell() {
      return cell;
    },
    get env() {
      return env;
    },
    get vitals() {
      return vitals(cell, env);
    },
    get rates() {
      return rates(cell, env);
    },
    get game() {
      return game;
    },
    get history() {
      return history;
    },
    get speed() {
      return speed;
    },
    get paused() {
      return paused;
    },
    missions: MISSIONS,
    setSpeed(x) {
      speed = x;
    },
    setPaused(p) {
      paused = p;
    },
    setEnv(part) {
      env = { ...env, ...part };
    },
    poke(dir = new THREE.Vector3(0.3, 0.6, 0.75).normalize()) {
      if (cell.fate !== 'alive') return;
      cell = pokeCell(cell);
      pokesThisFrame += 1;
      dents.push({ dir: dir.clone(), age: 0, amp: 0.09 });
      if (dents.length > 6) dents.shift();
      const w = waves.reduce((a, b) => (a.value.w > b.value.w ? a : b));
      w.value.set(dir.x, dir.y, dir.z, 0);
      emit('poke', dir);
    },
    uv() {
      cell = uvFlash(cell);
      uvFlashT = 1;
      emit('uv');
    },
    /** Start again with a fresh, healthy cell in the body’s own bath. */
    newCell() {
      env = { ...NORMAL_ENV };
      cell = step(initialCell(), env, 30);
      history.length = 0;
      resetDrawing();
      emit('new');
    },
    forecast(part = {}, seconds = 40) {
      return forecast(cell, { ...env, ...part }, seconds, 1);
    },
    // The game.
    openMission(i) {
      game = openMission(game, i);
      emit('game');
    },
    toPredict() {
      game = toPredict(game);
      emit('game');
    },
    answer(i) {
      game = answerGame(game, i);
      emit('game');
    },
    startRun() {
      const s = startRun(game);
      game = s.game;
      env = s.env;
      cell = s.cell;
      history.length = 0;
      resetDrawing();
      emit('game');
    },
    freePlay() {
      game = { ...game, stage: 'free' };
      emit('game');
    },
    on(f) {
      listeners.add(f);
      return () => listeners.delete(f);
    },
  };

  // ── Drawing the state each frame ───────────────────────────────────
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const s4 = new THREE.Vector3();
  const qId = new THREE.Quaternion();
  let uvFlashT = 0;
  let lastDivisions = cell.divisions;
  let lastWater = cell.water;
  let slide = 0; // the cell sliding back to center after a division
  function resetDrawing() {
    lastDivisions = cell.divisions;
    slide = 0;
    cellGroup.position.set(0, 0, 0);
    for (const sg of sisters) root.remove(sg.g);
    sisters.length = 0;
    for (const m of mitos) m.at.copy(m.home);
  }

  function draw(dt) {
    const v = vitals(cell, env);
    const r = rates(cell, env);
    const t = shapeTime;
    const inM = cell.fate === 'alive' && cell.phase >= 3;
    const ms = inM ? mitosisStages(cell.phase - 3) : null;
    const R = shapeMembrane(v, ms);
    const scale = R / CELL.radius;
    const dying = cell.fate !== 'alive' ? cell.dying : 0;
    const burst = cell.fate === 'burst' ? cell.dying : 0;
    memMat.opacity = 0.13 * (1 - burst * 0.9);
    caGlow.value = Math.max(0, cell.calcium - 0.1) * 1.6;
    uvGlow.value = uvFlashT;
    memFade.value = 1 - ramp(burst, 0.15, 0.9) * 0.95 - (cell.fate === 'necrosis' ? 0.35 * dying : 0);
    for (const w of waves) w.value.w += dt;
    for (const d of dents) d.age += dt;
    // The inside scales with the membrane, so swelling dilutes everything.
    const inside = scale;
    // Membrane proteins sit on the surface; pumps pulse with the pump's work.
    for (const k of knobs) {
      const pulse = k.kind.card === 'sodium-potassium-pump' ? 1 + 0.35 * r.pump * Math.max(0, Math.sin(t * 6 + k.dirs.length)) : k.kind.card === 'ion-channel' ? 1 + 1.4 * Math.max(0, cell.calcium - 0.15) : 1 + 0.5 * Math.min(1, Math.max(0, r.uptake));
      k.dirs.forEach((d, i) => {
        s4.setScalar(pulse * (1 - burst));
        tmp.set(d.x * R, d.y * R * CELL.flatten, d.z * R);
        m4.compose(tmp, q4.identity(), s4);
        k.mesh.setMatrixAt(i, m4);
      });
      k.mesh.instanceMatrix.needsUpdate = true;
    }
    // Nucleus: copying DNA brightens the chromatin; in mitosis it condenses into chromosomes.
    const sPhase = cell.fate === 'alive' && cell.phase >= 1 && cell.phase < 2;
    chromMat.emissiveIntensity = 0.25 + (sPhase ? 0.5 + 0.25 * Math.sin(t * 8) : 0) + cell.damage * 0.4;
    chromMat.emissive.setHex(cell.damage > 0.2 ? 0xc04060 : 0x7040c0);
    const condense = ms?.condense ?? 0;
    const apop = cell.fate === 'apoptosis' ? dying : 0;
    chromPts.forEach((p, i) => {
      const k = (1 - condense) * (1 - apop * 0.6);
      tmp.copy(p).multiplyScalar(inside * (1 - apop * 0.5));
      if (!reducedMotion) tmp.addScalar(0.05 * Math.sin(t * 1.3 + i));
      s4.setScalar(Math.max(0.001, k));
      chromatin.setMatrixAt(i, m4.compose(tmp, q4.identity(), s4));
    });
    chromatin.instanceMatrix.needsUpdate = true;
    const envOpacity = ms ? ms.envelope : 1;
    envMat.opacity = 0.42 * Math.min(1, envOpacity) * (1 - burst);
    envelope.visible = !ms || ms.envelope > 0.05 ? !(ms && ms.separate > 0.3) : false;
    pores.visible = envelope.visible;
    nucleolus.visible = !ms || ms.condense < 0.5;
    nucleus.scale.setScalar(inside * (1 - apop * 0.45));
    nucleus.position.copy(NUC).multiplyScalar(ms ? 1 - ms.align : 1);
    // Chromosomes and the spindle.
    const poles = [new THREE.Vector3(-CELL.radius * 0.6 * (ms ? 1 + 0.35 * ms.separate : 1), 0, 0), new THREE.Vector3(CELL.radius * 0.6 * (ms ? 1 + 0.35 * ms.separate : 1), 0, 0)];
    let sp = 0;
    chromosomes.forEach((c, i) => {
      c.g.visible = Boolean(ms && ms.condense > 0.05);
      if (!c.g.visible) return;
      c.g.position.copy(c.home).lerp(c.plate, ms.align).multiplyScalar(1);
      c.g.scale.setScalar(Math.max(0.05, ms.condense));
      // Lined up on the plate, each stands across the spindle, its two chromatids facing the two poles.
      c.g.rotation.set(0, (1 - ms.align) * (c.spin + 1.5), (1 - ms.align) * c.spin);
      // Anaphase: sisters pulled to opposite poles.
      const pull = ms.separate * CELL.radius * 0.52;
      c.sisters[0].position.x = -0.16 - pull / Math.max(0.05, ms.condense);
      c.sisters[1].position.x = 0.16 + pull / Math.max(0.05, ms.condense);
      for (let j = 0; j < 2; j++) {
        const end = c.sisters[j].getWorldPosition(new THREE.Vector3());
        cellGroup.worldToLocal(end);
        spindlePos.set([poles[j].x, poles[j].y, poles[j].z, end.x, end.y, end.z], sp);
        sp += 6;
      }
    });
    spindleGeo.attributes.position.needsUpdate = true;
    spindle.material.opacity = ms ? 0.7 * ramp(ms.condense, 0.3, 1) * (1 - ms.furrow) : 0;
    daughterNuclei.forEach((d, j) => {
      const k = ms ? ramp(cell.phase - 3, 0.78, 0.98) : 0;
      d.visible = k > 0.01;
      d.material.opacity = 0.42 * k;
      d.position.copy(poles[j]).multiplyScalar(0.95);
      d.scale.setScalar(0.4 + 0.6 * k);
    });
    // Centrosome: duplicates in S, the pair of poles in mitosis.
    centrioles[0].position.copy(ms ? poles[0] : CENTROSOME);
    centrioles[1].position.copy(ms ? poles[1] : CENTROSOME);
    microtubules.visible = !ms || ms.condense < 0.4;
    mtMat.opacity = 0.38 * (1 - dying);
    // Mitochondria glow with respiration and swell when energy fails.
    cristaeMat.emissiveIntensity = 0.15 + 1.6 * r.mitochondria * (1 - dying);
    mitoMat.emissiveIntensity = 0.08 + 0.3 * r.mitochondria * (1 - dying);
    const swell = 1 + 0.35 * Math.max(0, 0.5 - cell.atp) * (cell.fate === 'alive' ? 1 : 0) + (cell.fate === 'necrosis' ? 0.5 * dying : 0);
    mitos.forEach((m, i) => {
      if (!grabbed || grabbed.index !== i) {
        // Motor proteins walk each one back toward its place along the microtubules.
        const home = tmp.copy(m.home).multiplyScalar(inside);
        if (ms) home.x += Math.sign(home.x || 1) * ms.separate * 2.5;
        m.vel.addScaledVector(home.sub(m.at), dt * 2.2).multiplyScalar(Math.exp(-dt * 2.5));
        if (!reducedMotion) m.vel.add(new THREE.Vector3(Math.sin(t * 0.7 + m.phase), Math.cos(t * 0.6 + m.phase * 1.3), Math.sin(t * 0.5 + m.phase * 0.7)).multiplyScalar(dt * 0.25));
        m.at.addScaledVector(m.vel, dt);
        if (burst > 0) m.at.multiplyScalar(1 + dt * burst * 0.8);
      }
      const k = (1 - apop * 0.4) * swell;
      s4.set(k, k * (1 + 0.15 * swell - 0.15), k);
      mito.setMatrixAt(i, m4.compose(m.at, m.q, s4));
      mitoInner.setMatrixAt(i, m4);
    });
    mito.instanceMatrix.needsUpdate = true;
    mitoInner.instanceMatrix.needsUpdate = true;
    // A mission won: a ring of light breaks from the cell and its rim glows gold, then fades.
    cheer = Math.max(0, cheer - dt / 2.6);
    cheerGlow.value = reducedMotion ? Math.min(cheer, 0.5) : Math.sin(Math.PI * Math.min(1, cheer * 1.4)) * cheer;
    const showConfetti = cheer > 0 && !reducedMotion;
    for (const m of confetti) m.visible = showConfetti;
    if (showConfetti) {
      const age = 1 - cheer;
      const out = 1 - (1 - age) ** 3;
      confettiState.forEach((p, i) => {
        tmp.copy(p.dir).multiplyScalar(CELL.radius * (0.55 + 0.9 * out * p.speed));
        tmp.y += Math.sin(age * 6 + i) * 0.3;
        s4.setScalar((1 - age) * p.size);
        confetti[p.mesh].setMatrixAt(p.slot, m4.compose(tmp, p.q, s4));
      });
      for (const m of confetti) m.instanceMatrix.needsUpdate = true;
    }
    // Sparks leave faster and brighter the harder the mitochondria work; none when they stop.
    if (SPARK) {
      const work = r.mitochondria * (1 - dying);
      sparkMat.emissiveIntensity = 0.6 + 2.4 * work;
      sparkState.forEach((p, i) => {
        p.life += dt * (0.25 + 0.9 * work);
        if (p.life >= 1) {
          p.life -= 1;
          p.src = (p.src + 7) % MITO;
        }
        const from = mitos[p.src].at;
        const size = work < 0.02 ? 0 : Math.sin(Math.PI * p.life) * (0.6 + 0.6 * work);
        tmp.copy(p.dir).multiplyScalar(0.4 + p.life * 1.6).add(from);
        s4.setScalar(size);
        sparks.setMatrixAt(i, m4.compose(tmp, qId, s4));
      });
      sparks.instanceMatrix.needsUpdate = true;
    }
    // Lysosomes swell and glow while the cell eats its own parts (autophagy).
    lysoMat.emissiveIntensity = 0.2 + 1.2 * Math.min(1, r.storeBurn * 40);
    lysos.forEach((l, i) => {
      s4.setScalar(l.r * (1 + 0.6 * Math.min(1, r.storeBurn * 40)) * (1 - burst));
      lyso.setMatrixAt(i, m4.compose(tmp.copy(l.at).multiplyScalar(inside), q4.identity(), s4));
    });
    lyso.instanceMatrix.needsUpdate = true;
    peros.forEach((p, i) => {
      s4.setScalar(p.r * (1 - burst));
      pero.setMatrixAt(i, m4.compose(tmp.copy(p.at).multiplyScalar(inside), q4.identity(), s4));
    });
    pero.instanceMatrix.needsUpdate = true;
    // Vesicles: ER → Golgi → surface, as fast as protein making runs.
    const flow = r.synthesis * 0.12 * (reducedMotion ? 0 : 1);
    vesicles.forEach((vv, i) => {
      vv.t += dt * flow;
      if (vv.t > 1) {
        vv.t -= 1;
        vv.live = Math.random() < 0.4 + 0.6 * r.synthesis;
      }
      const er = tmp.copy(NUC).add(new THREE.Vector3(NUC_R + 1.2, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.4 + (i % 5) * 0.2));
      const golgi = GOLGI.clone();
      const surf = vv.out.clone().multiplyScalar(R * 0.96);
      surf.y *= CELL.flatten;
      if (surf.x < 0) surf.x = -surf.x * 0.6 + 4; // most leave from the Golgi's side
      const p = vv.t < 0.4 ? er.clone().lerp(golgi, vv.t / 0.4) : golgi.clone().lerp(surf, (vv.t - 0.4) / 0.6);
      const fuse = vv.t > 0.93 ? 1 - (vv.t - 0.93) / 0.07 : 1;
      s4.setScalar(vv.live && cell.fate === 'alive' ? 0.26 * fuse : 0.001);
      ves.setMatrixAt(i, m4.compose(p, q4.identity(), s4));
    });
    ves.instanceMatrix.needsUpdate = true;
    vesMat.emissiveIntensity = 0.3 + 0.5 * r.synthesis;
    // The cytosol jiggles (Brownian motion; faster when warm and alive).
    const jitter = reducedMotion ? 0 : 1.6;
    jigs.forEach((j, i) => {
      if (jitter) {
        j.v.x += (Math.random() - 0.5) * jitter * dt;
        j.v.y += (Math.random() - 0.5) * jitter * dt;
        j.v.z += (Math.random() - 0.5) * jitter * dt;
        j.v.multiplyScalar(Math.exp(-dt * 3));
        j.at.addScaledVector(j.v, dt);
        if (j.at.length() > CELL.radius * 0.94) j.at.multiplyScalar(0.98);
      }
      s4.setScalar(1 - burst);
      jig.setMatrixAt(i, m4.compose(tmp.copy(j.at).multiplyScalar(inside), q4.identity(), s4));
    });
    jig.instanceMatrix.needsUpdate = true;
    // The bath: as many glucose molecules as the glucose slider says; some drawn in through GLUTs.
    const gluShown = Math.round((env.glucose / 15) * GLU);
    glus.forEach((g, i) => {
      const show = i < gluShown;
      if (show && !g.into && r.uptake > 0.02 && Math.random() < dt * r.uptake * 0.15) g.into = 0;
      if (g.into !== null) {
        g.into += dt * 0.8;
        g.at.multiplyScalar(1 - dt * 0.6);
        if (g.into > 1 || g.at.length() < R * 0.9) {
          g.into = null;
          g.at.copy(outside(1.35, 1.6));
        }
      } else if (!reducedMotion) {
        g.at.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.02);
        g.spin.x += dt * 0.6;
      }
      if (g.at.length() < R * 1.05 && g.into === null) g.at.setLength(R * 1.1);
      s4.setScalar(show ? 1 : 0.001);
      glu.setMatrixAt(i, m4.compose(g.at, q4.setFromEuler(g.spin), s4));
    });
    glu.instanceMatrix.needsUpdate = true;
    // Oxygen: two atoms each, crossing the membrane freely (gases dissolve straight through it).
    const oxShown = Math.round(env.oxygen * O2);
    oxys.forEach((o, i) => {
      if (!reducedMotion) {
        o.v.x += (Math.random() - 0.5) * dt * 3;
        o.v.y += (Math.random() - 0.5) * dt * 3;
        o.v.z += (Math.random() - 0.5) * dt * 3;
        o.v.multiplyScalar(Math.exp(-dt * 2));
        o.at.addScaledVector(o.v, dt);
        o.spin += dt;
        const l = o.at.length();
        if (o.inside && l > R * 0.92) o.at.setLength(R * 0.9);
        if (!o.inside && (l < R * 1.03 || l > CELL.radius * 1.65)) o.at.setLength(Math.min(CELL.radius * 1.6, Math.max(R * 1.05, l)));
      }
      const show = i < oxShown;
      const axis = tmp.set(Math.cos(o.spin), Math.sin(o.spin * 0.7), 0.3).normalize().multiplyScalar(0.11);
      s4.setScalar(show ? 1 : 0.001);
      oxy.setMatrixAt(2 * i, m4.compose(o.at.clone().add(axis), q4.identity(), s4));
      oxy.setMatrixAt(2 * i + 1, m4.compose(o.at.clone().sub(axis), q4.identity(), s4));
    });
    oxy.instanceMatrix.needsUpdate = true;
    // Salt: more of it the saltier the bath.
    const saltShown = Math.round(((env.osmolarity - 80) / 620) * SALT);
    salts.forEach((sl, i) => {
      if (!reducedMotion) {
        sl.v.x += (Math.random() - 0.5) * dt * 4;
        sl.v.y += (Math.random() - 0.5) * dt * 4;
        sl.v.z += (Math.random() - 0.5) * dt * 4;
        sl.v.multiplyScalar(Math.exp(-dt * 2));
        sl.at.addScaledVector(sl.v, dt);
        const l = sl.at.length();
        if (l < R * 1.04 || l > CELL.radius * 1.65) sl.at.setLength(Math.min(CELL.radius * 1.6, Math.max(R * 1.06, l)));
      }
      s4.setScalar(i < saltShown ? 1 : 0.001);
      salt.setMatrixAt(i, m4.compose(sl.at, q4.identity(), s4));
    });
    salt.instanceMatrix.needsUpdate = true;
    // Water: streaming in or out across the membrane, as fast as the volume changes.
    const dWater = (cell.water - lastWater) / Math.max(dt, 1e-3);
    lastWater = cell.water;
    const rate = Math.min(1, Math.abs(dWater) * 12);
    waters.forEach((w, i) => {
      w.t = (w.t + dt * 0.6 * (dWater >= 0 ? 1 : -1) + 1) % 1;
      const along = dWater >= 0 ? 1.35 - w.t * 0.5 : 0.85 + w.t * 0.5;
      tmp.copy(w.dir).multiplyScalar(R * along);
      tmp.y *= CELL.flatten;
      s4.setScalar(i < rate * WATER && cell.fate === 'alive' ? 1 : 0.001);
      water.setMatrixAt(i, m4.compose(tmp, q4.identity(), s4));
    });
    water.instanceMatrix.needsUpdate = true;
    // After a division the new sister slides out, and this cell back to the middle.
    if (cell.divisions > lastDivisions) {
      lastDivisions = cell.divisions;
      addSister(CELL.radius * 0.95);
      cellGroup.position.x = -CELL.radius * 0.95;
      slide = 1;
      emit('divided', cell.divisions);
    }
    if (slide > 0) {
      const k = 1 - Math.exp(-dt * 1.6);
      cellGroup.position.x += (0 - cellGroup.position.x) * k;
      for (const sg of sisters) sg.g.position.lerp(sg.target, k * 0.8);
      if (Math.abs(cellGroup.position.x) < 0.01) slide = 0;
    }
    uvFlashT = Math.max(0, uvFlashT - dt * 1.5);
  }

  draw(0);

  return {
    root,
    fit: 'both',
    metersPerUnit: 1e-6,
    frameWidth: 2.9e-5,
    view: { target: [0, 0, 0], direction: [0.18, 0.22, 1] },
    focus: mitos[0].home.toArray(),
    // Seen as through a fluorescence microscope: the plate goes dark behind it.
    darkField: true,
    // What shines (working mitochondria, a calcium flash, vesicles) glows as through a lens.
    glow: { strength: 0.9, radius: 0.4, threshold: 0.72 },
    // The parts the chart names (the rest are in the key and named when pointed at).
    chartParts: ['nucleus', 'mitochondrion', 'cell-membrane', 'rough-er', 'golgi', 'lysosome', 'centrosome', 'transport-vesicle', 'sodium-potassium-pump', 'glucose-transporter', 'nucleolus', 'cytoskeleton'],
    lab: api,
    interact,
    update(dt, envIn = {}) {
      const still = envIn.reducedMotion ?? reducedMotion;
      const d = Math.min(0.1, dt);
      if (!paused) {
        const before = cell.fate;
        cell = step(cell, env, d * speed);
        if (game.stage === 'run') {
          const was = game.stage;
          game = tickRun(game, cell, env, d * speed, { pokes: pokesThisFrame });
          if (game.stage !== was) {
            if (game.stage === 'won') {
              saveStars(game.stars);
              cheer = 1;
            }
            emit('game');
          }
        }
        if (before === 'alive' && cell.fate !== 'alive') emit('died', cell.fate);
        sample += d * speed;
        if (sample >= 0.5) {
          sample = 0;
          history.push({ t: cell.t, ...vitals(cell, env) });
          if (history.length > 120) history.shift();
        }
      }
      pokesThisFrame = 0;
      // Paused, the picture holds still too (a flash stays where it was).
      const live = paused ? 0 : d;
      shapeTime += still ? 0 : live;
      draw(live);
    },
    dispose() {
      for (const o of own) o.dispose();
      disposeTree(root);
      M.dispose();
      listeners.clear();
    },
  };
}

const STORE = 'anatomy-odyssey:cell-lab';
function loadStars() {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}').stars ?? {};
  } catch {
    return {};
  }
}
function saveStars(stars) {
  try {
    localStorage.setItem(STORE, JSON.stringify({ stars }));
  } catch {
    // Private windows may refuse storage; the stars just are not kept.
  }
}
