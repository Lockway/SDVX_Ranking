// The ranking table, search, and the wiring between the panels.

import {$, el, icon, scrollTo, swap} from './dom.js';
import {PAGE, pageCount, meta, loadMeta, getPage, findPlayers, locate} from './data.js';
import {fmt, volforce, tierOf, emblem, teamLogo, playerLink} from './parts.js';
import {drawCard} from './card.js';
import {distribution, markTier} from './distribution.js';
import {league} from './league.js';
import {readState, writeState} from './url.js';

const TITLE = 'Volforce Ranking';

// `matches` is null for the full ranking, otherwise the players found by the search.
let page = 0, matches = null, query = '', generation = 0, focusTier = null;
const single = () => matches?.length === 1 ? matches[0] : null;

function sync(replace) {
  const state = writeState({query, page});
  if (state !== location.search) history[replace ? 'replaceState' : 'pushState'](null, '', location.pathname + state);
}

// The full ranking at page n, optionally flashing the rows of one tier and scrolling to `target`.
function showAll(n, tier = null, target) {
  matches = null; query = ''; $('query').value = ''; document.title = TITLE;
  page = n; focusTier = tier;
  sync();
  return render(target);
}

function goPage(n) {
  if (single()) return showAll(n, null, $('ranking'));   // paging away from one player's neighbourhood returns to the full ranking
  page = n; focusTier = null;
  sync();
  return render($('ranking'));
}

function pager(total, current) {
  const count = pageCount(total), full = $('pagination'), compact = $('pagination-top');
  full.replaceChildren(); compact.replaceChildren();
  if (count < 2) return;
  const first = current === 0, last = current === count - 1;
  const button = (content, n, label, disabled = false) => el('button', {type: 'button', 'aria-label': label, disabled, onclick: () => goPage(n)}, content);
  const prev = () => button(icon('chevron-left'), current - 1, 'Previous page', first), next = () => button(icon('chevron-right'), current + 1, 'Next page', last);
  compact.append(prev(), el('span', {text: `Page ${fmt(current + 1)} of ${fmt(count)}`}), next());
  full.append(button(icon('chevrons-left'), 0, 'First page', first), prev());
  for (let n = Math.max(0, Math.min(current - 2, count - 5)); n < Math.min(count, Math.max(5, current + 3)); n++) {
    const b = button(fmt(n + 1), n, `Page ${n + 1}`);
    if (n === current) b.setAttribute('aria-current', 'page');
    full.append(b);
  }
  full.append(next(), button(icon('chevrons-right'), count - 1, 'Last page', last));
}

function row(r, highlight) {
  const tier = tierOf(r.vf);
  const tr = el('tr', {style: {'--tier': tier.color}},
    el('td', {class: 'rank', text: fmt(r.rank)}),
    el('td', {class: 'player'}, playerLink(r.id, r.name), el('span', {class: 'pid', text: r.id, 'aria-hidden': 'true'})),
    el('td', {class: 'id', text: r.id}),
    el('td', {class: 'bpl'}, r.team ? teamLogo(r.team) : ''),
    el('td', {class: 'vf'}, emblem(tier, 24), el('span', {text: volforce(r.vf)})),
  );
  if (r.rank <= 3) tr.classList.add('podium', `p${r.rank}`);
  if (r.id === highlight) { tr.classList.add('is-selected'); tr.id = 'selected-row'; }
  if (tier === meta.tiers[focusTier]) tr.classList.add('in-tier');
  return tr;
}

function statusText(rows, player, total) {
  if (!rows.length) return query ? `“${query}”` : '';
  const from = rows[0].rank, to = rows.at(-1).rank;
  const ranks = from === to ? `rank ${fmt(from)}` : `ranks ${fmt(from)}–${fmt(to)}`;
  if (player) return `Around ${player.name} · ${ranks}`;
  if (matches === null) return `All players · ${ranks} of ${fmt(total)}`;
  const slice = total > PAGE ? ` · ${fmt(page * PAGE + 1)}–${fmt(Math.min((page + 1) * PAGE, total))}` : '';
  return `“${query}” · ${fmt(total)} players${slice}`;
}

// Draws the current state; `target` is brought into view along with it.
async function render(target) {
  const token = ++generation;
  const player = single();
  const total = matches === null ? meta.total : matches.length;
  $('status').textContent = 'Loading…';
  try {
    let rows, shown = page;
    if (player) ({rows, n: shown} = await locate(player));
    else if (matches === null) rows = total ? await getPage(page) : [];
    else rows = matches.slice(page * PAGE, page * PAGE + PAGE);
    if (token !== generation) return;

    swap(() => {
      $('rows').replaceChildren(...rows.map(r => row(r, player?.id)));
      drawCard(player);
      markTier(player ? meta.tiers.indexOf(tierOf(player.vf)) : -1, player?.name);
      $('empty').hidden = total !== 0;
      $('reset').hidden = !query;
      $('status').textContent = statusText(rows, player, total);
      pager(player ? meta.total : total, shown);
    }, target);
  } catch (e) {
    if (token === generation) $('status').textContent = e.message;
  }
}

// Runs the search in the box, or the one in `restore` ({query, page} from the address bar).
async function search(event, restore) {
  event?.preventDefault();
  const token = ++generation;
  query = restore ? restore.query : $('query').value.trim().toUpperCase();
  if (restore) $('query').value = query;
  page = 0; focusTier = null;
  if (!restore) sync();
  document.title = query ? `${query} · ${TITLE}` : TITLE;
  matches = null;
  if (query) {
    $('status').textContent = 'Searching…';
    try {
      const found = await findPlayers(query);
      if (token !== generation) return;
      matches = found;
    } catch (e) {
      if (token === generation) $('status').textContent = e.message;
      return;
    }
  }
  if (restore) {
    page = Math.max(0, Math.min(restore.page, pageCount(matches?.length ?? meta.total) - 1));
    sync(true);
  }
  await render(event && (single() ? $('result') : $('ranking')));
}

// Dark unless the visitor chose light; index.html applies a saved choice before the first paint.
function themeButton() {
  const root = document.documentElement, button = $('theme');
  const other = () => root.dataset.theme === 'light' ? 'dark' : 'light';
  const label = () => {
    button.replaceChildren(icon(other() === 'light' ? 'sun' : 'moon'));
    button.setAttribute('aria-label', `Switch to ${other()} theme`);
  };
  button.onclick = () => {
    const theme = other();
    swap(() => { root.dataset.theme = theme; label(); });
    try { localStorage.setItem('theme', theme); } catch { /* private mode: the choice lasts for this visit */ }
  };
  label();
}

// Getting around a long page: mark the section in view on the tab bar, and offer a way back up.
function navigation() {
  const tabs = [...document.querySelectorAll('.tabbar a')];
  const spy = new IntersectionObserver(entries => {
    for (const {isIntersecting, target} of entries) {
      if (isIntersecting) for (const tab of tabs) tab.toggleAttribute('aria-current', tab.hash === `#${target.dataset.tab ?? target.id}`);
    }
  }, {rootMargin: '-45% 0px -50% 0px'});
  for (const section of document.querySelectorAll('.main-col, #distribution, #league')) spy.observe(section);
  const side = document.querySelector('.side-col');
  new ResizeObserver(([{contentRect}]) => side.style.setProperty('--side-h', `${contentRect.height}px`)).observe(side);
  addEventListener('scroll', () => { $('to-top').hidden = scrollY < 900; }, {passive: true});
  $('to-top').onclick = () => scrollTo(document.documentElement);
}

themeButton();
try {
  await loadMeta();
  distribution(index => {
    const t = meta.tiers[index];
    showAll(Math.floor((t.cumulative - t.count) / PAGE), index, $('ranking'));
  });
  league();
  navigation();
  $('search-form').addEventListener('submit', search);
  $('reset').onclick = () => showAll(0);
  // Player links open the standing card in place; modified clicks keep their browser behaviour.
  document.addEventListener('click', e => {
    const link = e.target.closest('a[data-player]');
    if (!link || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    $('query').value = link.dataset.player;
    search(e);
  });
  addEventListener('keydown', e => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
    e.preventDefault();
    $('query').select();
  });
  const restore = () => search(null, readState(location.search));
  addEventListener('popstate', restore);
  restore();
} catch (e) {
  $('status').textContent = e.message;
}
