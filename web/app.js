// The ranking table, search, and the wiring between the panels.

import {$, el, icon, scrollTo, swap} from './dom.js';
import {PAGE, pageCount, meta, loadMeta, getRows, findPlayers, locate} from './data.js';
import {LANGUAGES, lang, t, useLanguage, savedLanguage, saveLanguage, translatePage} from './i18n.js';
import {fmt, volforce, players, tierOf, tierSlug, emblem, teamLogo, playerLink} from './parts.js';
import {drawCard} from './card.js';
import {distribution, drawDistribution, markTier} from './distribution.js';
import {league} from './league.js';
import {picker} from './picker.js';
import {readState, writeState} from './url.js';

const SEP = ' · ';

// One of three views: a search (`matches` holds what it found), one tier (`tier`, an entry of meta.tiers), or the full
// ranking. `marked` is the position (0 is rank 1) that "Go to rank" asked for, highlighted in the full ranking.
// `applied` is the address-bar state on screen, so a jump to #distribution, which changes only the hash, redraws nothing.
let page = 0,
  matches = null,
  query = '',
  tier = null,
  marked = null,
  generation = 0,
  applied = null,
  failed = false;
const single = () => (matches?.length === 1 ? matches[0] : null);
const title = () => [query || tier?.name, t('siteName')].filter(Boolean).join(SEP);

function sync(replace) {
  applied = writeState({query, tier: tier && tierSlug(tier), page});
  if (applied !== location.search)
    history[replace ? 'replaceState' : 'pushState'](null, '', location.pathname + applied);
}

// Page n of the full ranking, or of one tier, brought into view at `target`.
function show(n, {only = null, target, mark = null} = {}) {
  matches = null;
  query = '';
  $('query').value = '';
  tier = only;
  page = n;
  marked = mark;
  document.title = title();
  sync();
  return render(target);
}

function goPage(n) {
  if (single()) return show(n, {target: $('ranking')}); // paging away from one player's neighbourhood returns to the full ranking
  page = n;
  marked = null;
  sync();
  return render($('ranking'));
}

// Rank r is the r-th row, since tied players share the rank of the first of them.
function goRank(event) {
  event.preventDefault();
  const rank = Math.min(meta.total, Math.max(1, Math.trunc(event.target.elements.rank.valueAsNumber)));
  if (rank) show(Math.floor((rank - 1) / PAGE), {mark: rank - 1, target: () => $('selected-row')});
}

function pager(total, current, jumps) {
  const count = pageCount(total),
    full = $('pagination'),
    compact = $('pagination-top');
  full.replaceChildren();
  compact.replaceChildren();
  if (count < 2) return;
  const first = current === 0,
    last = current === count - 1;
  const button = (content, n, label, disabled = false) =>
    el('button', {type: 'button', 'aria-label': label, disabled, onclick: () => goPage(n)}, content);
  const prev = () => button(icon('chevron-left'), current - 1, t('previousPage'), first),
    next = () => button(icon('chevron-right'), current + 1, t('nextPage'), last);
  compact.append(prev(), el('span', {text: t('pageOf', {n: fmt(current + 1), total: fmt(count)})}), next());
  full.append(button(icon('chevrons-left'), 0, t('firstPage'), first), prev());
  for (let n = Math.max(0, Math.min(current - 2, count - 5)); n < Math.min(count, Math.max(5, current + 3)); n++) {
    const b = button(fmt(n + 1), n, t('pageN', {n: fmt(n + 1)}));
    if (n === current) b.setAttribute('aria-current', 'page');
    full.append(b);
  }
  full.append(next(), button(icon('chevrons-right'), count - 1, t('lastPage'), last));
  if (jumps)
    full.append(
      el(
        'form',
        {class: 'jump', onsubmit: goRank},
        el(
          'label',
          {},
          t('goToRank'),
          el('input', {
            name: 'rank',
            type: 'number',
            min: 1,
            max: meta.total,
            step: 1,
            required: true,
            inputMode: 'numeric',
            autocomplete: 'off',
          }),
        ),
        el('button', {type: 'submit', class: 'ghost', text: t('go')}),
      ),
    );
}

// Where keyboard focus goes when a redraw removes or hides the control that started it.
function focusAfter(node) {
  if (node?.closest('.jump')) return () => $('selected-row')?.querySelector('a');
  const nav = node?.closest('.pager');
  if (nav) {
    const label = CSS.escape(node.getAttribute('aria-label') ?? '');
    return () =>
      nav.querySelector(`button[aria-label="${label}"]:not(:disabled)`) ?? nav.querySelector('[aria-current]');
  }
  if (node?.matches('#reset, .card-close')) return () => $('ranking-heading');
  return null;
}

function row(r, highlight) {
  const level = tierOf(r.vf);
  const tr = el(
    'tr',
    {style: {'--tier': level.color}},
    el('td', {class: 'rank', text: fmt(r.rank)}),
    el(
      'td',
      {class: 'player'},
      playerLink(r.id, r.name),
      el('span', {class: 'pid', text: r.id, 'aria-hidden': 'true'}),
    ),
    el('td', {class: 'id', text: r.id}),
    el('td', {class: 'bpl'}, r.team ? teamLogo(r.team) : ''),
    el('td', {class: 'vf'}, emblem(level, 24), el('span', {text: volforce(r.vf)})),
  );
  if (r.rank <= 3) tr.classList.add('podium', `p${r.rank}`);
  if (r.id === highlight) {
    tr.classList.add('is-selected');
    tr.id = 'selected-row';
  }
  return tr;
}

function statusText(rows, player, total) {
  if (!rows.length) return query ? t('quoted', {text: query}) : '';
  const from = rows[0].rank,
    to = rows.at(-1).rank;
  const ranks = from === to ? t('oneRank', {rank: fmt(from)}) : t('rankRange', {from: fmt(from), to: fmt(to)});
  if (player) return [t('around', {name: player.name}), ranks].join(SEP);
  if (!matches) return [tier?.name, players(total), ranks].filter(Boolean).join(SEP);
  const slice = total > PAGE ? `${fmt(page * PAGE + 1)}–${fmt(Math.min((page + 1) * PAGE, total))}` : '';
  return [t('quoted', {text: query}), players(total), slice].filter(Boolean).join(SEP);
}

// Draws the current view. `target` (a node, or a function that finds one in the new view) is brought into view.
async function render(target) {
  const token = ++generation;
  const player = single(),
    was = document.activeElement,
    refocus = focusAfter(was);
  const total = matches ? matches.length : tier ? tier.count : meta.total;
  $('status').textContent = t('loading');
  try {
    let rows,
      shown = page;
    if (player) ({rows, n: shown} = await locate(player));
    else if (matches) rows = matches.slice(page * PAGE, page * PAGE + PAGE);
    else
      rows = await getRows(
        (tier ? tier.cumulative - tier.count : 0) + page * PAGE,
        Math.min(PAGE, total - page * PAGE),
      );
    if (token !== generation) return;
    const highlight = player?.id ?? (marked === null ? null : rows[marked - page * PAGE]?.id);

    swap(() => {
      $('rows').replaceChildren(...rows.map(r => row(r, highlight)));
      drawCard(player, () => show(shown)); // closing keeps the ranking where it is
      markTier(player ? tierOf(player.vf) : tier, player?.name ?? tier?.name, !player);
      $('empty').hidden = total !== 0;
      $('reset').hidden = !query && !tier;
      $('status').textContent = statusText(rows, player, total);
      pager(player ? meta.total : total, shown, !tier && (!matches || player));
      if (refocus && (!was.isConnected || was.hidden)) refocus()?.focus({preventScroll: true});
    }, target);
  } catch (e) {
    if (token === generation) $('status').textContent = e.message;
  }
}

// Runs the search in the box, or restores the view in `restore` ({query, tier, page} from the address bar).
// The view changes only once the search has an answer, so a page turn or a redraw meanwhile still shows a whole view.
async function search(event, restore) {
  event?.preventDefault();
  const token = ++generation;
  const nextQuery = restore ? restore.query : $('query').value.trim().toUpperCase();
  const nextTier = restore && !nextQuery ? (meta.tiers.find(each => tierSlug(each) === restore.tier) ?? null) : null;
  let found = null;
  if (nextQuery) {
    $('status').textContent = t('searching');
    try {
      found = await findPlayers(nextQuery);
    } catch (e) {
      if (token === generation) $('status').textContent = e.message;
      return;
    }
    if (token !== generation) return;
  }
  query = nextQuery;
  tier = nextTier;
  matches = found;
  marked = null;
  page = restore ? Math.max(0, Math.min(restore.page, pageCount(matches?.length ?? tier?.count ?? meta.total) - 1)) : 0;
  $('query').value = query;
  document.title = title();
  sync(Boolean(restore));
  await render(event && (single() ? $('result') : $('ranking')));
}

// Dark unless the visitor chose light; index.html applies a saved choice before the first paint.
const root = document.documentElement;
const otherTheme = () => (root.dataset.theme === 'light' ? 'dark' : 'light');
function themeLabel() {
  const button = $('theme');
  button.replaceChildren(icon(otherTheme() === 'light' ? 'sun' : 'moon'));
  button.setAttribute('aria-label', t(otherTheme() === 'light' ? 'themeLight' : 'themeDark'));
}

function themeButton() {
  $('theme').onclick = () => {
    const theme = otherTheme();
    swap(() => {
      root.dataset.theme = theme;
      themeLabel();
    });
    try {
      localStorage.setItem('theme', theme);
    } catch {
      /* private mode: the choice lasts for this visit */
    }
  };
  themeLabel();
}

// Puts every piece of text into the current language. Player names, IDs and tier names stay as they are.
function relabel() {
  translatePage();
  themeLabel();
  document.title = title();
  if (!meta) {
    if (failed) $('status').textContent = t('loadError');
    return;
  }
  drawDistribution();
  league();
  render();
}

// The language menu lists each language under its own name; the choice is kept in this browser.
function languageMenu() {
  const choices = Object.entries(LANGUAGES).map(([value, text]) => ({value, text, lang: value}));
  const mark = picker($('language'), choices, async code => {
    if (!(await useLanguage(code).catch(() => false))) return; // replaced by a later choice, or the catalog failed to load
    saveLanguage(code);
    mark(code);
    relabel();
  });
  mark(lang);
}

// Getting around a long page: mark the section in view on the tab bar, and offer a way back up.
function navigation() {
  const tabs = [...document.querySelectorAll('.tabbar a')];
  const spy = new IntersectionObserver(
    entries => {
      for (const {isIntersecting, target} of entries) {
        if (isIntersecting)
          for (const tab of tabs)
            tab.toggleAttribute('aria-current', tab.hash === `#${target.dataset.tab ?? target.id}`);
      }
    },
    {rootMargin: '-45% 0px -50% 0px'},
  );
  for (const section of document.querySelectorAll('.main-col, #distribution, #league')) spy.observe(section);
  const side = document.querySelector('.side-col');
  new ResizeObserver(([{contentRect}]) => side.style.setProperty('--side-h', `${contentRect.height}px`)).observe(side);
  addEventListener(
    'scroll',
    () => {
      $('to-top').hidden = scrollY < 900;
    },
    {passive: true},
  );
  $('to-top').onclick = () => scrollTo(document.documentElement);
}

themeButton();
try {
  const loading = loadMeta();
  loading.catch(() => {
    /* reported by the await below */
  });
  await useLanguage(savedLanguage()).catch(() => {
    /* the catalog failed to load: stay in English */
  });
  translatePage();
  themeLabel();
  root.classList.remove('translating'); // index.html hides the untranslated page until now
  languageMenu();
  await loading;
  // Choosing a tier shows only its players; choosing it again goes back to everyone.
  distribution(picked => show(0, {only: picked === tier ? null : picked, target: $('ranking')}));
  league();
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
    if (
      e.key !== '/' ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)
    )
      return;
    e.preventDefault();
    $('query').select();
  });
  const restore = () => search(null, readState(location.search));
  addEventListener('popstate', () => {
    if (location.search !== applied) restore();
  });
  restore();
} catch (e) {
  failed = true;
  root.classList.remove('translating');
  $('status').textContent = e.message;
}
