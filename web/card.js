// The standing card shown when a search finds exactly one player.

import {$, el, icon, scrollTo, countUp} from './dom.js';
import {meta} from './data.js';
import {fmt, volforce, percent, emblem, teamLogo} from './parts.js';
import {pinButtons} from './pinned.js';
import {standing} from './standing.js';

const profileUrl = id => `https://p.eagate.573.jp/game/sdvx/vii/playdata/rival/profile.html?rival_id=${encodeURIComponent(id)}`;

async function copyLink({currentTarget: button}) {
  const label = button.lastChild;
  try { await navigator.clipboard.writeText(location.href); label.textContent = 'Link copied'; }
  catch { label.textContent = 'Copy the address bar'; }
  setTimeout(() => { label.textContent = 'Copy link'; }, 2000);
}

// `onClose` runs when the card is dismissed.
export function drawCard(player, onClose) {
  const section = $('result'), appearing = section.hidden;
  section.hidden = !player;
  if (!player) { section.replaceChildren(); return; }
  const s = standing(player.vf, meta.tiers);
  const vf = el('strong', {class: 'card-vf-value', text: volforce(player.vf)});

  section.replaceChildren(el('article', {class: appearing ? 'card is-appearing' : 'card', style: {'--tier': s.tier.color}},
    el('div', {class: 'card-emblem'}, emblem(s.tier, 80)),
    el('div', {class: 'card-who'},
      el('p', {class: 'card-tier', text: s.tier.name}),
      el('div', {class: 'card-name'}, el('h2', {text: player.name}), player.team ? teamLogo(player.team) : ''),
      el('p', {class: 'pid'},
        el('span', {text: player.id}),
        el('span', {}, 'Rank ', el('b', {text: `#${fmt(player.rank)}`}), ` of ${fmt(meta.total)}`),
        el('span', {}, el('b', {text: `Top ${percent(player.rank, meta.total)}`})),
      ),
    ),
    el('div', {class: 'card-vf'}, el('span', {class: 'sr-only', text: 'Volforce '}), vf),
    el('div', {class: 'card-progress'},
      el('div', {class: 'track', role: 'img', 'aria-label': `${Math.round(s.progress * 100)}% of the way through ${s.tier.name}`},
        el('div', {class: 'fill', style: {'--p': s.progress}})),
      el('div', {class: 'ends'},
        el('span', {text: `${s.tier.name} from ${volforce(s.tier.min)}`}),
        el('span', {text: s.next ? `+${(s.gap / 1000).toFixed(3)} to ${s.next.name}` : 'Highest tier'}),
      ),
    ),
    el('div', {class: 'card-actions'},
      ...pinButtons(player.id),
      el('button', {type: 'button', class: 'ghost', onclick: () => scrollTo($('selected-row') ?? $('ranking'))}, icon('arrow-down'), 'See in ranking'),
      el('button', {type: 'button', class: 'ghost', onclick: copyLink}, icon('link'), 'Copy link'),
      el('a', {class: 'ghost', href: profileUrl(player.id), target: '_blank', rel: 'noopener noreferrer'},
        icon('external-link'), 'e-amusement profile', el('span', {class: 'sr-only', text: ' (opens in a new tab)'})),
    ),
    el('button', {type: 'button', class: 'icon-button card-close', 'aria-label': 'Close', onclick: onClose}, icon('x')),
  ));
  countUp(vf, player.vf, volforce);
}
