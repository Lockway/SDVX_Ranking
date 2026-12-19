import test from 'node:test';
import assert from 'node:assert/strict';
import {standing, tierIndex} from '../web/standing.js';

const tiers = [
  {name: 'Low 1', min: 0, max: 10000},
  {name: 'Mid 1', min: 10000, max: 10500},
  {name: 'Top 1', min: 10500, max: 24000},
];

test('standing: tier, progress through it, and gap to the next tier', () => {
  const s = standing(10125, tiers);
  assert.equal(s.tier.name, 'Mid 1');
  assert.equal(s.next.name, 'Top 1');
  assert.equal(s.progress, 0.25);
  assert.equal(s.gap, 375);
});

test('standing: a tier starts at its own minimum', () => {
  const s = standing(10000, tiers);
  assert.equal(s.tier.name, 'Mid 1');
  assert.equal(s.progress, 0);
});

test('standing: the highest tier has no next tier and no gap', () => {
  const s = standing(23378, tiers);
  assert.equal(s.next, null);
  assert.equal(s.gap, 0);
});

// The game's top class has no upper bound (Imperial is "20.000~"), so there is nothing to make progress towards.
test('standing: the highest tier counts as complete', () => {
  assert.equal(standing(23378, tiers).progress, 1);
  assert.equal(standing(10500, tiers).progress, 1);
});

test('tierIndex: the tier whose range holds a Volforce, or -1 outside every range', () => {
  assert.equal(tierIndex(0, tiers), 0);
  assert.equal(tierIndex(10499, tiers), 1);
  assert.equal(tierIndex(24000, tiers), -1);
});
