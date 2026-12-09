// v4.4.1: APPLY_RELEASE §2.4 puts the harness files into add / same / replace / keep / stop, and the
// rest of the procedure (commit, rollback, resume) carries them. The sorting loop runs for real here.
// Run from the template root: node --test "scripts/test/*.test.mjs"
import './git-ceiling.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import * as drift from '../drift.mjs';   // v4.6: NO_CARD。名前の import にすると、足す前にこのファイルごと読み込めない

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const doc = () => fs.readFileSync(path.join(root, 'docs', 'APPLY_RELEASE.md'), 'utf8');
const slash = p => p.replace(/\\/g, '/');
function gitBash() {
  const exec = execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim();
  return process.platform === 'win32' ? path.join(exec, '..', '..', '..', 'bin', 'bash.exe') : 'bash';
}

test('APPLY_RELEASE §2.4 names the list, the five outcomes, git add, the Codex check in MASTER, and the rest of the procedure carries it (v4.4.1)', () => {
  const a = doc();
  const s = a.slice(a.indexOf('### 2.4 ハーネスの配布物'), a.indexOf('## 3. 確かめる'));
  for (const w of ['scripts/harness-files.txt', 'show "<版>:scripts/harness-files.txt"', '`lf`', '**足す**', '**置き換える**', '**残す**', '**止める**',
    '`put` は使わない', 'git -C <code> add -- <path>', '/hooks', 'MASTER「未解決事項」', 'Codex の ④ の確認: 未', 'その repo の直下で'])
    assert(s.includes(w), w);
  assert(a.includes('対象は当て札の「当てる先」に出るファイルと、APPLY_RELEASE §2.4 の一覧のパスだけ'));
  assert(a.includes('入口と §2.4 の配布物だけの変更なので変わらないはず'));
  assert(a.includes('§2.4 の配布物（足した・置き換えた・残した・止めたパスと Codex の ④ の確認）'));
  assert(a.includes('§2.4 で足したパス（当てる前に無かったもの）は checkout できない'));
  assert(a.includes('§2.4 で足したパスは未追跡なので'));
  assert.equal(a.split('追記の文書（DECISIONS・LEARNINGS・MASTER_archive・tasks/_LEDGER）').length - 1, 3, 'layout.test keeps this at 3');
  for (const w of ['status --porcelain -- <path>', 'rev-parse "HEAD:<path>"', '-- CLAUDE.md AGENTS.md <§2.4 で足した・置き換えたパス>', 'git -C <code> rm -f -- <path>', '上の checkout のパスから外し', 'log --full-history --format=%H <版>'])
    assert(a.includes(w), w);
  assert(!a.includes('上の block をもう一度回して確かめる'), 'the post-commit check reads the commit, not the working tree');
  assert(!a.includes('（Codex のターン上限 hook、verify と OpenCode の格ごとの agent の定義）'), 'the list is not copied into APPLY_RELEASE');
  for (const w of ['subagent-turn-cap.ps1` を足した・置き換えた', 'source <scratch>/fns.sh || exit 1', '--name-status', 'の template にそのパスが無かった', 'オーナーの答え（template の版で置き換える／プロジェクトの版を残す）で続け', '.opencode|', 'シェルのコマンドを 1 回打たせ']) assert(a.includes(w), w);
});

test('APPLY_RELEASE §2.4: the sorting loop sorts a real template history into add / same / replace / keep / stop (v4.4.1)', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'apply-test-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const tpl = path.join(tmp, 'tpl'), code = path.join(tmp, 'code'), scratch = path.join(tmp, 'scratch');
  for (const d of [path.join(tpl, 'scripts'), code, scratch]) fs.mkdirSync(d, { recursive: true });
  const git = (...args) => execFileSync('git', ['-C', tpl, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', ...args], { encoding: 'utf8' });
  const put = (dir, f, s) => fs.writeFileSync(path.join(dir, f), s);
  git('init', '-q');
  put(tpl, 'scripts/harness-files.txt', '# list\n\na.txt\nb.txt\nc.txt\nd.txt\ne.txt\nf.txt\nh.txt\n');
  for (const [f, s] of [['a.txt', 'a1\n'], ['b.txt', 'b1\n'], ['c.txt', 'c1\n'], ['d.txt', 'd1\n'], ['f.txt', 'f1\n'], ['h.txt', 'h1\n']]) put(tpl, f, s);
  git('add', '-A'); git('commit', '-q', '-m', 'v0'); git('tag', 'v0');
  put(tpl, 'c.txt', 'c2\n'); put(tpl, 'e.txt', 'e1\n'); put(tpl, 'f.txt', 'f2\n'); put(tpl, 'h.txt', 'h2\n');
  git('add', '-A'); git('commit', '-q', '-m', 'v1'); git('tag', 'v1');
  put(tpl, 'h.txt', 'h3\n');
  git('add', '-A'); git('commit', '-q', '-m', 'after v1');   // main ran ahead of the release being applied
  // a: missing -> add. b: same as v1 (CRLF and BOM differ only) -> same. c: the v0 copy -> replace.
  // d: project's own, template unchanged v0->v1 -> keep. e: project's own, new in v1 -> stop. f: project's own, template changed -> stop.
  // h: a copy of the commit after v1 -> stop, not replace (the history is read up to v1 only).
  put(code, 'b.txt', String.fromCharCode(0xfeff) + 'b1\r\n'); put(code, 'c.txt', 'c1\n'); put(code, 'd.txt', 'd-local\n');
  put(code, 'e.txt', 'e-local\n'); put(code, 'f.txt', 'f-local\n'); put(code, 'h.txt', 'h3\n');
  const a = doc();
  const fns = a.match(/```bash\n(# BOM と CR を落とす[\s\S]*?)```/)[1];
  fs.writeFileSync(path.join(scratch, 'fns.sh'), fns);
  const loop = a.match(/```bash\n(\s*# ハーネスの配布物を分ける[\s\S]*?)```/)[1]   // the block sits in a list item, indented
    .replaceAll('<template>', slash(tpl)).replaceAll('<code>', slash(code)).replaceAll('<scratch>', slash(scratch))
    .replaceAll('<前の版>', 'v0').replaceAll('<版>', 'v1');
  fs.writeFileSync(path.join(scratch, 'loop.sh'), loop);
  const out = execFileSync(gitBash(), [slash(path.join(scratch, 'loop.sh'))], { encoding: 'utf8' }).trim().split(/\r?\n/);
  assert.deepEqual(out, ['足す a.txt', '同じ b.txt', '置き換える c.txt', '残す d.txt', '止める e.txt', '止める f.txt', '止める h.txt']);
});

test('APPLY_RELEASE: a 当て札なし release is never applied and is skipped, the current release is compared by group, and the next ADR names the skipped release (v4.6)', () => {
  const a = doc();
  const head = a.slice(a.indexOf('**1 セッション 1 版。**'), a.indexOf('## 0. 可否と前提'));
  for (const w of ['**当て札なしの版は当てない**', '当て札なしの版は飛ばし', `\`${drift.NO_CARD}\``, 'ほかの書き方から推し量らない', '**当て札で当てうるファイル**',
    '`template_version` の行は除いて比べる', '`pre-` のタグは除く', '組の代表は組の中でいちばん古い版', '新規複製だけに効く雛形'])
    assert(head.includes(w), w);
  const s0 = a.slice(a.indexOf('## 0. 可否と前提'), a.indexOf('## 1. 採否'));
  for (const w of ['（括弧の中は除く）', '同じ版の組の同点には `=` が付かない', '**今の版が `<前の版>` と同じ版の組', '三方向マージの base は `<前の版>` のまま', '（frontmatter の版と今の版が、版の組で比べて違う）'])
    assert(s0.includes(w), w);
  assert(!a.includes('**今の版が `<前の版>` でなければ当てない**'), 'the old rule compared one release with one release');
  assert(a.includes('飛ばした当て札なしの版（1 版 1 行。例「<当て札なしの版> は当て札なしのため飛ばした」）'));
});
