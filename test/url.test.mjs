import test from 'node:test';
import assert from 'node:assert/strict';
import {readState, writeState} from '../web/url.js';
test('empty string is the default view', () => {
  assert.deepEqual(readState(''), {query: '', tier: '', page: 0});
});
test('query is trimmed and uppercased; page is 0-based', () => {
  assert.deepEqual(readState('?q=mini&page=3'), {query: 'MINI', tier: '', page: 2});
  assert.deepEqual(readState('?q=%20mini%20'), {query: 'MINI', tier: '', page: 0});
  assert.deepEqual(readState('?q=%20&x=1'), {query: '', tier: '', page: 0});
});
test('invalid pages fall back to the first page', () => {
  for (const p of ['0', '-1', 'abc', '2.5', '']) assert.equal(readState(`?page=${p}`).page, 0);
  assert.equal(readState('?q=A').page, 0);
});
test('names with special characters round-trip', () => {
  for (const query of ['#.ZEBI', 'A&B', '$1.50', '?!*', 'A B', 'SV-1234-5678'])
    for (const page of [0, 4]) assert.deepEqual(readState(writeState({query, page})), {query, tier: '', page});
});
test('writeState omits defaults and orders q before page', () => {
  assert.equal(writeState({query: '', page: 0}), '');
  assert.equal(writeState({query: 'MINI', page: 0}), '?q=MINI');
  assert.equal(writeState({query: '', page: 11}), '?page=12');
  assert.equal(writeState({query: 'MINI', page: 1}), '?q=MINI&page=2');
});
test('a tier filter round-trips as a lower-case slug, between q and page', () => {
  assert.deepEqual(readState('?tier=Eldora-1&page=2'), {query: '', tier: 'eldora-1', page: 1});
  assert.equal(writeState({query: '', tier: 'eldora-1', page: 1}), '?tier=eldora-1&page=2');
  assert.equal(writeState({query: '', tier: 'eldora-1', page: 0}), '?tier=eldora-1');
});
test('a search takes the place of a tier filter', () => {
  assert.equal(writeState({query: 'MINI', tier: 'eldora-1', page: 0}), '?q=MINI');
});
