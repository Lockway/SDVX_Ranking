// Everything that reads the files written by scripts/build.mjs.

export const PAGE = 100;
export const pageCount = total => Math.ceil(total / PAGE);

export let meta;
const pages = new Map();

async function json(url) {
  const res = meta?.version
    ? await fetch(`${url}?v=${encodeURIComponent(meta.version)}`)
    : await fetch(url, {cache: 'no-cache'});
  if (!res.ok) throw Error('Unable to load data. Please try again.');
  return res.json();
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
  const first = Math.floor(offset / PAGE), last = Math.floor((offset + count - 1) / PAGE);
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

// The ranking page that holds one player. Tied players share a rank, so theirs may be a page or two later.
export async function locate(player) {
  const first = Math.floor((player.rank - 1) / PAGE), last = pageCount(meta.total) - 1;
  for (let n = first; n <= Math.min(first + 3, last); n++) {
    const rows = await getPage(n);
    if (rows.some(r => r.id === player.id)) return {rows, n};
  }
  return {rows: await getPage(first), n: first};
}
