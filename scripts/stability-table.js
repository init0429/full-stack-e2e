#!/usr/bin/env node
// docs/evidence/stability/*.json을 markdown 표로 만든다 (docs/evidence/stability.md에 붙여 넣는 용도)
const fs = require('fs');
const dir = process.argv[2] || 'docs/evidence/stability';
const desc = {
  'full-1': '전체 스위트 1회차 (매번 globalSetup 리셋)',
  'full-2': '전체 스위트 2회차',
  'full-3': '전체 스위트 3회차',
  'workers-1': 'workers=1 (완전 직렬)',
  'workers-6': 'workers=6',
  'repeat-3': 'P1 프로젝트(user/admin/api/resilience) --repeat-each=3',
  'reverse-order': 'user/admin/api 파일 목록을 역순으로, workers=1',
};
const rows = ['| 실행 | 조건 | 기대대로(통과+알려진 버그) | 예상 밖 실패 | flaky | skip | 소요(초) |', '|---|---|---|---|---|---|---|'];
for (const name of Object.keys(desc)) {
  const f = `${dir}/${name}.json`;
  if (!fs.existsSync(f)) continue;
  const s = JSON.parse(fs.readFileSync(f, 'utf8')).stats;
  rows.push(`| ${name} | ${desc[name]} | ${s.expected} | ${s.unexpected} | ${s.flaky} | ${s.skipped} | ${Math.round(s.duration / 1000)} |`);
}
console.log(rows.join('\n'));
