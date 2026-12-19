// "This is me" and rivals: the pin buttons, and the panel that lists the pinned players by rank.

import {$, el, icon, swap} from './dom.js';
import {findPlayers} from './data.js';
import {fmt, volforce, tierOf, emblem, playerLink} from './parts.js';
import {MAX_RIVALS, loadSaved, storeSaved, toggleMe, toggleRival} from './saved.js';

let saved = loadSaved(), drawing = 0;
const roleOf = id => saved.me === id ? 'me' : saved.rivals.includes(id) ? 'rival' : null;

// A pin toggle shows whether its player holds that role; the rival toggle is off limits once the list is full.
function reflect(button) {
  const {pin, id} = button.dataset, on = roleOf(id) === pin;
  button.setAttribute('aria-pressed', on);
  button.disabled = pin === 'rival' && !on && saved.rivals.length >= MAX_RIVALS;
  if (pin === 'rival') button.title = button.disabled ? `You can pin up to ${MAX_RIVALS} rivals` : '';
}

// The two toggles for a player's card.
export function pinButtons(id) {
  return [['me', 'user', 'This is me'], ['rival', 'swords', 'Rival']].map(([pin, name, text]) => {
    const button = el('button', {type: 'button', class: 'ghost', 'data-pin': pin, 'data-id': id, 'aria-pressed': 'false'}, icon(name), text);
    reflect(button);
    return button;
  });
}

// How far a pinned player's Volforce is from yours.
function gap(player, me) {
  if (!me || player === me) return '';
  const d = player.vf - me.vf;
  return d ? `${(Math.abs(d) / 1000).toFixed(3)} ${d > 0 ? 'ahead' : 'behind'}` : 'level';
}

function row(player, me) {
  const pin = roleOf(player.id);
  const unpin = el('button', {type: 'button', class: 'icon-button', 'data-pin': pin, 'data-id': player.id, 'aria-label': `Unpin ${player.name ?? player.id}`}, icon('x'));
  if (!player.name) {   // pinned earlier, but not in the current ranking
    return el('li', {class: 'pin'}, el('span', {class: 'rank', text: '—'}), el('span', {class: 'pin-name', text: player.id}), el('span', {class: 'pin-gap', text: 'Not in this update'}), el('span'), unpin);
  }
  const tier = tierOf(player.vf);
  return el('li', {class: pin === 'me' ? 'pin is-me' : 'pin', style: {'--tier': tier.color}},
    el('span', {class: 'rank', text: `#${fmt(player.rank)}`}),
    el('span', {class: 'pin-name'}, playerLink(player.id, player.name), pin === 'me' ? el('span', {class: 'tag', text: 'You'}) : ''),
    el('span', {class: 'pin-gap', text: gap(player, me)}),
    el('span', {class: 'vf'}, emblem(tier, 24), volforce(player.vf)),
    unpin,
  );
}

// Looks up the pinned players in the current ranking and lists them best first.
export async function drawPinned() {
  const token = ++drawing, ids = [saved.me, ...saved.rivals].filter(Boolean);
  const players = await Promise.all(ids.map(id => findPlayers(id).then(found => found[0] ?? {id}, () => ({id}))));
  if (token !== drawing) return;
  players.sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
  const me = players.find(p => p.id === saved.me && p.name);
  swap(() => {
    $('pinned-list').replaceChildren(...players.map(p => row(p, me)));
    $('pinned').hidden = !players.length;
  });
}

// Any pin toggle or unpin button on the page changes the saved list.
document.addEventListener('click', e => {
  const button = e.target.closest('[data-pin]');
  if (!button) return;
  saved = (button.dataset.pin === 'me' ? toggleMe : toggleRival)(saved, button.dataset.id);
  storeSaved(saved);
  document.querySelectorAll('[data-pin][aria-pressed]').forEach(reflect);
  drawPinned();
});
