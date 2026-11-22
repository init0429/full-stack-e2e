#!/usr/bin/env node
/**
 * Playwright JSON 결과를 사람이 읽는 요약(markdown)으로 바꾼다.
 *   node scripts/summarize.js test-results/results.json > docs/evidence/run-XXXX/summary.md
 * - 프로젝트별 통과/실패/알려진 버그(test.fail) 수
 * - 알려진 버그 목록(ISSUE 번호) / 예상 밖 실패 목록
 * - 테스트가 남긴 관찰값(annotation: 가로 넘침 px, axe 위반, 요청 횟수 등)
 */
const fs = require('fs');
const file = process.argv[2] || 'test-results/results.json';
const r = JSON.parse(fs.readFileSync(file, 'utf8'));
const rows = [];
const walk = (s, parents = []) => {
  for (const sp of s.specs || []) {
    for (const t of sp.tests) {
      const res = t.results[t.results.length - 1] || {};
      const ann = [...(t.annotations || []), ...(res.annotations || [])];
      rows.push({
        project: t.projectName,
        file: sp.file,
        title: sp.title,
        outcome: t.status, // expected | unexpected | flaky | skipped
        known: t.expectedStatus === 'failed',
        ms: res.duration || 0,
        ann,
      });
    }
  }
  for (const c of s.suites || []) walk(c, [...parents, c.title]);
};
r.suites.forEach((s) => walk(s));

const by = {};
for (const x of rows) {
  const p = (by[x.project] ||= { total: 0, pass: 0, known: 0, unexpected: 0, flaky: 0, skipped: 0 });
  p.total++;
  if (x.outcome === 'unexpected') p.unexpected++;
  else if (x.outcome === 'flaky') p.flaky++;
  else if (x.outcome === 'skipped') p.skipped++;
  else if (x.known) p.known++;
  else p.pass++;
}
const sum = Object.values(by).reduce((a, b) => {
  for (const k of Object.keys(b)) a[k] = (a[k] || 0) + b[k];
  return a;
}, {});
const out = [];
out.push(`# 실행 요약`, '', `- 시작: ${r.stats.startTime}`, `- 소요: ${Math.round(r.stats.duration / 1000)}초`, `- Playwright: ${r.config.version}, workers: ${r.config.metadata?.actualWorkers ?? r.config.workers}`, '');
out.push('| 프로젝트 | 전체 | 통과 | 알려진 버그 재현(test.fail) | 예상 밖 실패 | flaky | skip |', '|---|---|---|---|---|---|---|');
for (const [k, v] of Object.entries(by)) out.push(`| ${k} | ${v.total} | ${v.pass} | ${v.known} | ${v.unexpected} | ${v.flaky} | ${v.skipped} |`);
out.push(`| **합계** | **${sum.total}** | **${sum.pass}** | **${sum.known}** | **${sum.unexpected}** | **${sum.flaky}** | **${sum.skipped}** |`, '');
out.push('## 알려진 버그를 재현한 테스트 (test.fail = 버그가 아직 있음)', '');
for (const x of rows.filter((x) => x.known)) {
  const why = x.ann.find((a) => a.type === 'fail')?.description || '';
  out.push(`- \`${x.project}\` ${x.title} — ${why} ${x.outcome === 'unexpected' ? '**(버그가 재현되지 않음: 확인 필요)**' : ''}`);
}
const bad = rows.filter((x) => x.outcome === 'unexpected' && !x.known);
out.push('', `## 예상 밖 실패: ${bad.length}건`, '');
for (const x of bad) out.push(`- \`${x.project}\` ${x.file} › ${x.title}`);
out.push('', '## 테스트가 남긴 관찰값', '');
const skip = new Set(['fail', 'serial', 'skip-reset']);
for (const x of rows) {
  const notes = x.ann.filter((a) => !skip.has(a.type));
  const uniq = [...new Map(notes.map((a) => [a.type + a.description, a])).values()];
  if (uniq.length) {
    out.push(`- **${x.title}**`);
    for (const a of uniq) out.push(`  - ${a.type}: ${String(a.description ?? '').replace(/\n/g, ' ').slice(0, 200)}`);
  }
}
console.log(out.join('\n'));
