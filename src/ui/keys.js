// The keyboard card: every shortcut on one sheet, opened with ? from anywhere.
import { el, clear } from './dom.js';

/** Each shortcut: the keys (as printed on the caps) and what they do. */
export const SHORTCUTS = [
  { group: 'Moving', keys: [
    [['→', 'Page Down'], 'Dive deeper'],
    [['←', 'Page Up'], 'Zoom out'],
    [['/'], 'Search'],
    [['M'], 'The map of every dive'],
    [['T'], 'Play the guided tour'],
    [['Esc'], 'Close a card, stop the tour'],
  ] },
  { group: 'The whole body', keys: [
    [['A'], 'Take it apart, or put it together'],
    [['B'], 'Turn it to see the back'],
    [['X'], 'See it as an X-ray'],
  ] },
  { group: 'The cell lab', keys: [
    [['1'], 'Look: turn the cell, click a part'],
    [['2'], 'Poke the membrane'],
    [['3'], 'Grab a mitochondrion'],
    [['P'], 'Poke once'],
  ] },
  { group: 'Anywhere', keys: [
    [['G'], 'Glossary'],
    [['S'], 'Sound on or off'],
    [['?'], 'This card'],
  ] },
];

export function openKeys(dialog, body) {
  clear(body);
  body.append(
    el('div', { class: 'about__head' },
      el('h2', { id: 'keys-title', text: 'Keyboard' }),
      el('button', { class: 'icon-button', text: 'Close', onclick: () => dialog.close() })),
    el('div', { class: 'keys' }, SHORTCUTS.map((g) => el('section', { class: 'keys__group' },
      el('h3', { class: 'keys__heading', text: g.group }),
      el('dl', { class: 'keys__list' }, g.keys.flatMap(([caps, what]) => [
        el('dt', {}, caps.flatMap((c, i) => [i ? el('span', { class: 'keys__or', text: 'or' }) : null, el('kbd', { text: c })])),
        el('dd', { text: what }),
      ]))))),
  );
  dialog.showModal();
}
