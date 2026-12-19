import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCSV, prepare, searchKeys, bucket, league} from '../scripts/build.mjs';
const levels = [
  {name: 'Sienna', min: 0, max: 10, color: '#9F6830'},
  {name: 'Other', min: 10, max: 24, color: '#000000'},
];
test('CSV: BOM, CRLF, quoted commas and escaped quotes', () => {
  assert.deepEqual(parseCSV('\uFEFFSV-1234-5678,"A,""B",2.500\r\n'), [['SV-1234-5678', 'A,"B', '2.500']]);
});
test('shared rank, tier boundaries, cumulative totals', () => {
  const {records, tiers} = prepare(
    [
      ['SV-0000-0001', 'A', '2.499'],
      ['SV-0000-0002', 'B', '2.500'],
      ['SV-0000-0003', 'C', '2.500'],
      ['SV-0000-0004', 'D', '0.000'],
      ['SV-0000-0005', 'E', '23.999'],
    ],
    levels,
  );
  assert.deepEqual(
    records.map(r => r.rank),
    [1, 2, 2, 4, 5],
  );
  assert.equal(tiers[0].count, 2);
  assert.equal(tiers[1].count, 2);
  assert.equal(tiers[0].cumulative, 5);
  assert.equal(tiers.at(-1).count, 1);
});
test('exact searches only; duplicate usernames and literal symbols', () => {
  const records = [
    {id: 'SV-1234-5678', name: 'A.*[X]'},
    {id: 'SV-0000-0000', name: 'A.*[X]'},
  ];
  const index = Object.create(null);
  records.forEach((r, i) => {
    for (const key of searchKeys(r)) (index[key] ??= []).push(i);
  });
  assert.deepEqual(index['e:A.*[X]'], [0, 1]);
  assert.equal(index['p:.*['], undefined);
  assert.equal(index['e:A'], undefined);
  assert.equal(index['e:1234'], undefined);
  assert.deepEqual(index['e:SV-1234-5678'], [0]);
  assert.deepEqual([...searchKeys({id: 'SV-0000-0001', name: 'abc'})], ['e:SV-0000-0001', 'e:ABC']);
  assert.ok(bucket('p:A') >= 0 && bucket('p:A') < 256);
});
test('invalid and duplicate data rejected', () => {
  assert.throws(() => prepare([['SV-0000-0000', 'A', '24']], levels));
  assert.throws(() =>
    prepare(
      [
        ['SV-0000-0000', 'A', '1'],
        ['SV-0000-0000', 'B', '2'],
      ],
      levels,
    ),
  );
  assert.throws(() => parseCSV('"broken'));
});
test('100,000 records preserve ranking and distribution counts', () => {
  const rows = Array.from({length: 100000}, (_, i) => [
    `SV-${String(Math.floor(i / 10000)).padStart(4, '0')}-${String(i % 10000).padStart(4, '0')}`,
    `U${i}`,
    ((i % 24000) / 1000).toFixed(3),
  ]);
  const {records, tiers} = prepare(rows, levels);
  assert.equal(records.length, 100000);
  assert.equal(
    tiers.reduce((sum, t) => sum + t.count, 0),
    100000,
  );
  assert.equal(tiers[0].cumulative, 100000);
  assert.ok(records.every((r, i) => !i || r.vf <= records[i - 1].vf));
});
const rec = (id, vf, rank) => ({id, name: id.slice(-4), vf, rank});
test('league: teams ordered by best player, then average, then slug; members by vf then id', () => {
  const records = [
    rec('SV-0000-0001', 5000, 1),
    rec('SV-0000-0002', 1000, 8),
    rec('SV-0000-0004', 4000, 3),
    rec('SV-0000-0003', 4000, 3),
    rec('SV-0000-0005', 5000, 1),
    rec('SV-0000-0006', 3000, 7),
    rec('SV-0000-0007', 4000, 3),
    rec('SV-0000-0008', 4000, 3),
  ];
  const teams = new Map([
    ['SV-0000-0001', 'a'],
    ['SV-0000-0002', 'a'],
    ['SV-0000-0003', 'b'],
    ['SV-0000-0004', 'b'],
    ['SV-0000-0005', 'c'],
    ['SV-0000-0006', 'c'],
    ['SV-0000-0007', 'd'],
    ['SV-0000-0008', 'd'],
  ]);
  const out = league(teams, records);
  assert.deepEqual(
    out.map(t => t.team),
    ['c', 'a', 'b', 'd'],
  );
  assert.deepEqual(
    out.find(t => t.team === 'b').members.map(m => m.id),
    ['SV-0000-0003', 'SV-0000-0004'],
  );
});
test('league: average rounds half up in integer thousandths', () => {
  const records = [rec('SV-0000-0001', 23002, 1), rec('SV-0000-0002', 23001, 2)];
  const [t] = league(
    new Map([
      ['SV-0000-0001', 'a'],
      ['SV-0000-0002', 'a'],
    ]),
    records,
  );
  assert.equal(t.average, 23002);
  assert.deepEqual(t.members, [records[0], records[1]]);
});
test('league: unranked roster id is {id} only, last, and excluded from average', () => {
  const records = [rec('SV-0000-0002', 4000, 1), rec('SV-0000-0003', 2000, 2)];
  const [t] = league(
    new Map([
      ['SV-0000-0001', 'a'],
      ['SV-0000-0002', 'a'],
      ['SV-0000-0003', 'a'],
    ]),
    records,
  );
  assert.equal(t.average, 3000);
  assert.deepEqual(
    t.members.map(m => m.id),
    ['SV-0000-0002', 'SV-0000-0003', 'SV-0000-0001'],
  );
  assert.deepEqual(t.members.at(-1), {id: 'SV-0000-0001'});
});
test('league: team with no ranked members has null average and sorts last', () => {
  const out = league(
    new Map([
      ['SV-0000-0009', 'a'],
      ['SV-0000-0001', 'z'],
    ]),
    [rec('SV-0000-0001', 1000, 1)],
  );
  assert.deepEqual(
    out.map(t => [t.team, t.average]),
    [
      ['z', 1000],
      ['a', null],
    ],
  );
  assert.deepEqual(out[1].members, [{id: 'SV-0000-0009'}]);
});
