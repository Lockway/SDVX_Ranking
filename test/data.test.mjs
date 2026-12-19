import test from 'node:test';
import assert from 'node:assert/strict';
import {getRows} from '../web/data.js';

// Ranking page files hold 100 rows each; row n here is just {rank: n + 1}.
globalThis.fetch = async url => {
  const page = +/ranking\/(\d+)\.json/.exec(url)[1];
  return {ok: true, json: async () => Array.from({length: 100}, (_, i) => ({rank: page * 100 + i + 1}))};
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
