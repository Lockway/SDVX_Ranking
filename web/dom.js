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

export function scrollTo(node) {
  node.scrollIntoView({behavior: calm.matches ? 'auto' : 'smooth', block: 'start'});
}

// Counts a number up to `to`, writing format(value) into the node.
export function countUp(node, to, format, duration = 700) {
  if (calm.matches) { node.textContent = format(to); return; }
  const start = performance.now();
  const tick = now => {
    const t = Math.min(1, (now - start) / duration);
    node.textContent = format(to * (1 - (1 - t) ** 4));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
