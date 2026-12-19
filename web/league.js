// BEMANI PRO LEAGUE teams and their players. One team is open at a time, which keeps the panel short.

import {$, el, icon} from './dom.js';
import {getLeague} from './data.js';
import {fmt, volforce, tierOf, teamLogo, playerLink} from './parts.js';

function member(m) {
  if (!m.name) return el('li', {class: 'unranked'}, el('span', {class: 'rank', text: '—'}), el('span', {text: m.id}), el('span', {class: 'vf', text: '—'}));
  return el('li', {style: {'--tier': tierOf(m.vf).color}},
    el('span', {class: 'rank', text: `#${fmt(m.rank)}`}),
    playerLink(m.id, m.name),
    el('span', {class: 'vf', text: volforce(m.vf)}),
  );
}

export async function league() {
  try {
    const teams = await getLeague();
    $('league-cards').replaceChildren(...teams.map(t => el('details', {class: 'team', name: 'team'},
      el('summary', {},
        teamLogo(t.team),
        el('div', {class: 'team-avg'}, el('span', {class: 'label', text: 'Average'}), el('strong', {text: t.average === null ? '—' : volforce(t.average)})),
        icon('chevron-down'),
      ),
      el('ol', {}, ...t.members.map(member)),
    )));
  } catch (e) {
    $('league-cards').replaceChildren(el('p', {id: 'league-error', text: e.message}));
  }
}
