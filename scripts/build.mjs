import {readFile, readdir, mkdir, writeFile, cp, rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

export function parseCSV(text) {
  const rows = [];
  let row = [],
    value = '',
    quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === ',' && !quoted) {
      row.push(value);
      value = '';
    } else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(value);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      value = '';
    } else value += c;
  }
  if (quoted) throw Error('닫히지 않은 CSV 따옴표');
  row.push(value);
  if (row.some(Boolean)) rows.push(row);
  return rows;
}
export function bucket(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0) % 256;
}
export function prepare(rows, levels) {
  const seen = new Set();
  const records = rows
    .map((row, i) => {
      const [id, name, raw] = row;
      if (
        row.length !== 3 ||
        !/^SV-\d{4}-\d{4}$/.test(id) ||
        !name ||
        [...name].length > 8 ||
        !/^\d+(\.\d{1,3})?$/.test(raw) ||
        +raw >= 24 ||
        seen.has(id)
      )
        throw Error(`CSV ${i + 1}행의 ID, 이름, Volforce 또는 중복 ID를 확인하세요.`);
      seen.add(id);
      return {id, name, vf: Math.round(+raw * 1000)};
    })
    .sort((a, b) => b.vf - a.vf || a.id.localeCompare(b.id));
  const tiers = levels.flatMap((l, i) =>
    Array.from({length: 4}, (_, s) => ({
      name: `${l.name} ${s + 1}`,
      min: l.min * 1000 + (l.max - l.min) * 250 * s,
      max: l.min * 1000 + (l.max - l.min) * 250 * (s + 1),
      color: l.color,
      icon: `${String(i + 1).padStart(2, '0')}.png`,
      count: 0,
    })),
  );
  let rank = 0;
  records.forEach((r, i) => {
    if (!i || r.vf !== records[i - 1].vf) rank = i + 1;
    r.rank = rank;
    const tier = tiers.find(t => r.vf >= t.min && r.vf < t.max);
    if (!tier) throw Error('계급 구간 누락');
    tier.count++;
  });
  let cumulative = 0;
  [...tiers].reverse().forEach(t => {
    cumulative += t.count;
    t.cumulative = cumulative;
  });
  return {records, tiers};
}
export function searchKeys(record) {
  return new Set([record.id, record.name].map(s => `e:${s.toUpperCase()}`));
}
export function league(teams, records) {
  const byId = new Map(records.map(r => [r.id, r])),
    groups = new Map();
  for (const [id, team] of teams) {
    if (!groups.has(team)) groups.set(team, []);
    groups.get(team).push(id);
  }
  return [...groups]
    .map(([team, ids]) => {
      const ranked = ids
        .filter(id => byId.has(id))
        .map(id => {
          const {name, vf, rank} = byId.get(id);
          return {id, name, vf, rank};
        })
        .sort((a, b) => b.vf - a.vf || a.id.localeCompare(b.id));
      const members = [
        ...ranked,
        ...ids
          .filter(id => !byId.has(id))
          .sort()
          .map(id => ({id})),
      ];
      return {
        team,
        average: ranked.length ? Math.round(ranked.reduce((s, m) => s + m.vf, 0) / ranked.length) : null,
        members,
      };
    })
    .sort(
      (a, b) =>
        (a.average === null) - (b.average === null) ||
        b.members[0].vf - a.members[0].vf ||
        b.average - a.average ||
        a.team.localeCompare(b.team),
    );
}
export async function build(root = process.cwd()) {
  const rankingDir = path.join(root, 'data', 'ranking');
  const files = (await readdir(rankingDir))
    .filter(
      f =>
        /^\d{4}-\d{2}-\d{2}\.csv$/.test(f) &&
        !isNaN(Date.parse(f.slice(0, 10))) &&
        new Date(f.slice(0, 10)).toISOString().slice(0, 10) === f.slice(0, 10),
    )
    .sort();
  if (!files.length) throw Error('data/ranking 폴더에 YYYY-MM-DD.csv 파일이 없습니다.');
  const latest = files.at(-1);
  const levels = JSON.parse(await readFile(path.join(root, 'scripts', 'levels.json'), 'utf8'));
  if (
    !Array.isArray(levels) ||
    !levels.length ||
    levels.some(
      l =>
        !l ||
        typeof l.name !== 'string' ||
        !l.name.trim() ||
        !Number.isFinite(l.min) ||
        !Number.isFinite(l.max) ||
        typeof l.color !== 'string' ||
        !/^#[\da-fA-F]{6}$/.test(l.color),
    ) ||
    levels[0].min !== 0 ||
    levels.at(-1).max !== 24 ||
    levels.some((l, i) => l.max <= l.min || (i && l.min !== levels[i - 1].max))
  )
    throw Error('scripts/levels.json 계급 설정을 확인하세요.');
  const {records, tiers} = prepare(parseCSV(await readFile(path.join(rankingDir, latest), 'utf8')), levels);
  const roster = parseCSV(await readFile(path.join(root, 'data', 'bpl.csv'), 'utf8'));
  const logos = new Set(await readdir(path.join(root, 'img', 'bpl')));
  const teams = new Map();
  for (const [i, row] of roster.entries()) {
    const [id, team] = row;
    if (
      row.length !== 2 ||
      !/^SV-\d{4}-\d{4}$/.test(id) ||
      teams.has(id) ||
      !/^[a-z0-9_-]+$/i.test(team) ||
      !logos.has(`${team}.png`)
    ) {
      throw Error(`data/bpl.csv ${i + 1}행의 ID, 중복 여부, 팀 이름과 로고 파일을 확인하세요.`);
    }
    teams.set(id, team);
  }
  for (const record of records) {
    if (teams.has(record.id)) record.team = teams.get(record.id);
  }
  const out = path.join(root, 'dist');
  await rm(out, {recursive: true, force: true});
  await mkdir(path.join(out, 'ranking'), {recursive: true});
  await mkdir(path.join(out, 'search'), {recursive: true});
  await cp(path.join(root, 'web'), out, {recursive: true});
  await cp(path.join(root, 'img'), path.join(out, 'img'), {recursive: true});
  const save = (file, value) => writeFile(path.join(out, file), JSON.stringify(value));
  for (let i = 0; i < records.length; i += 100) await save(`ranking/${i / 100}.json`, records.slice(i, i + 100));
  const shards = Array.from({length: 256}, () => Object.create(null));
  records.forEach(r => {
    for (const key of searchKeys(r)) (shards[bucket(key)][key] ??= []).push(r);
  });
  for (let i = 0; i < shards.length; i++) await save(`search/${i}.json`, shards[i]);
  const version = process.env.GITHUB_SHA || String(Date.now());
  await save('meta.json', {version, date: latest.slice(0, 10), total: records.length, pageSize: 100, tiers});
  await save('league.json', league(teams, records));
  await writeFile(path.join(out, '.nojekyll'), '');
  console.log(`${latest}: ${records.length.toLocaleString()}명, ${Math.ceil(records.length / 100)}페이지 생성 → dist`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await build();
