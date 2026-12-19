// Everything that reads the files written by scripts/build.mjs.

import {t} from './i18n.js';

export const PAGE = 100;
export const pageCount = total => Math.ceil(total / PAGE);

export let meta;
const pages = new Map();

async function json(url) {
  try {
    const res = meta?.version
      ? await fetch(`${url}?v=${encodeURIComponent(meta.version)}`)
      : await fetch(url, {cache: 'no-cache'});
    if (res.ok) return await res.json();
  } catch {
    /* offline, or a broken file: reported the same way as a missing one */
  }
  throw Error(t('loadError'));
}

export async function loadMeta() {
  meta = await json('./meta.json');
}

export const getLeague = () => json('./league.json');

async function getPage(n) {
  if (pages.has(n)) return pages.get(n);
  const data = await json(`./ranking/${n}.json`);
  pages.set(n, data);
  if (pages.size > 24) pages.delete(pages.keys().next().value);
  return data;
}

// `count` consecutive ranking rows starting at position `offset` (0 is rank 1). A slice may span two page files.
export async function getRows(offset, count) {
  if (count <= 0) return [];
  const first = Math.floor(offset / PAGE),
    last = Math.floor((offset + count - 1) / PAGE);
  const files = await Promise.all(Array.from({length: last - first + 1}, (_, i) => getPage(first + i)));
  const start = offset - first * PAGE;
  return files.flat().slice(start, start + count);
}

// Search shards are keyed by an FNV-1a hash of the key, matching the build.
function bucket(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0) % 256;
}

// Players whose ID or username is exactly `query` (upper case).
export async function findPlayers(query) {
  const key = `e:${query}`;
  return (await json(`./search/${bucket(key)}.json`))[key] ?? [];
}

// The ranking page that holds one player. Tied players share the rank of the first of them, so a long tie can carry
// a player several pages past the one their rank points to.
export async function locate(player) {
  const first = Math.floor((player.rank - 1) / PAGE),
    last = pageCount(meta.total) - 1;
  for (let n = first; n <= last; n++) {
    const rows = await getPage(n);
    if (rows.some(r => r.id === player.id)) return {rows, n};
    if (rows.at(-1).vf !== player.vf) break; // the tie ends on this page, so no later page holds them
  }
  return {rows: await getPage(first), n: first};
}
