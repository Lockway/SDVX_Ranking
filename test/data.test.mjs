import test from 'node:test';
import assert from 'node:assert/strict';
import {getRows, loadMeta, locate} from '../web/data.js';

// 1,000 players in page files of 100. The first 300 have distinct Volforce, so row n is rank n + 1;
// the other 700 are tied at 0.000 and all share rank 301, which spreads one rank over pages 3 to 9.
const TOTAL = 1000,
  DISTINCT = 300;
const player = i =>
  i < DISTINCT ? {id: `P${i}`, vf: 100000 - i, rank: i + 1} : {id: `P${i}`, vf: 0, rank: DISTINCT + 1};
globalThis.fetch = async url => {
  if (url.includes('meta.json')) return {ok: true, json: async () => ({version: 'test', total: TOTAL})};
  const page = +/ranking\/(\d+)\.json/.exec(url)[1];
  return {ok: true, json: async () => Array.from({length: 100}, (_, i) => player(page * 100 + i))};
};
const ranks = rows => rows.map(r => r.rank);

test('getRows: a slice inside one page file', async () => {
  assert.deepEqual(ranks(await getRows(200, 3)), [201, 202, 203]);
});

test('getRows: a slice that spans two page files', async () => {
  const rows = await getRows(150, 100);
  assert.equal(rows.length, 100);
  assert.equal(rows[0].rank, 151);
  assert.equal(rows.at(-1).rank, 250);
});

test('getRows: nothing to read', async () => {
  assert.deepEqual(await getRows(0, 0), []);
});

test('locate: the page that holds a player', async () => {
  await loadMeta();
  assert.equal((await locate(player(250))).n, 2);
});

test('locate: follows a tie across as many pages as it spans', async () => {
  await loadMeta();
  const {rows, n} = await locate(player(999));
  assert.equal(n, 9);
  assert.ok(rows.some(r => r.id === 'P999'));
});
