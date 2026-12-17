// Presentation motion, after animejs.com and made with anime.js: a new plate's heading
// springs up out of its baseline a letter at a time, its kicker decodes like a
// scanner's readout, its headline figure counts up, and a scene's controls step in
// one after another. Only with full motion (main.js sets data-motion from the system
// and the app's own setting); otherwise everything simply appears, as it always has.
import { createTimeline, animate, stagger, splitText, scrambleText, spring } from 'animejs';

const full = () => typeof document !== 'undefined' && document.documentElement.dataset.motion === 'full';

let headSplit = null;
let headPlay = null;

/** Undo the last heading's letters and motion, before new text goes in. */
export function releasePlateHead() {
  headPlay?.revert();
  headPlay = null;
  headSplit?.revert();
  headSplit = null;
}

/**
 * The plate's number as a figure to count to, or null for one that is not a plain
 * number ("1.5–3"): 37 → 37, "100,000" → 100000, "5.5" → 5.5.
 */
export function countTarget(text) {
  const t = String(text ?? '').trim();
  if (!/^\d{1,3}(,\d{3})*(\.\d+)?$|^\d+(\.\d+)?$/.test(t)) return null;
  return Number(t.replace(/,/g, ''));
}

/** Write `n` as `final` is written: the same decimals, thousands commas where it has them. */
export function formatLike(n, final) {
  const decimals = (String(final).split('.')[1] ?? '').length;
  const grouped = String(final).includes(',');
  return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: grouped });
}

/**
 * Set a new plate's heading in motion. Returns false when motion is reduced, so the
 * caller can fall back to its plain CSS entrance.
 */
export function playPlateHead(head) {
  if (!full() || !head) return false;
  const kicker = head.querySelector('.plate-head__kicker');
  const title = head.querySelector('.plate-head__title');
  const dive = head.querySelector('.plate-head__dive');
  const fact = head.querySelector('.plate-head__fact');
  const value = head.querySelector('.plate-head__fact-value');
  releasePlateHead();
  head.classList.remove('is-set');
  // The heading is hidden from screen readers (the announcer reads the plate), so no hidden copy is needed.
  headSplit = splitText(title, { chars: { wrap: 'clip' }, accessible: false });
  const tl = createTimeline({ defaults: { ease: 'out(4)' } });
  // The kicker decodes from noise into "Plate 2 of 7 · System tier", left to right.
  tl.add(kicker, { innerHTML: scrambleText({ text: kicker.textContent, chars: 'A-Z0-9', revealRate: 90, settleDuration: 260 }), opacity: [0, 1], duration: 520 }, 0);
  // Each letter springs up out of its own clipped baseline, a beat after the one before.
  tl.add(headSplit.chars, { y: ['110%', '0%'], rotate: [10, 0], ease: spring({ bounce: 0.34, duration: 560 }) }, stagger(34, { start: 90 }));
  tl.add(dive, { opacity: [0, 1], x: [-18, 0], duration: 640 }, 300);
  if (fact && !fact.hidden) {
    tl.add(fact, { opacity: [0, 1], y: [16, 0], duration: 700 }, 380);
    const final = value.textContent;
    const to = countTarget(final);
    if (to !== null && to > 0) {
      const figure = { n: 0 };
      tl.add(figure, {
        n: to,
        duration: 1300,
        ease: 'out(3)',
        onUpdate: () => { value.textContent = formatLike(figure.n, final); },
        onComplete: () => { value.textContent = final; },
      }, 420);
    } else if (final) {
      tl.add(value, { innerHTML: scrambleText({ text: final, chars: '0-9', revealRate: 40 }) }, 420);
    }
  }
  // A molecule's formula decodes out of element letters, then its reaction sweeps in.
  const chem = head.querySelector('.plate-head__chem');
  if (chem && !chem.hidden) {
    const formula = chem.querySelector('.plate-head__chem-formula');
    const eq = chem.querySelector('.plate-head__chem-eq');
    tl.add(chem, { opacity: [0, 1], x: [-14, 0], duration: 620 }, 460);
    if (formula?.textContent) tl.add(formula, { innerHTML: scrambleText({ text: formula.textContent, chars: 'CHONPS', revealRate: 60, settleDuration: 220 }) }, 500);
    if (eq?.textContent) tl.add(eq, { opacity: [0, 1], x: [-24, 0], duration: 700 }, 640);
  }
  headPlay = tl;
  return true;
}

/** Hold the heading's motion at `ms` from its start (for screenshot scripts). */
export function seekPlateHead(ms) {
  headPlay?.pause();
  headPlay?.seek(ms);
}

/** A scene's control rows step in, button after button, when its controls appear. */
export function revealControls(panel) {
  if (!full() || !panel) return;
  const buttons = [...panel.querySelectorAll('button:not([hidden])')];
  if (!buttons.length) return;
  animate(buttons, { opacity: [0, 1], y: [10, 0], scale: [0.96, 1], duration: 520, ease: 'out(3)', delay: stagger(16, { start: 60 }) });
}
