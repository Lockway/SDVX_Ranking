// The standing card shown when a search finds exactly one player.

import {$, el, icon, scrollTo, countUp} from './dom.js';
import {meta} from './data.js';
import {t, tParts} from './i18n.js';
import {fmt, volforce, percent, emblem, teamLogo, newTab} from './parts.js';
import {standing} from './standing.js';

const profileUrl = id =>
  `https://p.eagate.573.jp/game/sdvx/vii/playdata/rival/profile.html?rival_id=${encodeURIComponent(id)}`;

async function copyLink({currentTarget: button}) {
  const label = button.lastChild;
  try {
    await navigator.clipboard.writeText(location.href);
    label.textContent = t('linkCopied');
  } catch {
    label.textContent = t('copyFallback');
  }
  setTimeout(() => {
    label.textContent = t('copyLink');
  }, 2000);
}

// `onClose` runs when the card is dismissed.
export function drawCard(player, onClose) {
  const section = $('result'),
    appearing = section.hidden;
  section.hidden = !player;
  if (!player) {
    section.replaceChildren();
    return;
  }
  const s = standing(player.vf, meta.tiers);
  const vf = el('strong', {class: 'card-vf-value', text: volforce(player.vf)});

  section.replaceChildren(
    el(
      'article',
      {class: appearing ? 'card is-appearing' : 'card', style: {'--tier': s.tier.color}},
      el('div', {class: 'card-emblem'}, emblem(s.tier, 80)),
      el(
        'div',
        {class: 'card-who'},
        el('p', {class: 'card-tier', text: s.tier.name}),
        el('div', {class: 'card-name'}, el('h2', {text: player.name}), player.team ? teamLogo(player.team) : ''),
        el(
          'p',
          {class: 'pid'},
          el('span', {text: player.id}),
          el('span', {}, ...tParts('rankOf', {rank: el('b', {text: fmt(player.rank)}), total: fmt(meta.total)})),
          el('span', {}, el('b', {text: t('top', {percent: percent(player.rank, meta.total)})})),
        ),
      ),
      el('div', {class: 'card-vf'}, el('span', {class: 'sr-only', text: `${t('volforce')} `}), vf),
      el(
        'div',
        {class: 'card-progress'},
        el(
          'div',
          {
            class: 'track',
            role: 'img',
            'aria-label': s.next
              ? t('progress', {percent: `${Math.round(s.progress * 100)}%`, tier: s.tier.name})
              : t('highestTier'),
          },
          el('div', {class: 'fill', style: {'--p': s.progress}}),
        ),
        el(
          'div',
          {class: 'ends'},
          el('span', {text: t('tierFrom', {tier: s.tier.name, vf: volforce(s.tier.min)})}),
          el('span', {
            text: s.next ? t('toNext', {gap: (s.gap / 1000).toFixed(3), tier: s.next.name}) : t('highestTier'),
          }),
        ),
      ),
      el(
        'div',
        {class: 'card-actions'},
        el(
          'button',
          {type: 'button', class: 'ghost', onclick: () => scrollTo($('selected-row') ?? $('ranking'))},
          icon('arrow-down'),
          t('seeInRanking'),
        ),
        el('button', {type: 'button', class: 'ghost', onclick: copyLink}, icon('link'), t('copyLink')),
        el(
          'a',
          {class: 'ghost', href: profileUrl(player.id), target: '_blank', rel: 'noopener noreferrer'},
          icon('external-link'),
          t('profile'),
          newTab(),
        ),
      ),
      el(
        'button',
        {type: 'button', class: 'icon-button card-close', 'aria-label': t('close'), onclick: onClose},
        icon('x'),
      ),
    ),
  );
  countUp(vf, player.vf, volforce);
}
