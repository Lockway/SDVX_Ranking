// Players per tier, as a bar chart and as a table.

import {$, el} from './dom.js';
import {meta} from './data.js';
import {fmt, volforce, percent, emblem, levelName} from './parts.js';

const SUBTIERS = 4;   // bars per level: Sienna 1–4, Cobalt 1–4, …

// A round gridline interval that gives the axis three to five lines.
function niceStep(max) {
  const pow = 10 ** Math.floor(Math.log10(max));
  return max / pow < 2.5 ? pow / 2 : max / pow < 6 ? pow : pow * 2;
}

function showTip(bar) {
  const t = meta.tiers[+bar.dataset.tier], tip = $('tip'), box = $('eq').getBoundingClientRect(), rect = bar.getBoundingClientRect();
  tip.replaceChildren(
    el('strong', {text: `${fmt(t.count)} players`}),
    el('span', {class: 'tip-key', style: {'--tier': t.color}, text: t.name}),
    el('span', {text: `Volforce ${volforce(t.min)}–${volforce(t.max - 1)}`}),
    el('span', {text: `Top ${percent(t.cumulative, meta.total)} from here up`}),
  );
  tip.hidden = false;
  const half = tip.offsetWidth / 2, x = rect.left + rect.width / 2 - box.left;
  tip.style.left = `${Math.max(half, Math.min(box.width - half, x))}px`;
  tip.style.top = `${rect.top - box.top - 10}px`;
}

function showView(chart) {
  $('bars').setAttribute('aria-pressed', chart);
  $('numbers').setAttribute('aria-pressed', !chart);
  $('eq').hidden = !chart;
  $('distribution-table').hidden = chart;
}

// Marks one tier (the filtered one, or the searched player's) in the chart and the table, and labels its bar.
export function markTier(tier, label) {
  const index = meta.tiers.indexOf(tier);
  for (const button of $('distribution').querySelectorAll('[data-tier]')) {
    const on = +button.dataset.tier === index;
    button.classList.toggle('is-selected', on);
    button.setAttribute('aria-pressed', on);
    if (on) button.dataset.label = label; else delete button.dataset.label;
  }
}

// `onPick(tier)` runs when a tier is chosen, from a bar or from the table.
export function distribution(onPick) {
  const tiers = meta.tiers, max = Math.max(1, ...tiers.map(t => t.count));
  const step = niceStep(max), ceiling = Math.ceil(max / step) * step;

  const grid = [];
  for (let v = step; v <= ceiling; v += step) grid.push(el('span', {style: {'--y': v / ceiling}, 'data-value': fmt(v)}));
  $('eq-grid').replaceChildren(...grid);

  const groups = [], axis = [];
  for (let first = 0; first < tiers.length; first += SUBTIERS) {
    const level = tiers.slice(first, first + SUBTIERS);
    groups.push(el('div', {class: 'eq-group'}, ...level.map((t, k) => el('button', {
      type: 'button', class: 'eq-bar', disabled: !t.count, 'data-tier': first + k,
      'aria-label': `${t.name}: ${fmt(t.count)} players. Show only this tier.`,
      style: {'--h': t.count / ceiling, '--tier': t.color},
      onclick: () => onPick(t),
    }))));
    axis.push(el('div', {class: 'eq-level'},
      emblem(level[0], 28),
      el('span', {class: 'eq-name', text: levelName(level[0])}),
      el('span', {class: 'eq-range'}, `${level[0].min / 1000}`, el('span', {class: 'eq-to', text: `–${level.at(-1).max / 1000}`})),
    ));
  }
  const bars = $('eq-bars');
  bars.replaceChildren(...groups);
  $('eq-axis').replaceChildren(...axis);
  for (const type of ['pointerover', 'focusin']) bars.addEventListener(type, e => { const bar = e.target.closest('.eq-bar'); if (bar) showTip(bar); });
  for (const type of ['pointerleave', 'focusout']) bars.addEventListener(type, () => { $('tip').hidden = true; });

  $('tiers').replaceChildren(...tiers.map((t, i) => el('tr', {style: {'--tier': t.color}},
    el('th', {scope: 'row'}, el('button', {type: 'button', class: 'tier-pick', disabled: !t.count, 'data-tier': i, onclick: () => onPick(t)}, el('i', {class: 'swatch'}), t.name)),
    el('td', {text: fmt(t.count)}),
    el('td', {text: fmt(t.cumulative)}),
    el('td', {text: percent(t.cumulative, meta.total)}),
  )).reverse());

  $('bars').onclick = () => showView(true);
  $('numbers').onclick = () => showView(false);
  $('summary').textContent = `${fmt(meta.total)} players · updated ${meta.date}`;
}
