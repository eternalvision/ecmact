import { base, buildEntry } from './lib.mjs';

/*
 * The session page of the control patterns (US1.2): one instance of each of the twelve patterns, drawn by the real
 * `controls.ts` with its real stylesheet inside one widget, on the ground and with the tokens of a card. The page
 * exposes the state of every pattern as `window.__state`, so a script can read what a key or a drag changed.
 */

const source = `
import { computed, defineWidget, signal, tags } from 'ecmact';
import { widgetCss } from '/src/widgets/kit.ts';
import {
  action, codeCells, controlsCss, copyAction, hotkeyLabel, bindHotkey, noticeList, picker, prevNext, searchField,
  segmented, slider, stepper, switchControl, tabs, textField,
} from '/src/widgets/controls.ts';

const { div, h3, p, section } = tags;
const state = {
  seg: signal(0), tab: signal(0), step: signal(2), on: signal(false), locked: signal(true), slide: signal(50),
  code: signal(''), done: [], text: signal(''), error: signal(''), query: signal('s'),
  results: signal(['Signals', 'Stores', 'Styled']), chosen: [], pick: signal(0), notices: signal([
    { id: 'a', title: 'Saved', kind: 'Done' }, { id: 'b', title: 'Sent', kind: 'Note' },
  ]), dismissed: [], photo: signal(0), pressed: [], submitted: [], hotkeyed: 0,
};
window.__state = state;

const css = \`
  :host { display: block; width: var(--probe-width, 360px); }
  .panel { all: initial; box-sizing: border-box; display: flex; flex-direction: column; gap: 18px; width: 100%; padding: 20px;
    border-radius: 28px; background: var(--w-bg, #ffffff); color: var(--w-fg, #18140f); font: 15px/1.4 system-ui, sans-serif; }
  .panel h3 { margin: 0 0 6px; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.72; }
  .panel section { min-width: 0; }
\` + controlsCss;

const group = (name, ...children) => section({ 'data-pattern': name }, h3(name), ...children);

defineWidget('controls-probe', () => {
  const field = { current: null };
  bindHotkey('k', () => { state.hotkeyed++; field.current?.focus(); });
  return div({ class: 'panel' },
    group('segmented', segmented({ name: 'Billing', options: ['Monthly', 'Yearly'], index: state.seg })),
    group('tabs', tabs({ name: 'Package manager', index: state.tab, tabs: [
      { label: 'npm', panel: 'npm i ecmact' }, { label: 'pnpm', panel: 'pnpm add ecmact' }, { label: 'yarn', panel: 'yarn add ecmact' },
    ] })),
    group('stepper', stepper({ name: 'Servings', lessName: 'Fewer servings', moreName: 'More servings', value: state.step, min: 1, max: 4, format: (n) => n + ' servings' })),
    group('switch', switchControl({ name: 'Analytics', checked: state.on }), switchControl({ name: 'Necessary', lockedName: 'Necessary, always on', checked: state.locked, locked: true })),
    group('slider', slider({ name: 'Divider', value: state.slide, min: 0, max: 100, step: 5, spoken: (n) => 'Before ' + n + ' percent' })),
    group('code cells', codeCells({ name: 'Code', length: 6, value: state.code, oncomplete: (code) => state.done.push(code) })),
    group('text field', textField({ label: 'Your email', value: state.text, error: state.error, type: 'email', autocomplete: 'email', onsubmit: (v) => { state.submitted.push(v); state.error.value = v.includes('@') ? '' : 'Enter an email like name@site.com'; } })),
    group('search field', p({ class: 'c-hint' }, hotkeyLabel('k')), searchField({ label: 'Search the docs', resultsName: 'Results', value: state.query, results: state.results, countText: (n) => n + ' found', onchoose: (i) => state.chosen.push(i), ref: (f) => { field.current = f; } })),
    group('picker', picker({ name: 'Search in', options: ['Everywhere', 'Guides', 'Widgets'], index: state.pick })),
    group('notice list', noticeList({ name: 'Notifications', items: state.notices, dismissName: (n) => 'Dismiss ' + n.title, ondismiss: (id) => { state.dismissed.push(id); state.notices.value = state.notices.value.filter((n) => n.id !== id); } })),
    group('previous and next', prevNext({ name: 'Photos', prevName: 'Previous photo', nextName: 'Next photo', count: 3, index: state.photo, titleOf: (n) => 'Photo ' + (n + 1) + ' of 3' })),
    group('action', action({ label: 'Join', onpress: () => state.pressed.push('join') }), action({ label: 'Docs', href: 'https://example.com/docs' })),
    group('copy', copyAction({ text: 'npm i ecmact', lineName: 'Command', label: 'Copy', copiedText: 'Copied', handText: 'Copy it by hand' })),
  );
}, { css: widgetCss(css) });
document.getElementById('mount').append(document.createElement('controls-probe'));
`;

/**
 * Builds the script of the control page once.
 *
 * @returns {Promise<{dir: string, file: string, css: string}>} The build.
 */
export const buildControls = () => buildEntry(source, 'controls');

/**
 * Makes the HTML of the control page.
 *
 * @param {{width?: number, css?: string, height?: number}} [options] - The width of the widget, extra CSS of the page
 * (a hostile rule, say) and a spacer above the widget, so that a control can be below the fold.
 * @returns {string} The HTML.
 */
export const controlsPage = ({ width = 360, css = '', spacer = 0 } = {}) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>controls</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{margin:0;padding:12px;background:#0a0a0a;--probe-width:${width}px}${css}</style></head>
<body><div style="height:${spacer}px"></div><div id="mount"></div>
<script src="${base}/embed/controls.js"></script></body></html>`;
