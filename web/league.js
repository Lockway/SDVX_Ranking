// BEMANI PRO LEAGUE teams and their players. One team is open at a time, which keeps the panel short.

import {$, el, icon} from './dom.js';
import {getLeague} from './data.js';
import {t} from './i18n.js';
import {fmt, volforce, tierOf, teamLogo, playerLink} from './parts.js';

function member(m) {
  if (!m.name)
    return el(
      'li',
      {class: 'unranked'},
      el('span', {class: 'rank', text: '—'}),
      el('span', {text: m.id}),
      el('span', {class: 'vf', text: '—'}),
    );
  return el(
    'li',
    {style: {'--tier': tierOf(m.vf).color}},
    el('span', {class: 'rank', text: `#${fmt(m.rank)}`}),
    playerLink(m.id, m.name),
    el('span', {class: 'vf', text: volforce(m.vf)}),
  );
}

let teams; // league.json, read once

// Draws the teams in the current language, keeping open the one that was open.
export async function league() {
  const box = $('league-cards'),
    open = box.querySelector('details[open]')?.dataset.team;
  try {
    teams ??= await getLeague();
    box.replaceChildren(
      ...teams.map(team =>
        el(
          'details',
          {class: 'team', name: 'team', 'data-team': team.team, open: team.team === open},
          el(
            'summary',
            {},
            teamLogo(team.team),
            el(
              'div',
              {class: 'team-avg'},
              el('span', {class: 'label', text: t('average')}),
              el('strong', {text: team.average === null ? '—' : volforce(team.average)}),
            ),
            icon('chevron-down'),
          ),
          el('ol', {}, ...team.members.map(member)),
        ),
      ),
    );
  } catch (e) {
    box.replaceChildren(el('p', {id: 'league-error', text: e.message}));
  }
}
