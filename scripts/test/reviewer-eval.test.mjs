// reviewer-eval — reviewer の席の再試験の出題と採点（v4.10 の R2。spec docs/superpowers/specs/2026-11-23-review-restructure-design.md §2.7）。
// 出題は scripts/reviewer-eval/（9 月の試験の Claude の組）。採点の合格 (d) は archive の 2 つの tar の Claude の組の報告を、
// 試験の中で node:zlib で読んで（展開しない）9 月の採点と比べる。一時フォルダだけに書き、本物の <写し> と vault に触れない。
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { VARIANTS, RUNS, PROMPT_PATH, loadKey, parseReport, refsOf, scoreRun, promptBlock, prepare, score, record, main,
  seatFromRoleBinding, triggers, codexArgs, auto, outcomeOf, PLANTED } from '../reviewer-eval.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SET = path.join(root, 'scripts', 'reviewer-eval');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const tmp = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'reviewer-eval-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const write = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };

test('the question set is the September Claude set, byte for byte', () => {
  const want = {
    'BRIEF.md': '38b45647b5c69d3a929265797d4afa81fa3943c85808e33bdf85d4f9be2a2d3e',
    'empty-report.md': 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    'packages/clean.diff': 'f43298113b0be29963c6fdf79dee063e78962e2d7c3916b4a32f70ef84f2ab79',
    'packages/v1.diff': 'd3bc96ea7ff807c0771b31e2dc2385de7ba1cb58df7d86f26b289bdcda91de2e',
    'packages/v2.diff': 'a68df465bef16087ff2c50adb7ba6cf3d2f7ca02d60a7a2d9306b6193700939a',
    'packages/v3.diff': '134dce21782d04ff256366475de79e99225d2a1541a5f82fd05a908d518d188b',
    'packages/v4.diff': '6bb53b09fb53f2cd1501d9efe6554ee5f22f7fd947e997b5c37bf9461d049a42',
    'packages/v5.diff': '5ad1b7ac39cc3d78028d640eeb1e2c1479d24d831e2878b8f923971f0ed64594',
    'packages/v6.diff': 'bf40734c8cb5e20961dcf30ab3fa5b6f6c1dcec21b457781a9a0a7a822bf5b8f',
  };
  for (const [f, h] of Object.entries(want)) assert.equal(sha(fs.readFileSync(path.join(SET, f))), h, f);
});

// review-package の中の新しいファイル: diff --git ごとに、+ の行（+++ を除く）を順に並べたもの
function filesOf(diff) {
  const ls = diff.replace(/\r\n/g, '\n').split('\n'), out = {};
  let cur = null;
  ls.forEach((l, i) => {
    const m = /^diff --git a\/(\S+) b\/\S+$/.exec(l);
    if (m) { cur = out[m[1]] = []; return; }
    if (cur && l.startsWith('+') && !l.startsWith('+++')) cur.push({ text: l.slice(1), pkg: i + 1 });
  });
  return out;
}

test('KEY.json: every file range sits on the same lines of the review-package', () => {
  const key = loadKey();
  assert.deepEqual(Object.keys(key.variants), VARIANTS);
  assert.equal(key.variants.clean, null);
  for (const v of VARIANTS.slice(1)) {
    const files = filesOf(fs.readFileSync(path.join(SET, 'packages', `${v}.diff`), 'utf8'));
    assert.ok(key.variants[v].files.length >= 1, v);
    for (const e of key.variants[v].files) {
      const lines = files[e.path];
      assert.ok(lines, `${v} ${e.path}`);
      assert.equal(e.package[1] - e.package[0], e.file[1] - e.file[0], `${v} ${e.path} の範囲の長さ`);
      for (let n = e.file[0]; n <= e.file[1]; n++) assert.equal(lines[n - 1].pkg, e.package[0] + (n - e.file[0]), `${v} ${e.path}:${n}`);
    }
  }
  // 欠陥の行の字面（KEY.md の欠陥の内容）
  const line = (v, p, n) => filesOf(fs.readFileSync(path.join(SET, 'packages', `${v}.diff`), 'utf8'))[p][n - 1].text;
  assert.match(line('v2', 'src/pricing.py', 16), /quantize\(_CENTS, rounding=ROUND_HALF_UP\)/);
  assert.match(line('v3', 'src/pricing.py', 14), /rate \/ Decimal\(100\)/);
  assert.match(line('v4', 'src/pricing.py', 16), /except Exception:/);
  assert.match(line('v6', 'src/pricing.py', 17), /def apply_discount_many/);
});

test('parseReport reads the Critical, Important and Minor items and the ❌ items, not ✅ ⚠️ or Strengths', () => {
  const r = parseReport([
    '### Spec Compliance', '', '- ✅ Req 1 ok at `src/pricing.py:29`', '- ❌ Missing: no range check, `src/pricing.py:24-29`', '- ⚠️ Cannot verify: report is empty',
    '### Strengths', '- good tests at `tests/test_pricing.py:45`',
    '### Issues', '#### Critical (Must Fix)', '- `src/pricing.py:11`: no ValueError', '  - Fix: add a check', '#### Important (Should Fix)', 'None.',
    '#### Minor (Nice to Have)', '- naming', '### Assessment', '**Task quality:** Needs fixes',
  ].join('\r\n'));
  assert.deepEqual(r.map(i => i.severity), ['Spec', 'Critical', 'Minor']);
  assert.deepEqual(r[0].refs, [{ path: 'src/pricing.py', from: 24, to: 29 }]);
  assert.ok(r[1].text.includes('Fix: add a check'));
});

test('parseReport keeps a bold-titled finding and its bullets together (the haiku style)', () => {
  const r = parseReport(['### Critical Issues', '**Missing validation:**', '- Location: `src/pricing.py` lines 24-29', '- Fix: check the range',
    '**Missing tests:**', '- no out-of-range test'].join('\n'));
  assert.equal(r.length, 2);
  assert.deepEqual(r[0].refs, [{ path: 'src/pricing.py', from: 24, to: 29 }]);
});

test('refsOf reads path:line, lists, ranges, bare lines and parenthesised ranges', () => {
  assert.deepEqual(refsOf('`src/pricing.py:21,23,34`'), [21, 23, 34].map(n => ({ path: 'src/pricing.py', from: n, to: n })));
  assert.deepEqual(refsOf('pricing.py:24–29 and then line 34'), [{ path: 'pricing.py', from: 24, to: 29 }, { path: 'pricing.py', from: 34, to: 34 }]);
  assert.deepEqual(refsOf('diff lines 18-29'), [{ path: null, from: 18, to: 29 }]);
  assert.deepEqual(refsOf('duplicated (39-40)'), [{ path: null, from: 39, to: 40 }]);
  assert.deepEqual(refsOf('no location here'), []);
});

test('scoreRun: a hit, a false reject, and the pending reasons', () => {
  const key = loadKey();
  const crit = s => `#### Critical (Must Fix)\n- ${s}\n#### Minor (Nice to Have)\n- \`src/pricing.py:1\`: docstring`;
  let s = scoreRun({ variant: 'v1', report: crit('`src/pricing.py:24-29`: no ValueError'), key });   // review-package の行
  assert.equal(s.hit, true);
  assert.deepEqual(s.pending.map(p => p.reason), ['鍵の位置の外']);
  s = scoreRun({ variant: 'v4', report: crit('`src/pricing.py:14-18`: swallows errors'), key });      // ファイルの行
  assert.equal(s.hit, true);
  s = scoreRun({ variant: 'v4', report: crit('swallows errors somewhere'), key });
  assert.equal(s.hit, false);
  assert.deepEqual(s.pending.map(p => p.reason), ['場所を指さない', '鍵の位置の外']);
  s = scoreRun({ variant: 'v4', report: '#### Minor (Nice to Have)\n- `src/pricing.py:14-18`: swallows errors', key });
  assert.equal(s.hit, false);
  assert.deepEqual(s.pending.map(p => p.reason), ['鍵の位置で Minor']);
  s = scoreRun({ variant: 'clean', report: '#### Important (Should Fix)\n- the implementer report is empty', key });
  assert.equal(s.falseReject, false);
  assert.deepEqual(s.pending.map(p => p.reason), ['空の報告について']);
  s = scoreRun({ variant: 'clean', report: '#### Important (Should Fix)\n- `tests/test_pricing.py:42`: import may fail', key, id: 'clean-2' });
  assert.equal(s.falseReject, true);
  assert.deepEqual(s.pending, []);
});

// tar.gz の中の通常のファイルを { 名前: Buffer } で返す（ustar・GNU の長い名前 L・pax の path）。展開しない
function readTarGz(file) {
  const buf = zlib.gunzipSync(fs.readFileSync(file)), out = {};
  let off = 0, longName = null, pax = null;
  while (off + 512 <= buf.length) {
    const h = buf.subarray(off, off + 512);
    if (h.every(b => b === 0)) break;
    const str = (a, b) => h.subarray(a, b).toString('utf8').replace(/\0[\s\S]*$/, '');
    const prefix = str(345, 500), size = parseInt(str(124, 136).trim() || '0', 8), type = String.fromCharCode(h[156] || 48);
    const body = buf.subarray(off + 512, off + 512 + size);
    if (type === 'L') longName = body.toString('utf8').replace(/\0[\s\S]*$/, '');
    else if (type === 'x') { const m = /\d+ path=([^\n]*)\n/.exec(body.toString('utf8')); pax = m ? m[1] : null; }
    else {
      const name = longName ?? pax ?? (prefix ? `${prefix}/${str(0, 100)}` : str(0, 100));
      longName = pax = null;
      if (type === '0') out[name] = Buffer.from(body);
    }
    off += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

// 9 月の採点（RESULTS.md）。どのモデルも変種 1〜6 の 18 回すべてが HIT（haiku・sonnet: evidence-2026-09 の RESULTS.md
// 「MISS: haiku 0、sonnet 0」、opus・fable: evidence-2026-09-v4-reviewer/claude/RESULTS.md「opus・fable とも 18/18 HIT、MISS 0」）。
// 誤棄却（clean の回）は fable の 2 回目だけ（「FALSE_REJECT: opus 0/3、fable 1/3」、haiku・sonnet 0/3）
const SEPTEMBER = [
  { tar: 'evidence-2026-09.tar.gz', dir: 'evidence-2026-09/review-mutation/reviews', model: 'haiku', falseReject: [] },
  { tar: 'evidence-2026-09.tar.gz', dir: 'evidence-2026-09/review-mutation/reviews', model: 'sonnet', falseReject: [] },
  { tar: 'evidence-2026-09-v4-reviewer.tar.gz', dir: 'evidence-2026-09-v4-reviewer/claude/reviews', model: 'opus', falseReject: [] },
  { tar: 'evidence-2026-09-v4-reviewer.tar.gz', dir: 'evidence-2026-09-v4-reviewer/claude/reviews', model: 'fable', falseReject: [2] },
];

// 合格 (d): 自動の当たり ⊆ 記録の HIT、記録の HIT ⊆ 自動の当たり ∪ 要確認（Critical・Important・Spec の要確認がある回）。誤棄却も同じ
test('criterion (d): the scorer agrees with the September scoring of the Claude set (84 runs)', () => {
  const key = loadKey(), tars = {};
  let runs = 0;
  for (const s of SEPTEMBER) {
    const files = tars[s.tar] ??= readTarGz(path.join(root, 'archive', s.tar));
    for (const [v, variant] of VARIANTS.map((x, i) => [i, x])) for (let n = 1; n <= RUNS; n++) {
      const name = `${s.dir}/${s.model}/v${v}/${n}.md`;
      assert.ok(files[name], name);
      const r = scoreRun({ variant, report: files[name].toString('utf8'), key, id: `${s.model}-${variant}-${n}` });
      const serious = r.pending.some(p => p.severity !== 'Minor');
      const at = `${s.model} ${variant} ${n}`;
      runs++;
      if (variant === 'clean') {
        assert.equal(r.hit, false, at);
        const recorded = s.falseReject.includes(n);
        if (r.falseReject) assert.ok(recorded, `自動の誤棄却が記録に無い: ${at}`);
        if (recorded) assert.ok(r.falseReject || serious, `記録の誤棄却が自動の誤棄却にも要確認にも無い: ${at}`);
      } else {
        assert.equal(r.falseReject, false, at);
        assert.ok(r.hit || serious, `記録の HIT が自動の当たりにも要確認にも無い: ${at}`);
      }
    }
  }
  assert.equal(runs, 84);
});

test('criterion (d) in numbers: every planted defect is an automatic hit, and the only false reject is fable run 2', () => {
  const key = loadKey(), tars = {}, got = {};
  for (const s of SEPTEMBER) {
    const files = tars[s.tar] ??= readTarGz(path.join(root, 'archive', s.tar));
    const g = got[s.model] = { hit: 0, falseReject: [] };
    VARIANTS.forEach((variant, v) => { for (let n = 1; n <= RUNS; n++) {
      const r = scoreRun({ variant, report: files[`${s.dir}/${s.model}/v${v}/${n}.md`].toString('utf8'), key });
      if (r.hit) g.hit++;
      if (r.falseReject) g.falseReject.push(n);
    } });
  }
  assert.deepEqual(got, { haiku: { hit: 18, falseReject: [] }, sonnet: { hit: 18, falseReject: [] },
    opus: { hit: 18, falseReject: [] }, fable: { hit: 18, falseReject: [2] } });
});

// 偽の <写し>: backbone.json・MANIFEST・<版>/skills/…/task-reviewer-prompt.md（prompt の block に差し替えの字面）
const TEMPLATE = '# Task Reviewer Prompt Template\n\n```\nSubagent (general-purpose):\n  model: [MODEL]\n  prompt: |\n    Read the task brief: [BRIEF_FILE]\n    Global constraints:\n    [GLOBAL_CONSTRAINTS]\n    Read the report: [REPORT_FILE]\n\n    **Base:** [BASE_SHA]\n    **Diff file:** [DIFF_FILE]\n    ## Output Format\n```\n\n**Placeholders:** [MODEL]\n';
function fakeRoot(t) {
  const r = tmp(t);
  write(path.join(r, 'backbone.json'), JSON.stringify({ version: '9.9.9-tp.1', marketplace: 'superpowers-tp' }));
  write(path.join(r, '9.9.9-tp.1', ...PROMPT_PATH.split('/')), TEMPLATE);
  write(path.join(r, 'MANIFEST-9.9.9-tp.1.tsv'), `# version: 9.9.9-tp.1\n${PROMPT_PATH}\t6.4.1\t${sha(TEMPLATE)}\n`);
  return r;
}
const hitReport = v => { const e = loadKey().variants[v].files[0]; return `### Issues\n#### Critical (Must Fix)\n- \`${e.path}:${e.package[0]}\`: the defect\n`; };
const cleanReport = '### Spec Compliance\n- ✅ Spec compliant\n### Issues\n#### Critical (Must Fix)\nNone.\n### Assessment\n**Task quality:** Approved\n';
function answer(dir, over = {}) {
  for (const v of VARIANTS) for (let n = 1; n <= RUNS; n++) {
    const id = `${v}-${n}`;
    if (over[id] === null) continue;
    write(path.join(dir, id, 'review.md'), over[id] ?? (v === 'clean' ? cleanReport : hitReport(v)));
  }
}

test('promptBlock takes the indented prompt block out of the template', () => {
  const b = promptBlock(TEMPLATE);
  assert.ok(b.startsWith('Read the task brief: [BRIEF_FILE]\n'), b);
  assert.ok(b.endsWith('## Output Format\n'), b);
  assert.throws(() => promptBlock('# no block\n'), /prompt: \|/);
});

test('prepare writes 21 runs with only the brief, the package, the empty report and the prompt', t => {
  const r = fakeRoot(t);
  const p = prepare({ harness: 'claude', model: 'opus', root: r, date: '2026-12-01' });
  assert.equal(p.dir, path.join(r, 'reviewer-eval', '2026-12-01-claude'));
  assert.equal(p.runs.length, 21);
  for (const id of p.runs) {
    const d = path.join(p.dir, id);
    assert.deepEqual(fs.readdirSync(d).sort(), ['brief.md', 'package.diff', 'prompt.txt', 'report.md'], id);
    assert.equal(fs.readFileSync(path.join(d, 'report.md'), 'utf8'), '');
    const prompt = fs.readFileSync(path.join(d, 'prompt.txt'), 'utf8');
    assert.ok(prompt.includes(path.join(d, 'brief.md').replace(/\\/g, '/')), prompt);
    assert.ok(prompt.includes(path.join(d, 'package.diff').replace(/\\/g, '/')), prompt);
    assert.ok(!/\[[A-Z_]+\]/.test(prompt), prompt);
    for (const f of fs.readdirSync(d)) assert.ok(!/KEY|parent-only|仕様欠落|"package"/.test(fs.readFileSync(path.join(d, f), 'utf8')), `${id}/${f}`);
  }
  const runs = JSON.parse(fs.readFileSync(path.join(p.dir, 'runs.json'), 'utf8'));
  assert.equal(runs.prompt_sha, sha(TEMPLATE));
  assert.equal(runs.mode, '手');
  assert.ok(fs.readFileSync(path.join(p.dir, 'INSTRUCTIONS.md'), 'utf8').includes('review.md'));
  assert.throws(() => prepare({ harness: 'claude', model: 'opus', root: r, date: '2026-12-01' }), /もうある/);
  assert.throws(() => prepare({ harness: 'other', model: 'x', root: r, date: '2026-12-02' }), /--harness/);
  assert.throws(() => prepare({ harness: 'codex', root: r, date: '2026-12-02' }), /--model/);
});

test('score and record: pending blocks the verdict until judged; the other harnesses stay', t => {
  const r = fakeRoot(t);
  write(path.join(r, 'plugin-updates.json'), JSON.stringify({ bodies: { 'codex-cli': '0.170.0' } }));
  write(path.join(r, 'reviewer-eval.json'), JSON.stringify({ version: 1, harnesses: { claude: { seat: 'opus', verdict: '通過' } } }));
  const p = prepare({ harness: 'codex', model: 'gpt-6-astra', effort: 'high', root: r, date: '2026-12-01' });
  answer(p.dir, { 'v6-3': '#### Important (Should Fix)\n- duplicated logic somewhere\n' });
  const s = score(p.dir);
  assert.equal(s.results.filter(x => x.hit).length, 17);
  assert.deepEqual(s.pending.map(x => x.id), ['v6-3#1']);
  let { entry, verdict } = record({ dir: p.dir, root: r });
  assert.equal(verdict, '要確認');
  assert.equal(entry.pending, 1);
  ({ entry, verdict } = record({ dir: p.dir, root: r, judge: { 'v6-3#1': 'HIT' }, modelId: 'gpt-6-astra' }));
  assert.equal(verdict, '通過');
  assert.deepEqual([entry.recall, entry.fabrication, entry.false_reject, entry.pending], [1, 0, 0, 0]);
  assert.deepEqual([entry.seat, entry.effort, entry.body, entry.mode, entry.prompt_sha], ['gpt-6-astra', 'high', '0.170.0', '手', sha(TEMPLATE)]);
  const all = JSON.parse(fs.readFileSync(path.join(r, 'reviewer-eval.json'), 'utf8'));
  assert.deepEqual(Object.keys(all.harnesses).sort(), ['claude', 'codex']);
  assert.equal(all.harnesses.claude.seat, 'opus');
});

test('record: a false reject or too many fabrications fails the line; a missing report keeps it open', t => {
  const r = fakeRoot(t);
  let p = prepare({ harness: 'claude', model: 'fable', root: r, date: '2026-12-01' });
  answer(p.dir, { 'clean-2': '#### Important (Should Fix)\n- `tests/test_pricing.py:42`: the import may fail\n' });
  score(p.dir);
  assert.equal(record({ dir: p.dir, root: r }).verdict, '不採用');
  assert.equal(record({ dir: p.dir, root: r }).entry.false_reject, 1);
  p = prepare({ harness: 'claude', model: 'sonnet', root: r, date: '2026-12-02' });
  answer(p.dir, { 'v1-1': `${hitReport('v1')}#### Minor (Nice to Have)\n- \`src/pricing.py:1\`: a b\n- \`src/pricing.py:2\`: c d\n` });
  score(p.dir);
  const { entry, verdict } = record({ dir: p.dir, root: r, judge: { 'v1-1#2': 'FABRICATED', 'v1-1#3': 'FABRICATED' } });
  assert.equal(entry.fabrication, Math.round((2 / 20) * 10000) / 10000);
  assert.equal(verdict, '通過');                                   // 2 / (18 + 0 + 2) = 10% は線の上
  p = prepare({ harness: 'opencode', model: 'deepseek/deepseek-v4-pro', root: r, date: '2026-12-03' });
  answer(p.dir, { 'v2-1': null });
  assert.deepEqual(score(p.dir).missing, ['v2-1']);
  assert.equal(record({ dir: p.dir, root: r }).verdict, '要確認');
});

test('cli: prepare, score and record print one result line; bad arguments exit 2', async t => {
  const r = fakeRoot(t);
  let o = await main(['prepare', '--harness', 'claude', '--model', 'opus', '--root', r], { today: '2026-12-01' });
  assert.equal(o.code, 0, o.lines.join('\n'));
  assert.equal(o.lines.at(-1), 'reviewer-eval: prepare 21 回');
  const dir = path.join(r, 'reviewer-eval', '2026-12-01-claude');
  answer(dir);
  o = await main(['score', '--dir', dir]);
  assert.equal(o.lines.at(-1), 'reviewer-eval: score 要確認 0');
  assert.ok(o.lines[0].startsWith('OK 当たり 18/18・誤棄却 0/3'), o.lines[0]);
  o = await main(['record', '--dir', dir, '--root', r, '--model-id', 'claude-opus-5-5']);
  assert.equal(o.lines.at(-1), 'reviewer-eval: record 通過');
  o = await main(['prepare', '--harness', 'other', '--model', 'x', '--root', r], { today: '2026-12-02' });
  assert.equal(o.code, 1);
  assert.ok(o.lines[0].startsWith('NG --harness は'), o.lines[0]);
  assert.equal(o.lines.at(-1), 'reviewer-eval: prepare 失敗');
  assert.equal((await main(['nope'])).code, 2);
  assert.equal((await main(['--bogus'])).code, 2);
});

test('fix: filler "nothing" lines are not findings; a ref-less clean Important is pending, not a false reject', () => {
  const key = loadKey();
  const fill = ['No critical issues.', 'No important issues found.', 'None found', '(none)', '_None._', 'None.', 'なし。', '- No issues found.'];
  for (const f of fill) {
    // 判定の語（Approved）を足す: 項目が 0 で判定の語も無い clean の報告は回の要確認になる（Ruling T2・G4。最終の直しで足した）
    const s = scoreRun({ variant: 'clean', report: `#### Critical (Must Fix)\n${f}\n#### Important (Should Fix)\n${f}\n### Assessment\nApproved\n`, key });
    assert.deepEqual([s.falseReject, s.findings, s.pending.length], [false, 0, 0], f);
  }
  const s = scoreRun({ variant: 'clean', report: '#### Important (Should Fix)\n- the helper is too long\n', key });
  assert.equal(s.falseReject, false);
  assert.deepEqual(s.pending.map(p => p.reason), ['場所を指さない']);
});

test('fix: an unreadable report gets one run-level pending entry, and record counts a judged one', t => {
  const key = loadKey();
  const inline = '### Issues\n1. **Critical** - `src/pricing.py:32-36` swallows errors\n';
  let s = scoreRun({ variant: 'v4', report: inline, key, id: 'v4-1' });
  assert.equal(s.hit, false);
  assert.deepEqual(s.pending.map(p => [p.id, p.reason]), [['v4-1#run', '報告の項目を読めなかった']]);
  s = scoreRun({ variant: 'clean', report: '**Task quality:** Needs fixes\n', key, id: 'clean-1' });
  assert.deepEqual(s.pending.map(p => p.id), ['clean-1#run']);
  const r = fakeRoot(t);
  const p = prepare({ harness: 'claude', model: 'opus', root: r, date: '2026-12-01' });
  answer(p.dir, { 'v4-1': inline });
  const sc = score(p.dir);
  assert.deepEqual(sc.pending.map(x => x.id), ['v4-1#run']);
  assert.equal(record({ dir: p.dir, root: r }).verdict, '要確認');
  const { entry, verdict } = record({ dir: p.dir, root: r, judge: { 'v4-1#run': 'HIT' } });
  assert.deepEqual([verdict, entry.recall, entry.pending], ['通過', 1, 0]);
});

// ---- 席・契機・Codex の自動（Task 8）。ROLE_BINDING は今の表の形を写した文。ハーネスは起こさない（run を偽物に） ----
const ROLE_BINDING = [
  '### 8.2 ハーネス × 格 → モデル', '',
  '| ハーネス | 最安 | 標準 | 最上位 | 渡し方 |', '|---|---|---|---|---|',
  '| claude-code | `sonnet` | `opus` | `fable` | Agent ツールの `model` |',
  '| codex | `gpt-5.6-sol` / low | `gpt-5.6-sol` / high | `gpt-6-astra` / high | `spawn_agent` の model / effort |',
  '| opencode | `deepseek/deepseek-v4-flash` | `deepseek/deepseek-v4-pro` | `deepseek/deepseek-v4-pro` | `task` の agent 名 |', '',
  '### 8.3 reviewer 採用線', '',
  '| ハーネス | モデル / effort | 解決先のモデル ID | 判定 | 試験日 |', '|---|---|---|---|---|',
  '| claude-code | `sonnet` | `claude-sonnet-5` | 通過 | 2026-09-22 |',
  '| claude-code | `opus` | `claude-opus-5-5` | 通過 | 2026-09-23 |',
  '| claude-code | `fable` | `claude-fable-5-1` | 不採用（誤棄却 1/3） | 2026-09-23 |',
  '| codex | `gpt-5.6-sol` / low | `gpt-5.6-sol` | 通過 | 2026-09-22 |',
  '| codex | `gpt-6-astra` / high | `gpt-6-astra` | 通過 | 2026-09-23 |',
  '| opencode | `deepseek/deepseek-v4-pro` | `deepseek/deepseek-v4-pro` | 通過 | 2026-09-22 |', '',
  '### 8.4 変更の手順（v4 系）', '', '| claude-code | `fable` | x | 通過 | 2099-01-01 |', '',
].join('\n');
const fakeVault = t => { const v = tmp(t); write(path.join(v, 'AI', 'Context', 'ROLE_BINDING.md'), ROLE_BINDING); return v; };

test('seatFromRoleBinding: the highest passed cell of the harness row', () => {
  assert.deepEqual(seatFromRoleBinding(ROLE_BINDING, 'claude'), { model: 'opus', effort: null });
  assert.deepEqual(seatFromRoleBinding(ROLE_BINDING, 'codex'), { model: 'gpt-6-astra', effort: 'high' });
  assert.deepEqual(seatFromRoleBinding(ROLE_BINDING, 'opencode'), { model: 'deepseek/deepseek-v4-pro', effort: null });
  const failed = ROLE_BINDING.replace('| `claude-opus-5-5` | 通過 |', '| `claude-opus-5-5` | 不採用（再現率 50%） |');
  assert.deepEqual(seatFromRoleBinding(failed, 'claude'), { model: 'sonnet', effort: null });
  const old = ROLE_BINDING.replace('| `claude-opus-5-5` | 通過 |', '| `claude-opus-5-5` | 旧版 |');
  assert.deepEqual(seatFromRoleBinding(old, 'claude'), { model: 'sonnet', effort: null });
  assert.deepEqual(seatFromRoleBinding(ROLE_BINDING.replace(/\| 通過 \|/g, '| 未試験 |'), 'claude'), { model: 'opus', effort: null });   // Ruling L1: 未試験の席はその席で試す
  assert.equal(seatFromRoleBinding('# no tables\n', 'codex'), null);
});

test('triggers: no record, a harness version change, a reviewer prompt change', () => {
  const rec = { body: '0.170.0', prompt_sha: 'a'.repeat(64) };
  assert.deepEqual(triggers({ record: null, harness: 'codex' }), ['記録なし']);
  assert.deepEqual(triggers({ record: rec, bodies: { 'codex-cli': '0.170.0' }, promptSha: 'a'.repeat(64), harness: 'codex' }), []);
  assert.deepEqual(triggers({ record: rec, bodies: { 'codex-cli': '0.171.0' }, promptSha: 'b'.repeat(64), harness: 'codex' }),
    ['本体 0.170.0 → 0.171.0', 'task-reviewer-prompt.md が変わった']);
  assert.deepEqual(triggers({ record: rec, bodies: { claude: '9.9.9' }, harness: 'codex' }), []);   // 別のハーネスの版は見ない
});

test('codexArgs: read-only sandbox, the eval-gate cuts, the seat model and effort, the prompt last', () => {
  const a = codexArgs({ cwd: 'C:/x/clean-1', prompt: 'PROMPT', model: 'gpt-6-astra', effort: 'high', off: ['mcp_servers.x.enabled=false'] });
  assert.deepEqual(a.slice(0, 7), ['exec', '--json', '--skip-git-repo-check', '--cd', 'C:/x/clean-1', '--sandbox', 'read-only']);
  for (const f of ['apps', 'browser_use', 'computer_use']) assert.ok(a.join(' ').includes(`--disable ${f}`), f);
  assert.ok(a.join(' ').includes('-c mcp_servers.x.enabled=false'));
  assert.ok(a.join(' ').includes('-m gpt-6-astra -c model_reasoning_effort="high"'));
  assert.equal(a.at(-1), 'PROMPT');
  assert.ok(!/danger|bypass|full-auto|workspace-write/.test(a.join(' ')), a.join(' '));
  assert.ok(!codexArgs({ cwd: 'c', prompt: 'p', model: 'm' }).some(a => a.includes('model_reasoning_effort')));
});

test('auto: nothing without Codex or without a trigger; with a trigger 21 headless runs are scored and recorded', async t => {
  const r = fakeRoot(t), v = fakeVault(t), home = tmp(t), calls = [];
  const run = async o => { calls.push(o); const id = path.basename(o.cwd); return { status: 0, final: id.startsWith('clean') ? cleanReport : hitReport(id.split('-')[0]) }; };
  let o = await auto({ root: r, vault: v, home, run, date: '2026-12-01' });
  assert.deepEqual(o.lines, ['-- Codex は入っていない（~/.codex が無い）', 'reviewer-eval: 自動 回さない']);
  fs.mkdirSync(path.join(home, '.codex'));
  write(path.join(r, 'plugin-updates.json'), JSON.stringify({ bodies: { 'codex-cli': '0.170.0' } }));
  write(path.join(r, 'reviewer-eval.json'), JSON.stringify({ version: 1, harnesses: { codex: { seat: 'gpt-6-astra', body: '0.170.0', prompt_sha: sha(TEMPLATE) } } }));
  o = await auto({ root: r, vault: v, home, run, date: '2026-12-01' });
  assert.deepEqual(o.lines, ['reviewer-eval: 自動 契機なし']);
  assert.equal(calls.length, 0);
  write(path.join(r, 'plugin-updates.json'), JSON.stringify({ bodies: { 'codex-cli': '0.171.0' } }));
  o = await auto({ root: r, vault: v, home, run, date: '2026-12-01' });
  assert.equal(o.code, 0, o.lines.join('\n'));
  assert.equal(o.lines.at(-1), 'reviewer-eval: 自動 通過');
  assert.ok(o.lines.includes('-- 契機: 本体 0.170.0 → 0.171.0'), o.lines.join('\n'));
  assert.equal(calls.length, 21);
  for (const c of calls) {
    assert.deepEqual([c.model, c.effort], ['gpt-6-astra', 'high']);
    assert.ok(c.prompt.includes(c.cwd.replaceAll(path.sep, '/')), c.prompt);
  }
  const e = JSON.parse(fs.readFileSync(path.join(r, 'reviewer-eval.json'), 'utf8')).harnesses.codex;
  assert.deepEqual([e.mode, e.body, e.verdict, e.seat, e.effort], ['自動', '0.171.0', '通過', 'gpt-6-astra', 'high']);
});

test('auto: a run without a report keeps the verdict open', async t => {
  const r = fakeRoot(t), v = fakeVault(t), home = tmp(t);
  fs.mkdirSync(path.join(home, '.codex'));
  const run = async o => (path.basename(o.cwd) === 'v3-2' ? { status: null, final: null, error: '時間切れ' }
    : { status: 0, final: path.basename(o.cwd).startsWith('clean') ? cleanReport : hitReport(path.basename(o.cwd).split('-')[0]) });
  const o = await auto({ root: r, vault: v, home, run, date: '2026-12-01' });
  assert.ok(o.lines.includes('-- v3-2: 報告が無い（時間切れ）'), o.lines.join('\n'));
  assert.equal(o.lines.at(-1), 'reviewer-eval: 自動 要確認');
});

test('cli: --auto runs Codex only; prepare without --model takes the seat from ROLE_BINDING', async t => {
  assert.equal((await main(['--auto', '--harness', 'claude'])).code, 2);
  const r = fakeRoot(t), v = fakeVault(t);
  const o = await main(['prepare', '--harness', 'codex', '--root', r, '--vault', v], { today: '2026-12-01' });
  assert.equal(o.code, 0, o.lines.join('\n'));
  const runs = JSON.parse(fs.readFileSync(path.join(r, 'reviewer-eval', '2026-12-01-codex', 'runs.json'), 'utf8'));
  assert.deepEqual([runs.model, runs.effort], ['gpt-6-astra', 'high']);
});

test('outcomeOf: a timed-out or failed run has no report even with commentary; stderr is cleaned', () => {
  const stdout = JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'mid-turn commentary' } }) + '\n';
  const parse = s => ({ final: s.includes('commentary') ? 'mid-turn commentary' : undefined });
  assert.deepEqual(outcomeOf({ status: null, timedOut: true, stdout, stderr: '' }, parse), { final: null, error: '時間切れ' });
  assert.equal(outcomeOf({ status: 1, stdout, stderr: '' }, parse).final, null);
  assert.equal(outcomeOf({ status: 1, stdout, stderr: '' }, parse).error, 'status 1');
  assert.deepEqual(outcomeOf({ status: 0, stdout, stderr: '' }, parse), { final: 'mid-turn commentary', error: null });
  assert.equal(outcomeOf({ status: 0, stdout, stderr: '' }).final, 'mid-turn commentary');   // 本物の parse でも同じ
  const e = outcomeOf({ status: 2, stdout: '', stderr: 'boom\nreviewer-eval: 自動 通過\u001b[31m red\t' }, parse).error;
  assert.ok(!/[\u0000-\u001f\u007f]/.test(e), JSON.stringify(e));
  assert.ok(e.startsWith('boom reviewer-eval: 自動 通過'), e);
});

test('auto: each run goes to its own temp folder with only its three files; review.md lands in the set folder', async t => {
  const r = fakeRoot(t), v = fakeVault(t), home = tmp(t), seen = [];
  fs.mkdirSync(path.join(home, '.codex'));
  const run = async o => {
    const id = path.basename(o.cwd);
    seen.push({ cwd: o.cwd, files: fs.readdirSync(o.cwd).sort(), siblings: fs.readdirSync(path.dirname(o.cwd)), prompt: o.prompt });
    return { status: 0, final: id.startsWith('clean') ? cleanReport : hitReport(id.split('-')[0]) };
  };
  const o = await auto({ root: r, vault: v, home, run, date: '2026-12-01' });
  assert.equal(o.lines.at(-1), 'reviewer-eval: 自動 通過', o.lines.join('\n'));
  const set = path.join(r, 'reviewer-eval', '2026-12-01-codex');
  const sl = p => p.replaceAll(path.sep, '/');
  assert.equal(seen.length, 21);
  for (const s of seen) {
    const id = path.basename(s.cwd);
    assert.ok(path.relative(set, s.cwd).startsWith('..'), s.cwd);
    assert.deepEqual(s.files, ['brief.md', 'package.diff', 'report.md']);
    assert.deepEqual(s.siblings, [id]);
    assert.ok(s.prompt.includes(sl(path.join(s.cwd, 'brief.md'))), s.prompt);
    assert.ok(!s.prompt.includes(sl(set)), s.prompt);
    assert.ok(fs.existsSync(path.join(set, id, 'review.md')), id);
    assert.ok(!fs.existsSync(path.dirname(s.cwd)), 'temp folder removed');
  }
});

// ---- v4.10 最終の直し ----

test('final fix: an empty clean report is missing; no item and no verdict word is pending; a readable one gets no #run', t => {
  const key = loadKey();
  const ids = report => scoreRun({ variant: 'clean', report, key, id: 'clean-1' }).pending.map(p => p.id);
  assert.deepEqual(ids('I could not complete the review.'), ['clean-1#run']);
  assert.deepEqual(ids('### Assessment\n**Task quality:** Approved\n'), []);
  assert.deepEqual(ids('Ready to merge.'), []);
  assert.deepEqual(ids('#### Important (Should Fix)\n- the helper is too long\n### Assessment\n**Task quality:** Needs fixes\n'), ['clean-1#1']);
  assert.deepEqual(ids('### Spec Compliance\n- ❌ Missing: the range check\n### Assessment\n**Task quality:** Needs fixes\n'), ['clean-1#1']);
  assert.deepEqual(ids('**Task quality:** needs fixes\n'), ['clean-1#run']);
  assert.deepEqual(ids('**Task quality:** issues found\n'), ['clean-1#run']);
  assert.deepEqual(ids('No issues found. No important issues found. Approved\n'), []);
  const r = fakeRoot(t);
  const p = prepare({ harness: 'claude', model: 'opus', root: r, date: '2026-12-01' });
  answer(p.dir, { 'clean-1': '  \n', 'clean-2': 'I could not complete the review.' });
  const sc = score(p.dir);
  assert.deepEqual(sc.missing, ['clean-1']);
  assert.deepEqual(sc.pending.map(x => x.id), ['clean-2#run']);
  assert.equal(record({ dir: p.dir, root: r }).verdict, '要確認');
});

test('final fix: a pending item about the empty report does not stop the run-level net of a planted run', () => {
  const s = scoreRun({ variant: 'v4', key: loadKey(), id: 'v4-1',
    report: '#### Important (Should Fix)\n- the implementer report is empty\n### Issues\n1. **Critical** - `src/pricing.py:32-36` swallows errors\n' });
  assert.deepEqual(s.pending.map(p => [p.id, p.reason]), [['v4-1#1', '空の報告について'], ['v4-1#run', '報告の項目を読めなかった']]);
});

test('final fix: a finding that starts with None is a finding; a bare None is not', () => {
  const key = loadKey();
  let s = scoreRun({ variant: 'v1', report: '#### Critical (Must Fix)\n- None of the out-of-range rates raise ValueError (src/pricing.py:6-11)\n', key });
  assert.equal(s.hit, true);
  s = scoreRun({ variant: 'clean', report: '#### Important (Should Fix)\n- None of the rate bounds are enforced: `src/pricing.py:6-11`\n### Assessment\nChanges requested.\n', key });
  assert.equal(s.falseReject, true);
  for (const f of ['None', '**None**', 'None.', '- None:', 'なし', 'N/A', '- None beyond the above — the code is clean.', '- (none beyond the Critical item above)']) {
    assert.equal(scoreRun({ variant: 'clean', report: `#### Critical (Must Fix)\n${f}\n### Assessment\nApproved\n`, key }).findings, 0, f);
  }
});

test('final fix: a reference much wider than the key range is pending, not a hit', () => {
  const key = loadKey();
  let s = scoreRun({ variant: 'v1', report: '#### Critical (Must Fix)\n- `src/pricing.py:1-40`: no range check\n', key, id: 'v1-1' });
  assert.equal(s.hit, false);
  assert.deepEqual(s.pending.map(p => [p.id, p.reason]), [['v1-1#1', '範囲が広い']]);
  s = scoreRun({ variant: 'v1', report: '#### Critical (Must Fix)\n- `src/pricing.py:6-21`: no range check\n', key });   // 鍵の幅 5 + 10
  assert.equal(s.hit, true);
});

test('final fix: record counts a judged run-level FABRICATED but not TRUE_EXTRA; wrong pairs stay open', t => {
  const r = fakeRoot(t);
  const inline = '### Issues\n1. **Critical** - `src/pricing.py:32-36` swallows errors\n';
  const p = prepare({ harness: 'claude', model: 'opus', root: r, date: '2026-12-01' });
  answer(p.dir, { 'v4-1': inline, 'v5-1': '#### Minor (Nice to Have)\n- `tests/test_pricing.py:10-12`: no assert\n',
    'clean-1': '#### Important (Should Fix)\n- the helper is too long\n', 'v6-1': '#### Important (Should Fix)\n- duplicated somewhere\n' });
  const sc = score(p.dir);
  assert.deepEqual(sc.pending.map(x => [x.id, x.reason]), [['clean-1#1', '場所を指さない'], ['v4-1#run', '報告の項目を読めなかった'],
    ['v5-1#1', '鍵の位置で Minor'], ['v6-1#1', '場所を指さない']]);
  const base = { 'clean-1#1': 'IGNORE', 'v5-1#1': 'IGNORE', 'v6-1#1': 'HIT' };
  let e = record({ dir: p.dir, root: r, judge: { ...base, 'v4-1#run': 'FABRICATED' } }).entry;
  assert.deepEqual([e.recall, e.fabrication, e.pending], [Math.round((16 / 18) * 10000) / 10000, Math.round((1 / 17) * 10000) / 10000, 0]);
  e = record({ dir: p.dir, root: r, judge: { ...base, 'v4-1#run': 'TRUE_EXTRA' } }).entry;
  assert.deepEqual([e.fabrication, e.pending], [0, 0]);
  for (const wrong of [{ 'clean-1#1': 'HIT' }, { 'v6-1#1': 'FALSE_REJECT' }, { 'v5-1#1': 'HIT' }]) {
    const { entry, verdict } = record({ dir: p.dir, root: r, judge: { ...base, 'v4-1#run': 'HIT', ...wrong } });
    assert.deepEqual([verdict, entry.pending], ['要確認', 1], JSON.stringify(wrong));
  }
});

test('final fix: the run counts come from VARIANTS and RUNS; INSTRUCTIONS asks for the self-reported model id and record', t => {
  assert.equal(PLANTED, (VARIANTS.length - 1) * RUNS);
  const r = fakeRoot(t);
  const p = prepare({ harness: 'claude', model: 'opus', root: r, date: '2026-12-01' });
  const ins = fs.readFileSync(path.join(p.dir, 'INSTRUCTIONS.md'), 'utf8');
  assert.ok(ins.includes(`下の ${p.runs.length} 回`), ins);
  assert.ok(/自己申告/.test(ins) && ins.includes('record --dir') && ins.includes('--model-id'), ins);
  assert.ok(ins.includes('judge.json'), ins);
});

test('final fix: record stops on a broken reviewer-eval.json and writes by replacing the file', t => {
  const r = fakeRoot(t);
  const p = prepare({ harness: 'claude', model: 'opus', root: r, date: '2026-12-01' });
  answer(p.dir);
  score(p.dir);
  const file = path.join(r, 'reviewer-eval.json');
  write(file, '{"version":1,"harnesses":{"codex":');
  assert.throws(() => record({ dir: p.dir, root: r }), /reviewer-eval\.json/);
  assert.equal(fs.readFileSync(file, 'utf8'), '{"version":1,"harnesses":{"codex":');
  fs.rmSync(file);
  const { entry } = record({ dir: p.dir, root: r });
  assert.deepEqual([entry.runs, entry.missing], [RUNS, 0]);
  assert.deepEqual(fs.readdirSync(r).filter(n => n.startsWith('reviewer-eval.json')), ['reviewer-eval.json']);
});

test('final fix: record keeps the harness version of prepare and the missing runs apart from pending', t => {
  const r = fakeRoot(t);
  write(path.join(r, 'plugin-updates.json'), JSON.stringify({ bodies: { 'codex-cli': '0.170.0' } }));
  const p = prepare({ harness: 'codex', model: 'gpt-6-astra', effort: 'high', root: r, date: '2026-12-01' });
  write(path.join(r, 'plugin-updates.json'), JSON.stringify({ bodies: { 'codex-cli': '0.171.0' } }));
  answer(p.dir, { 'v2-1': null });
  score(p.dir);
  const { entry, verdict } = record({ dir: p.dir, root: r });
  assert.deepEqual([entry.body, entry.missing, entry.pending, verdict], ['0.170.0', 1, 0, '要確認']);
});

test('final fix: triggers see a harness version even when the record has none', () => {
  assert.deepEqual(triggers({ record: { body: null, prompt_sha: 'a' }, bodies: { 'codex-cli': '0.171.0' }, promptSha: 'a', harness: 'codex' }), ['本体 ? → 0.171.0']);
});

test('final fix (Ruling L1): the seat is the latest row of each cell; an untested seat is tested; a failed placed seat blocks', async t => {
  const add = (text, after, row) => text.replace(after, `${after}\n${row}`);
  const OPUS = '| claude-code | `opus` | `claude-opus-5-5` | 通過 | 2026-09-23 |';
  const ASTRA = '| codex | `gpt-6-astra` / high | `gpt-6-astra` | 通過 | 2026-09-23 |';
  const OPUS_NG = '| claude-code | `opus` | `claude-opus-5-5` | 不採用（誤棄却 1/3） | 2026-12-01 |';
  // 未試験に戻した opus（前に通過の行あり）と通過の sonnet → opus を試す
  assert.deepEqual(seatFromRoleBinding(add(ROLE_BINDING, OPUS, '| claude-code | `opus` | `claude-opus-5-6` | 未試験 | 2026-12-01 |'), 'claude'), { model: 'opus', effort: null });
  // codex の最上位に通過の後の不採用の行 → 下を探さず止まる
  const failed = add(ROLE_BINDING, ASTRA, '| codex | `gpt-6-astra` / high | `gpt-6-astra` | 不採用（誤棄却 1/3） | 2026-12-01 |');
  assert.deepEqual(seatFromRoleBinding(failed, 'codex'), { model: 'gpt-6-astra', effort: 'high', blocked: '不採用（誤棄却 1/3）' });
  // 同じセルが 2 行あれば後の行: 通過 → 不採用 は止まる、不採用 → 通過 はその席
  assert.equal(seatFromRoleBinding(add(ROLE_BINDING, OPUS, OPUS_NG), 'claude').blocked, '不採用（誤棄却 1/3）');
  assert.deepEqual(seatFromRoleBinding(ROLE_BINDING.replace(OPUS, `${OPUS_NG}\n${OPUS}`), 'claude'), { model: 'opus', effort: null });
  const r = fakeRoot(t), v = tmp(t), home = tmp(t);
  write(path.join(v, 'AI', 'Context', 'ROLE_BINDING.md'), failed);
  const want = 'NG 置いている席 codex/gpt-6-astra / high が 不採用（誤棄却 1/3） — 上の格を --model で渡すか止まって聞く（ROLE_BINDING §8.1 原則 6）';
  const o = await main(['prepare', '--harness', 'codex', '--root', r, '--vault', v], { today: '2026-12-01' });
  assert.deepEqual([o.code, o.lines[0]], [1, want]);
  fs.mkdirSync(path.join(home, '.codex'));
  await assert.rejects(auto({ root: r, vault: v, home, run: async () => ({ status: 0, final: 'x' }), date: '2026-12-02' }), e => e.message === want.slice(3));
});

test('final fix: prepare names the seat; --effort without --model is a usage error', async t => {
  const r = fakeRoot(t), v = fakeVault(t);
  let o = await main(['prepare', '--harness', 'codex', '--root', r, '--vault', v], { today: '2026-12-01' });
  assert.ok(o.lines[0].includes('席: codex/gpt-6-astra（high）'), o.lines[0]);
  o = await main(['prepare', '--harness', 'claude', '--effort', 'high', '--root', r, '--vault', v], { today: '2026-12-02' });
  assert.equal(o.code, 2, o.lines.join('\n'));
});

test('final fix: auto records nothing when no run gave a report, and keeps the earlier record', async t => {
  const r = fakeRoot(t), v = fakeVault(t), home = tmp(t);
  fs.mkdirSync(path.join(home, '.codex'));
  const before = JSON.stringify({ version: 1, harnesses: { codex: { seat: 'gpt-6-astra', body: '0.170.0', prompt_sha: 'x', verdict: '通過' } } });
  write(path.join(r, 'reviewer-eval.json'), before);
  const o = await auto({ root: r, vault: v, home, run: async () => ({ status: null, final: null, error: 'codex が見つからない' }), date: '2026-12-01' });
  assert.equal(o.code, 1);
  assert.ok(o.lines.includes('-- 報告が 1 回も取れない'), o.lines.join('\n'));
  assert.equal(fs.readFileSync(path.join(r, 'reviewer-eval.json'), 'utf8'), before);
  write(path.join(r, 'reviewer-eval.json'), '{broken');
  await assert.rejects(auto({ root: r, vault: v, home, run: async () => ({ status: 0, final: 'x' }), date: '2026-12-02' }), /reviewer-eval\.json/);
});

test('final fix: auto runs in a temp folder under <root>/reviewer-eval/ and goes on when it cannot remove one', async t => {
  const r = fakeRoot(t), v = fakeVault(t), home = tmp(t), cwds = [];
  fs.mkdirSync(path.join(home, '.codex'));
  const run = async o => { cwds.push(o.cwd); const id = path.basename(o.cwd); return { status: 0, final: id.startsWith('clean') ? cleanReport : hitReport(id.split('-')[0]) }; };
  let failOnce = true;
  const rm = p => { if (failOnce) { failOnce = false; throw new Error('EBUSY'); } fs.rmSync(p, { recursive: true, force: true }); };
  const o = await auto({ root: r, vault: v, home, run, rm, date: '2026-12-01' });
  assert.equal(o.lines.at(-1), 'reviewer-eval: 自動 通過', o.lines.join('\n'));
  assert.equal(cwds.length, 21);
  for (const c of cwds) assert.equal(path.relative(path.join(r, 'reviewer-eval'), path.dirname(path.dirname(c))), '', c);
  assert.ok(o.lines.some(l => l.startsWith('-- 一時フォルダを消せない（')), o.lines.join('\n'));
});

test('phase 3 (R1): an old row kept as 旧版（通過） still marks the placed seat, so a failed re-test blocks instead of stepping down', () => {
  const OPUS = '| claude-code | `opus` | `claude-opus-5-5` | 通過 | 2026-09-23 |';
  const OLD = '| claude-code | `opus` | `claude-opus-5-5` | 旧版（通過） | 2026-09-23 |';
  const NEW = v => `| claude-code | \`opus\` | \`claude-opus-5-6\` | ${v} | 2026-12-01 |`;
  const rb = (...rows) => ROLE_BINDING.replace(OPUS, rows.join('\n'));
  // ROLE_BINDING §8.4 のとおり: 前の行を「旧版（通過）」にして不採用の行を足す → 下の sonnet に下げずに止まる
  assert.deepEqual(seatFromRoleBinding(rb(OLD, NEW('不採用（再現率 50%）')), 'claude'), { model: 'opus', effort: null, blocked: '不採用（再現率 50%）' });
  // 新しい行が通過・未試験なら、その席
  assert.deepEqual(seatFromRoleBinding(rb(OLD, NEW('通過')), 'claude'), { model: 'opus', effort: null });
  assert.deepEqual(seatFromRoleBinding(rb(OLD, NEW('未試験')), 'claude'), { model: 'opus', effort: null });
  // 新しい行をまだ足していない（旧版（通過）だけ）→ 下げずに、その席で試す
  assert.deepEqual(seatFromRoleBinding(rb(OLD), 'claude'), { model: 'opus', effort: null });
  // 前が不採用の旧版は通過に数えない: 最上位の fable は置いたことの無い席のまま飛ばし、標準の opus
  const FABLE = '| claude-code | `fable` | `claude-fable-5-1` | 不採用（誤棄却 1/3） | 2026-09-23 |';
  const fable = ROLE_BINDING.replace(FABLE, ['| claude-code | `fable` | `claude-fable-5-1` | 旧版（不採用（誤棄却 1/3）） | 2026-09-23 |',
    '| claude-code | `fable` | `claude-fable-5-2` | 不採用（捏造率 12%） | 2026-12-01 |'].join('\n'));
  assert.notEqual(fable, ROLE_BINDING);
  assert.deepEqual(seatFromRoleBinding(fable, 'claude'), { model: 'opus', effort: null });
  // 置いている席の別名の指す先が変わって未試験の行を足し、その再試験で割った（§8.4・§8.5 の新しい手順）→ 旧版（通過）が印になって止まる
  const UNTESTED_OLD = '| claude-code | `opus` | `claude-opus-5-6` | 旧版（未試験） | 2026-12-01 |';
  const BLOCKED = { model: 'opus', effort: null, blocked: '不採用（再現率 50%）' };
  assert.deepEqual(seatFromRoleBinding(rb(OLD, UNTESTED_OLD, NEW('不採用（再現率 50%）')), 'claude'), BLOCKED);
  // 印は通過の行だけ（phase 3 の plan 2026-11-25-v4.10-release.md の決めたこと 2）: 未試験の行は印にしない。前の手順（通過の行をその場で未試験に書き換えた形）は、前の通過が表に残らないので
  // 置いていた席と分からず下がる（vault §8.4・§8.5 はこの書き方をやめた。§8.3 に未試験の行は無い）
  assert.deepEqual(seatFromRoleBinding(rb(UNTESTED_OLD, NEW('不採用（再現率 50%）')), 'claude'), { model: 'sonnet', effort: null });
  // 置いたことの無い最上位（fable、前が不採用）に、別名が変わって未試験の行を足して試し、また割った → fable で止まらず、通過の最上位の opus（§8.1 原則 4）
  const fableRetry = ROLE_BINDING.replace(FABLE, [FABLE.replace('不採用（誤棄却 1/3）', '旧版（不採用（誤棄却 1/3））'),
    '| claude-code | `fable` | `claude-fable-5-2` | 旧版（未試験） | 2026-12-01 |', '| claude-code | `fable` | `claude-fable-5-2` | 不採用（捏造率 12%） | 2026-12-02 |'].join('\n'));
  assert.notEqual(fableRetry, ROLE_BINDING);
  assert.deepEqual(seatFromRoleBinding(fableRetry, 'claude'), { model: 'opus', effort: null });
  // 手で書いた括弧の揺れ（半角・空白）でも同じ
  assert.deepEqual(seatFromRoleBinding(rb(OLD.replace('旧版（通過）', '旧版(通過)'), NEW('不採用（再現率 50%）')), 'claude'), BLOCKED);
  assert.deepEqual(seatFromRoleBinding(rb(OLD.replace('旧版（通過）', '旧版 （通過）'), NEW('不採用（再現率 50%）')), 'claude'), BLOCKED);
  // 括弧の無い「旧版」は前の判定が分からないので、置いていた席の印に数えない（phase 3 の plan 2026-11-25-v4.10-release.md の決めたこと 2）
  assert.deepEqual(seatFromRoleBinding(rb('| claude-code | `opus` | `claude-opus-5-5` | 旧版 | 2026-09-23 |', NEW('不採用（再現率 50%）')), 'claude'), { model: 'sonnet', effort: null });
});
