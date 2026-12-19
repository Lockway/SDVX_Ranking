// DOM helpers shared by every part of the page.

export const $ = id => document.getElementById(id);
export const calm = matchMedia('(prefers-reduced-motion: reduce)');

// el('td', {class: 'rank', text: '1'}, child, …). `style` takes custom properties; `onclick` and other
// element properties are assigned, anything else becomes an attribute.
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'style') for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

// An icon from icons.svg, sized by the surrounding text.
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<use href="./icons.svg#${name}"/>`;
  return svg;
}

export function scrollTo(node) {
  node.scrollIntoView({behavior: calm.matches ? 'auto' : 'smooth', block: 'start'});
}

// Makes a DOM change and brings `target`, if given, into view: a node, or a function that finds it once the change is made. Where the browser supports view transitions the old
// page cross-fades into the new one, already scrolled; elsewhere the change is immediate and the scroll is smooth.
export function swap(change, target) {
  const find = () => (typeof target === 'function' ? target() : target);
  if (calm.matches || !document.startViewTransition) {
    change();
    const node = find();
    if (node) scrollTo(node);
  } else
    document
      .startViewTransition(() => {
        change();
        find()?.scrollIntoView({behavior: 'instant'});
      })
      .ready.catch(() => {}); // a newer change may cut this fade short; the change itself still happens
}

// Counts a number up to `to`, writing format(value) into the node.
export function countUp(node, to, format, duration = 700) {
  if (calm.matches) {
    node.textContent = format(to);
    return;
  }
  const start = performance.now();
  const tick = now => {
    const t = Math.min(1, (now - start) / duration);
    node.textContent = format(to * (1 - (1 - t) ** 4));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
