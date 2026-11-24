// The whole body as an X-ray. An X-ray picture is a shadow: the beam passes
// through you onto a film, and what stops more of it leaves the film paler.
// Bone, full of calcium, stops the most, so it shows white, brightest at the
// edges of each bone where the beam runs along its hard outer shell (the
// cortex). Soft tissue stops a little and shows grey; air stops almost none,
// so the lungs show black, with the heart's grey shadow between them.
//
// Here each tissue adds its own brightness to a dark film behind the figure
// (additive blending, so overlapping bones add up, as they do on a real film),
// and the lungs take brightness away. The film is drawn opaque so the light
// can add onto it on the page's transparent canvas.

import * as THREE from 'three/webgpu';
import { abs, dot, float, normalView, positionViewDirection, pow, vec3 } from 'three/tsl';

/**
 * How bright each tissue draws, per surface (the beam crosses each surface twice,
 * going in and coming out). `base` is the even shade, `edge` what is added where
 * the surface turns side-on (a bone's shell), `power` how tightly to the edge.
 * `dims` marks tissue that darkens the film instead (air in the lungs).
 */
export const XRAY = {
  bone: { base: 0.05, edge: 0.6, power: 2.4, order: 4 },
  enamel: { base: 0.45, edge: 0.4, power: 1.5, order: 4 },
  cartilage: { base: 0.012, edge: 0.06, power: 2, order: 4 },
  skin: { base: 0.04, edge: 0, power: 1, order: 1 },
  myocardium: { base: 0.1, edge: 0.05, power: 1.5, order: 3 },
  organ: { base: 0.02, edge: 0.02, power: 1.5, order: 1 },
  brain: { base: 0.012, edge: 0, power: 1, order: 1 },
  lung: { dims: 0.32, order: 2 },
};

/** The systems an X-ray shows; the others (nerves, lymph, glands, muscle) leave no shadow of their own. */
export const XRAY_SYSTEMS = ['skin', 'skeletal', 'respiratory', 'circulatory', 'digestive', 'urinary'];

/**
 * Which X-ray shade a measured part takes, from its tissue (null: it draws nothing,
 * like a blood vessel without contrast dye, or a nerve).
 */
export function xrayTissue(tissue) {
  if (!tissue) return null;
  if (tissue in XRAY) return tissue;
  if (['vessel', 'vein', 'nerve', 'sclera', 'muscle', 'tendon'].includes(tissue)) return null;
  return 'organ';
}

/** What a run of the beam leaves on the film: base plus the edge where the surface turns side-on (facing 1 is face-on, 0 side-on). */
export function xrayShade(tissue, facing) {
  const t = XRAY[tissue];
  if (!t || t.dims) return 0;
  return t.base + t.edge * Math.pow(1 - Math.abs(facing), t.power);
}

function shadeMaterial(t) {
  if (t.dims) {
    // Air: lets the beam through, so it darkens what the soft tissue in front laid down.
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(t.dims, t.dims, t.dims), transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    mat.colorNode = vec3(1 - t.dims, 1 - t.dims, 1 - t.dims);
    return mat;
  }
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const facing = abs(dot(normalView, positionViewDirection));
  const k = float(t.base).add(pow(float(1).sub(facing), t.power).mul(t.edge));
  mat.colorNode = vec3(0.86, 0.93, 1).mul(k); // the faint blue of a film on a lightbox
  return mat;
}

function filmTexture() {
  if (typeof document === 'undefined') return null;
  const W = 512;
  const H = 860;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  // Darkest where the beam reached the film unhindered, a little lighter in the middle.
  const glow = g.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, H * 0.62);
  glow.addColorStop(0, '#10161c');
  glow.addColorStop(1, '#030507');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(160,190,210,0.25)';
  g.lineWidth = 3;
  g.strokeRect(8, 8, W - 16, H - 16);
  // The side marker every film carries: the patient's right, on your left as they face you.
  g.fillStyle = 'rgba(235,245,255,0.92)';
  g.font = 'bold 44px Archivo, "Helvetica Neue", Arial, sans-serif';
  g.textBaseline = 'top';
  g.fillText('R', 30, 28);
  g.font = '600 18px Archivo, "Helvetica Neue", Arial, sans-serif';
  g.fillStyle = 'rgba(190,210,225,0.7)';
  g.textAlign = 'right';
  g.fillText('AP · STANDING', W - 30, 36);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The film: a dark sheet behind the figure, turned to face you as each frame is drawn. */
export const FILM = { width: 0.98, aspect: 860 / 512 };

/**
 * Build the X-ray view for a figure `height` m tall. Returns the film (to add to the
 * scene) and apply(meshes, on), which swaps each measured part to its X-ray shade
 * (by `userData.tissue`) and back.
 */
export function buildXray(height) {
  const shades = Object.fromEntries(Object.entries(XRAY).map(([k, t]) => [k, shadeMaterial(t)]));
  const tex = filmTexture();
  const film = new THREE.Mesh(
    new THREE.PlaneGeometry(FILM.width, FILM.width * FILM.aspect),
    new THREE.MeshBasicMaterial({ color: tex ? 0xffffff : 0x080b0e, map: tex, depthTest: false, depthWrite: false, toneMapped: false }),
  );
  film.position.set(0, height * 0.52, 0);
  film.renderOrder = -2;
  film.raycast = () => {};
  film.name = 'xray-film';
  film.visible = false;
  const q = new THREE.Quaternion();
  film.onBeforeRender = (renderer, scene, camera) => {
    camera.getWorldQuaternion(q);
    if (film.parent) film.parent.getWorldQuaternion(film.quaternion).invert().multiply(q);
  };
  const saved = new Map();
  return {
    film,
    apply(meshes, on) {
      film.visible = on;
      for (const mesh of meshes) {
        if (on) {
          if (!saved.has(mesh)) saved.set(mesh, { material: mesh.material, renderOrder: mesh.renderOrder, visible: mesh.visible });
          const kind = xrayTissue(mesh.userData.tissue);
          if (!kind) {
            mesh.visible = false;
            continue;
          }
          mesh.material = shades[kind];
          mesh.renderOrder = XRAY[kind].order;
        } else if (saved.has(mesh)) {
          Object.assign(mesh, saved.get(mesh));
        }
      }
      if (!on) saved.clear();
    },
    dispose() {
      film.geometry.dispose();
      film.material.dispose();
      tex?.dispose();
      for (const m of Object.values(shades)) m.dispose();
    },
  };
}
