// Number formats and the small pieces every panel shows the same way.

import {el} from './dom.js';
import {meta} from './data.js';
import {lang, t} from './i18n.js';
import {tierIndex} from './standing.js';
import {writeState} from './url.js';

export const fmt = n => n.toLocaleString(lang);
export const volforce = vf => (vf / 1000).toFixed(3).padStart(6, '0');
// A share of all players. Never rounds down to zero: someone is always in it.
export const percent = (part, whole) => `${Math.max(0.01, (part / whole) * 100).toFixed(2)}%`;
export const players = count => t('players', {count, n: fmt(count)});
// A data date such as 2026-12-10, written the local way. It is a calendar date, so no time zone may shift it.
export const dateText = iso =>
  new Intl.DateTimeFormat(lang, {dateStyle: 'medium', timeZone: 'UTC'}).format(new Date(`${iso}T00:00:00Z`));

export const tierOf = vf => meta.tiers[tierIndex(vf, meta.tiers)];
export const levelName = tier => tier.name.replace(/ \d+$/, '');
export const tierSlug = tier => tier.name.toLowerCase().replace(/\s+/g, '-'); // 'Eldora 1' -> 'eldora-1', as used in the address bar

export function emblem(tier, size) {
  return el('img', {
    class: 'emblem',
    src: `./img/thumb/volforce/${tier.icon.replace('.png', '.webp')}`,
    alt: levelName(tier),
    width: size,
    height: size,
    loading: 'lazy',
  });
}

export function teamLogo(team) {
  return el(
    'span',
    {class: 'plate'},
    el('img', {src: `./img/thumb/bpl/${team}.webp`, alt: t('teamLogo', {team}), loading: 'lazy'}),
  );
}

// Screen-reader note for links that open a new tab.
export const newTab = () => el('span', {class: 'sr-only', text: ` ${t('newTab')}`});

// Opens the player's standing card in place (app.js handles the click); still a normal link in a new tab.
export function playerLink(id, name) {
  return el('a', {class: 'player-link', href: `./${writeState({query: id, page: 0})}`, text: name, 'data-player': id});
}
