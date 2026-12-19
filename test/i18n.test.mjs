import test from 'node:test';
import assert from 'node:assert/strict';
import {LANGUAGES, pickLanguage, format} from '../web/i18n.js';
import en from '../web/lang/en.js';
import ja from '../web/lang/ja.js';
import ko from '../web/lang/ko.js';

const catalogs = {en, ja, ko};
const forms = message => (typeof message === 'string' ? [message] : Object.values(message));
const placeholders = message => [...new Set(forms(message).flatMap(text => text.match(/\{\w+\}/g) ?? []))].sort();

test('pickLanguage: a saved choice wins', () => {
  assert.equal(pickLanguage('ko', ['ja-JP', 'en']), 'ko');
});

test('pickLanguage: otherwise the first browser language we have, ignoring region', () => {
  assert.equal(pickLanguage(null, ['fr-FR', 'ja-JP', 'en-US']), 'ja');
  assert.equal(pickLanguage(null, ['ko']), 'ko');
  assert.equal(pickLanguage(null, ['en-GB']), 'en');
});

test('pickLanguage: falls back to English', () => {
  assert.equal(pickLanguage(null, ['fr-FR', 'de']), 'en');
  assert.equal(pickLanguage('xx', []), 'en');
  assert.equal(pickLanguage(null, undefined), 'en');
});

test('format: fills named placeholders, in any order', () => {
  assert.equal(format('{total}人中 {rank}位', {rank: '3', total: '71,038'}), '71,038人中 3位');
  assert.equal(format('no placeholders'), 'no placeholders');
});

test('format: picks the plural form for the count', () => {
  const players = {one: '{n} player', other: '{n} players'},
    english = new Intl.PluralRules('en');
  assert.equal(format(players, {count: 1, n: '1'}, english), '1 player');
  assert.equal(format(players, {count: 32, n: '32'}, english), '32 players');
  assert.equal(format({other: '{n}人'}, {count: 1, n: '1'}, new Intl.PluralRules('ja')), '1人');
});

test('every language in the menu has a catalog', () => {
  assert.deepEqual(Object.keys(LANGUAGES).sort(), Object.keys(catalogs).sort());
});

for (const [code, catalog] of Object.entries(catalogs)) {
  test(`${code}: has exactly the English keys`, () => {
    assert.deepEqual(Object.keys(catalog).sort(), Object.keys(en).sort());
  });

  test(`${code}: every message is filled in and has a plural "other" form where it is plural`, () => {
    for (const [key, message] of Object.entries(catalog)) {
      if (typeof message !== 'string') assert.ok('other' in message, `${key} needs an "other" form`);
      for (const text of forms(message)) assert.ok(text.trim(), `${key} is empty`);
    }
  });

  test(`${code}: uses the same placeholders as English`, () => {
    for (const key of Object.keys(en)) assert.deepEqual(placeholders(catalog[key] ?? ''), placeholders(en[key]), key);
  });
}

test('useLanguage: the last language asked for wins, however long the others take to load', async () => {
  const {useLanguage, t} = await import('../web/i18n.js');
  const slow = useLanguage('ja'),
    fast = useLanguage('en');
  await Promise.all([slow, fast]);
  assert.equal(t('search'), 'Search');
});
