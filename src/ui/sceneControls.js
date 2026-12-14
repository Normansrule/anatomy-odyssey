// The scene controls panel: one slider, preset buttons and a live readout,
// driven by a scene's `controls` object (see hemoglobin, sarcomere,
// actin-myosin and inflammation scenes).
//
// controls = { label, unit, min, max, step, value, format?(v), presets[],
//              set(v) → readout, playing?, readout?, groups? }
// Each of `groups` is a row of toggle buttons: { label, options: [{ label, value }],
// value, set(v) → readout, hidden? }; the pressed button is the one matching `value`.
// A group or option whose `hidden` is true (it may be a getter) is not shown.
// Scenes that animate on their own keep `value` and `readout` current;
// the panel polls them every frame through sync().
import { revealControls } from './motion.js';
import { el, clear } from './dom.js';

export function createSceneControls({ panel, label, value, range, presets, readout }) {
  let controls = null;
  let lastValue = null;
  let lastReadout = null;
  let playButton = null;
  let lastPlaying = null;
  let groupButtons = [];

  const show = (v) => {
    const f = controls.format ? controls.format(v) : String(Math.round(v * 100) / 100);
    value.textContent = controls.unit ? `${f} ${controls.unit}` : f;
  };

  range.addEventListener('input', () => {
    if (!controls) return;
    const v = Number(range.value);
    if (controls.playing !== undefined) controls.playing = false;
    updatePlay();
    readout.textContent = controls.set(v);
    lastValue = v;
    show(v);
  });

  function updateGroups() {
    for (const { group, option, button, row } of groupButtons) {
      button.setAttribute('aria-pressed', String(group.value === option.value));
      // A group or an option can come and go with the scene's state (a quiz's answer letters).
      button.hidden = Boolean(option.hidden);
      row.hidden = Boolean(group.hidden);
    }
  }

  function updatePlay() {
    if (!playButton || !controls) return;
    lastPlaying = Boolean(controls.playing);
    playButton.setAttribute('aria-pressed', String(Boolean(controls.playing)));
    playButton.textContent = controls.playing ? 'Pause' : 'Play';
  }

  return {
    attach(next) {
      controls = next ?? null;
      clear(presets);
      playButton = null;
      groupButtons = [];
      if (!controls) {
        panel.hidden = true;
        return;
      }
      label.textContent = controls.label;
      Object.assign(range, { min: controls.min, max: controls.max, step: controls.step });
      range.value = controls.value;
      for (const p of controls.presets ?? []) {
        if (p.action === 'play') {
          playButton = el('button', {
            class: 'preset preset--play',
            'aria-pressed': 'false',
            onclick: () => {
              controls.playing = !controls.playing;
              updatePlay();
            },
          });
          presets.append(playButton);
        } else {
          presets.append(el('button', {
            class: 'preset',
            text: p.label,
            onclick: () => {
              if (controls.playing !== undefined) controls.playing = false;
              updatePlay();
              range.value = p.value;
              readout.textContent = controls.set(p.value);
              lastValue = p.value;
              show(p.value);
            },
          }));
        }
      }
      for (const group of controls.groups ?? []) {
        const row = el('div', { class: 'scene-controls__group', role: 'group', 'aria-label': group.label }, el('span', { class: 'scene-controls__group-label', text: group.label }));
        for (const option of group.options) {
          const button = el('button', {
            class: 'preset preset--toggle',
            text: option.label,
            'aria-pressed': 'false',
            onclick: () => {
              readout.textContent = group.set(option.value);
              lastReadout = readout.textContent;
              updateGroups();
            },
          });
          groupButtons.push({ group, option, button, row });
          row.append(button);
        }
        presets.append(row);
      }
      updatePlay();
      updateGroups();
      readout.textContent = controls.set(controls.value);
      lastValue = controls.value;
      lastReadout = readout.textContent;
      show(controls.value);
      panel.hidden = false;
      revealControls(panel);
    },
    hide() {
      panel.hidden = true;
    },
    /** Pull the scene's current value and readout into the panel (for animated scenes). */
    sync() {
      if (!controls || panel.hidden) return;
      if (Boolean(controls.playing) !== lastPlaying) updatePlay();
      if (groupButtons.length) updateGroups();
      if (controls.value !== lastValue) {
        lastValue = controls.value;
        range.value = controls.value;
        show(controls.value);
      }
      if (controls.readout && controls.readout !== lastReadout) {
        lastReadout = controls.readout;
        readout.textContent = controls.readout;
      }
    },
    get active() {
      return controls;
    },
  };
}
