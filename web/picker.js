// A button that opens a short menu of choices, one of them current: the language menu. The menu is a popover, so the
// browser closes it on Escape or a click elsewhere and puts focus back on the button.
//
// Markup: <div class="picker"><button popovertarget="ID" aria-haspopup="menu">…<span class="picker-value"></span>…</button>
//         <div id="ID" popover role="menu"></div></div>

import {el, icon} from './dom.js';

// `choices` are {value, text, lang}; `onPick(value)` runs when one is chosen. Returns a function that marks the current value.
export function picker(root, choices, onPick) {
  const button = root.querySelector('button'),
    list = root.querySelector('[popover]'),
    shown = root.querySelector('.picker-value');
  const close = () => {
    if (list.matches(':popover-open')) list.hidePopover();
  };
  const items = choices.map(({value, text, lang}) =>
    el(
      'button',
      {
        type: 'button',
        role: 'menuitemradio',
        lang,
        'data-value': value,
        onclick: () => {
          close();
          onPick(value);
        },
      },
      el('span', {text}),
      icon('check'),
    ),
  );
  list.replaceChildren(...items);

  // Opens under the button, right edges aligned, with the current choice focused.
  list.addEventListener('toggle', e => {
    const open = e.newState === 'open';
    button.setAttribute('aria-expanded', open);
    if (!open) return;
    const r = button.getBoundingClientRect();
    list.style.top = `${r.bottom + 6}px`;
    list.style.right = `${document.documentElement.clientWidth - r.right}px`;
    items.find(item => item.getAttribute('aria-checked') === 'true')?.focus();
  });
  button.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      list.showPopover();
    }
  });
  list.addEventListener('keydown', e => {
    if (e.key === 'Tab') return close(); // focus returns to the button, then moves on from there
    const at = items.indexOf(document.activeElement);
    const to = {ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1}[e.key];
    if (to === undefined) return;
    e.preventDefault();
    items.at(to % items.length).focus();
  });

  return value => {
    for (const item of items) item.setAttribute('aria-checked', item.dataset.value === value);
    shown.textContent = choices.find(choice => choice.value === value)?.text ?? '';
  };
}
