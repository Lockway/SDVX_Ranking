// Players per tier, as a bar chart and as a table.

import {$, el} from './dom.js';
import {meta} from './data.js';
import {t} from './i18n.js';
import {fmt, volforce, percent, players, dateText, emblem, levelName} from './parts.js';

const SUBTIERS = 4; // bars per level: Sienna 1–4, Cobalt 1–4, …
let pick; // what choosing a tier does; set by distribution()

// A round gridline interval that gives the axis three to five lines.
function niceStep(max) {
  const pow = 10 ** Math.floor(Math.log10(max));
  return max / pow < 2.5 ? pow / 2 : max / pow < 6 ? pow : pow * 2;
}

// The top tier has no upper bound in the game (Imperial is "20.000~"), so its range is open.
const isTop = tier => tier === meta.tiers.at(-1);
const range = tier =>
  isTop(tier)
    ? t('vfFrom', {from: volforce(tier.min)})
    : t('vfRange', {from: volforce(tier.min), to: volforce(tier.max - 1)});

function showTip(bar) {
  const tier = meta.tiers[+bar.dataset.tier],
    tip = $('tip'),
    box = $('eq').getBoundingClientRect(),
    rect = bar.getBoundingClientRect();
  tip.replaceChildren(
    el('strong', {text: players(tier.count)}),
    el('span', {class: 'tip-key', style: {'--tier': tier.color}, text: tier.name}),
    el('span', {text: range(tier)}),
    el('span', {text: t('topFromHere', {percent: percent(tier.cumulative, meta.total)})}),
  );
  tip.hidden = false;
  const half = tip.offsetWidth / 2,
    x = rect.left + rect.width / 2 - box.left;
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
// `filtered` says the ranking shows only that tier, which is what a pressed tier button means.
export function markTier(tier, label, filtered) {
  const index = meta.tiers.indexOf(tier);
  for (const button of $('distribution').querySelectorAll('[data-tier]')) {
    const on = +button.dataset.tier === index;
    button.classList.toggle('is-selected', on);
    button.setAttribute('aria-pressed', on && filtered);
    if (on) button.dataset.label = label;
    else delete button.dataset.label;
  }
}

// Draws the chart, the table and the summary in the current language.
export function drawDistribution() {
  const tiers = meta.tiers,
    max = Math.max(1, ...tiers.map(tier => tier.count));
  const step = niceStep(max),
    ceiling = Math.ceil(max / step) * step;

  const grid = [];
  for (let v = step; v <= ceiling; v += step)
    grid.push(el('span', {style: {'--y': v / ceiling}, 'data-value': fmt(v)}));
  $('eq-grid').replaceChildren(...grid);

  const groups = [],
    axis = [];
  for (let first = 0; first < tiers.length; first += SUBTIERS) {
    const level = tiers.slice(first, first + SUBTIERS),
      last = level.at(-1);
    groups.push(
      el(
        'div',
        {class: 'eq-group'},
        ...level.map((tier, k) =>
          el('button', {
            type: 'button',
            class: 'eq-bar',
            disabled: !tier.count,
            'data-tier': first + k,
            'aria-label': t('showTier', {tier: tier.name, players: players(tier.count)}),
            style: {'--h': tier.count / ceiling, '--tier': tier.color},
            onclick: () => pick(tier),
          }),
        ),
      ),
    );
    axis.push(
      el(
        'div',
        {class: 'eq-level'},
        emblem(level[0], 28),
        el('span', {class: 'eq-name', text: levelName(level[0])}),
        el(
          'span',
          {class: 'eq-range'},
          `${level[0].min / 1000}`,
          el('span', {class: 'eq-to', text: isTop(last) ? '+' : `–${last.max / 1000}`}),
        ),
      ),
    );
  }
  $('eq-bars').replaceChildren(...groups);
  $('eq-axis').replaceChildren(...axis);

  $('tiers').replaceChildren(
    ...tiers
      .map((tier, i) =>
        el(
          'tr',
          {style: {'--tier': tier.color}},
          el(
            'th',
            {scope: 'row'},
            el(
              'button',
              {type: 'button', class: 'tier-pick', disabled: !tier.count, 'data-tier': i, onclick: () => pick(tier)},
              el('i', {class: 'swatch'}),
              tier.name,
            ),
          ),
          el('td', {text: fmt(tier.count)}),
          el('td', {text: fmt(tier.cumulative)}),
          el('td', {text: percent(tier.cumulative, meta.total)}),
        ),
      )
      .reverse(),
  );

  $('summary').textContent = `${players(meta.total)} · ${t('updated', {date: dateText(meta.date)})}`;
}

// Sets the panel up once. `onPick(tier)` runs when a tier is chosen, from a bar or from the table.
export function distribution(onPick) {
  pick = onPick;
  const bars = $('eq-bars');
  for (const type of ['pointerover', 'focusin'])
    bars.addEventListener(type, e => {
      const bar = e.target.closest('.eq-bar');
      if (bar) showTip(bar);
    });
  for (const type of ['pointerleave', 'focusout'])
    bars.addEventListener(type, () => {
      $('tip').hidden = true;
    });
  $('bars').onclick = () => showView(true);
  $('numbers').onclick = () => showView(false);
  drawDistribution();
}
