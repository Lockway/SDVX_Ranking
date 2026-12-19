// The ranking table, search, and the wiring between the panels.

import {$, el, icon, scrollTo, swap} from './dom.js';
import {PAGE, pageCount, meta, loadMeta, getRows, findPlayers, locate} from './data.js';
import {fmt, volforce, tierOf, tierSlug, emblem, teamLogo, playerLink} from './parts.js';
import {drawCard} from './card.js';
import {distribution, markTier} from './distribution.js';
import {league} from './league.js';
import {drawPinned} from './pinned.js';
import {readState, writeState} from './url.js';

const TITLE = 'Volforce Ranking';

// One of three views: a search (`matches` holds what it found), one tier (`tier`, an entry of meta.tiers), or the full ranking.
let page = 0, matches = null, query = '', tier = null, generation = 0;
const single = () => matches?.length === 1 ? matches[0] : null;
const title = () => [query || tier?.name, TITLE].filter(Boolean).join(' · ');

function sync(replace) {
  const state = writeState({query, tier: tier && tierSlug(tier), page});
  if (state !== location.search) history[replace ? 'replaceState' : 'pushState'](null, '', location.pathname + state);
}

// Page n of the full ranking, or of one tier when `only` is given, scrolled to `target`.
function show(n, only = null, target) {
  matches = null; query = ''; $('query').value = '';
  tier = only; page = n;
  document.title = title();
  sync();
  return render(target);
}

function goPage(n) {
  if (single()) return show(n, null, $('ranking'));   // paging away from one player's neighbourhood returns to the full ranking
  page = n;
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
  return tr;
}

function statusText(rows, player, total) {
  if (!rows.length) return query ? `“${query}”` : '';
  const from = rows[0].rank, to = rows.at(-1).rank;
  const ranks = from === to ? `rank ${fmt(from)}` : `ranks ${fmt(from)}–${fmt(to)}`;
  if (player) return `Around ${player.name} · ${ranks}`;
  if (!matches) return `${tier ? `${tier.name} · ` : ''}${fmt(total)} players · ${ranks}`;
  const slice = total > PAGE ? ` · ${fmt(page * PAGE + 1)}–${fmt(Math.min((page + 1) * PAGE, total))}` : '';
  return `“${query}” · ${fmt(total)} players${slice}`;
}

// Draws the current view; `target` is brought into view along with it.
async function render(target) {
  const token = ++generation;
  const player = single();
  const total = matches ? matches.length : tier ? tier.count : meta.total;
  $('status').textContent = 'Loading…';
  try {
    let rows, shown = page;
    if (player) ({rows, n: shown} = await locate(player));
    else if (matches) rows = matches.slice(page * PAGE, page * PAGE + PAGE);
    else rows = await getRows((tier ? tier.cumulative - tier.count : 0) + page * PAGE, Math.min(PAGE, total - page * PAGE));
    if (token !== generation) return;

    swap(() => {
      $('rows').replaceChildren(...rows.map(r => row(r, player?.id)));
      drawCard(player, () => show(shown));   // closing keeps the ranking where it is
      markTier(player ? tierOf(player.vf) : tier, player?.name ?? tier?.name);
      $('empty').hidden = total !== 0;
      $('reset').hidden = !query && !tier;
      $('status').textContent = statusText(rows, player, total);
      pager(player ? meta.total : total, shown);
    }, target);
  } catch (e) {
    if (token === generation) $('status').textContent = e.message;
  }
}

// Runs the search in the box, or restores the view in `restore` ({query, tier, page} from the address bar).
async function search(event, restore) {
  event?.preventDefault();
  const token = ++generation;
  query = restore ? restore.query : $('query').value.trim().toUpperCase();
  if (restore) $('query').value = query;
  tier = restore && !query ? meta.tiers.find(t => tierSlug(t) === restore.tier) ?? null : null;
  page = 0;
  if (!restore) sync();
  document.title = title();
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
    page = Math.max(0, Math.min(restore.page, pageCount(matches?.length ?? tier?.count ?? meta.total) - 1));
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
  // Choosing a tier shows only its players; choosing it again goes back to everyone.
  distribution(picked => show(0, picked === tier ? null : picked, $('ranking')));
  league();
  drawPinned();
  navigation();
  $('search-form').addEventListener('submit', search);
  $('reset').onclick = () => show(0);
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
