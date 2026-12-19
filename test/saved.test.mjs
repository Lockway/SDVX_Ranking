import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_RIVALS, parseSaved, toggleMe, toggleRival} from '../web/saved.js';

const A = 'SV-0000-0001', B = 'SV-0000-0002', C = 'SV-0000-0003';
const empty = {me: null, rivals: []};

test('parseSaved: missing or broken storage is an empty list', () => {
  for (const text of [null, '', 'not json', '[]', '{"me":7,"rivals":"x"}']) assert.deepEqual(parseSaved(text), empty);
});

test('parseSaved: keeps valid IDs, drops bad ones, duplicates and yourself from rivals', () => {
  const text = JSON.stringify({me: A, rivals: [B, 'nope', B, A, C]});
  assert.deepEqual(parseSaved(text), {me: A, rivals: [B, C]});
});

test('parseSaved: keeps at most MAX_RIVALS rivals', () => {
  const rivals = Array.from({length: MAX_RIVALS + 3}, (_, i) => `SV-1111-${String(i).padStart(4, '0')}`);
  assert.equal(parseSaved(JSON.stringify({me: null, rivals})).rivals.length, MAX_RIVALS);
});

test('toggleMe: sets you, and clears you when chosen again', () => {
  assert.deepEqual(toggleMe(empty, A), {me: A, rivals: []});
  assert.deepEqual(toggleMe({me: A, rivals: [B]}, A), {me: null, rivals: [B]});
});

test('toggleMe: a rival who becomes you stops being a rival', () => {
  assert.deepEqual(toggleMe({me: A, rivals: [B, C]}, B), {me: B, rivals: [C]});
});

test('toggleRival: adds and removes a rival', () => {
  assert.deepEqual(toggleRival(empty, B), {me: null, rivals: [B]});
  assert.deepEqual(toggleRival({me: A, rivals: [B, C]}, B), {me: A, rivals: [C]});
});

test('toggleRival: making yourself a rival clears you', () => {
  assert.deepEqual(toggleRival({me: A, rivals: []}, A), {me: null, rivals: [A]});
});

test('toggleRival: a full list does not grow', () => {
  const rivals = Array.from({length: MAX_RIVALS}, (_, i) => `SV-1111-${String(i).padStart(4, '0')}`);
  assert.deepEqual(toggleRival({me: null, rivals}, A), {me: null, rivals});
});

test('toggles do not change the state they were given', () => {
  const state = {me: A, rivals: [B]};
  toggleMe(state, C); toggleRival(state, C);
  assert.deepEqual(state, {me: A, rivals: [B]});
});
