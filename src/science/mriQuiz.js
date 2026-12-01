// "Find it": the MRI scanner's practice round. Each question shows a slice with the
// names hidden, letters three or four structures on it and asks which one is, say,
// the liver. A tap on the picture or a letter button answers. Pure logic, so it can
// be tested without a canvas.

export const LETTERS = ['A', 'B', 'C', 'D'];
export const ROUND = 6;

/** Shuffle a copy of `list` with `rand` (0–1). */
function shuffled(list, rand) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * A question for a slice: three or four of its named structures, lettered, and which
 * of them to find. A structure asked about earlier in the round (`asked`) is asked
 * again only when nothing else is left. Returns null if the slice names fewer than three.
 */
export function makeQuestion(slice, rand = Math.random, asked = [], gap = 0.04) {
  const named = slice.names.slice(0, 9);
  if (named.length < 3) return null;
  // Letters spread out so their discs don't sit on each other: each at least `gap` meters
  // from the others, filled up from the rest only if the slice has too few apart.
  const order = shuffled(named, rand);
  const apart = (c, list) => list.every((d) => Math.hypot(c.at[0] - d.at[0], c.at[1] - d.at[1]) >= gap);
  const choices = [];
  for (const c of order) if (choices.length < 4 && apart(c, choices)) choices.push(c);
  for (const c of order) if (choices.length < 3 && !choices.includes(c)) choices.push(c);
  const fresh = choices.filter((c) => !asked.includes(c.text));
  const pool = fresh.length ? fresh : choices;
  const target = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))].text;
  return {
    target,
    choices: choices.map((c, i) => ({ letter: LETTERS[i], text: c.text, at: c.at, loops: c.loops })),
  };
}

/** What a round's score means, said the way a teacher would. */
export function verdict(score, total = ROUND) {
  if (score === total) return 'Every one: a radiologist’s eye.';
  if (score >= total - 1) return 'Nearly all of them: you read a scan well.';
  if (score >= total / 2) return 'More than half. Try another round with the names on first, then off.';
  return 'Scans take practice. Turn the names on and step through a few slices, then try again.';
}
