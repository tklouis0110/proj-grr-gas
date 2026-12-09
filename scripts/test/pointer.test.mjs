// v4.4: the pointer pre-answers the superpowers stops PROCESS §11.3 lets go, and the entry docs follow.
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('the pointer pre-answers the superpowers stops PROCESS §11.3 lets go, closes in two steps and runs to the milestone phase (v4.4)', () => {
  const p = read('scripts/pointer.template.md');
  for (const w of ['節目の phase まで', '前もっての答え', 'writing-plans の Execution Handoff', 'brainstorming の HARD-GATE', 'finishing-a-development-branch',
    '`git pull` を飛ばす', 'using-git-worktrees', 'main・master', 'PROCESS §11.4', 'controller から dispatch された子', '1〜5 は plan が終わるたびに',
    'セッションを畳ませる', 'PROCESS §2・§5・§6.6・§6.8・§10・§11','実行の前に dry-run', 'plans/_RUNS.md', 'LEARNINGS 追記（有/無）',
    'dispatching-parallel-agents', '⑤ を待たない', 'ローカルで merge する', '基準のテストが赤のときは', '<vault>/projects/__PROJECT_NAME__/plans/_RUNS.md', 'PROCESS §6.6 の 2 つの条件', '§11.4 の並列だけ'])
    assert(p.includes(w), w);
  for (const w of ['承認前に dry-run', 'G2 通過後）または executing-plans', '作業単位を畳みにいく', '1 セッション = 1 つのまとまった作業単位',
    'どちらも scripts/README の段 ⑤', 'subagent-driven-development または executing-plans の子', 'G2 前は executing-plans', 'メニューを出さずに 1（', '次セッション冒頭に回す']) assert(!p.includes(w), w);
  for (const w of ['**問いの止まり**', '（区切りの止まり）', '6 は区切りで止まるときだけ行う']) assert(p.includes(w), w);
  assert(!p.includes('次の plan の締めか'));
  assert(!read('START_HERE.md').includes('1セッション = 1つのまとまった作業単位'));
  for (const f of ['README.md', 'POINTER_CLAUDE.md']) assert(read(f).includes('並列の phase'), f);
  assert(!read('POINTER_CLAUDE.md').includes('2つのツールで同時に触らない'));
  assert(!read('README.md').includes('（同時に触らない）'));
  assert(read('PROCESS.md').includes('§11.4 の並列（subagent-driven-development の「implementer を並列に出さない」）だけ'));
});

// Git Bash eats "\D" and "\s" in C:\Dev\superpowers-tp: node is not found, the check returns 1 and a healthy session
// stops at its first call. Forward slashes work in node, PowerShell, cmd and Git Bash alike.
test('the backbone check names <写し> without backslashes (v4.7)', () => {
  const line = read('scripts/pointer.template.md').split('\n').find(l => l.includes('**背骨の確かめ**'));
  assert(line, 'the pointer has no backbone check line');
  assert(line.includes('`C:/Dev/superpowers-tp`'), line);
  assert(!line.includes('\\'), line);
});

test('the backbone check shows the -- lines even when it exits 0, so the monthly update notice reaches the owner (v4.7 design-review R-01)', () => {
  const line = read('scripts/pointer.template.md').split('\n').find(l => l.includes('**背骨の確かめ**'));
  assert(line.includes('0 以外なら止まって報告する（S5）。0 でも `--` で始まる行'), line);
  assert(line.includes('最初の報告に 1 行で添える'), line);
});

test('the pointer shows unseen Rulings with a question stop and keeps the question in the Run line (v4.4)', () => {
  const p = read('scripts/pointer.template.md');
  for (const w of ['まだ見せていない Ruling と事後確認の一覧を添えて問いを出す', '一言を `問い: ` で始めて書く', '選ばずに止まって聞く。問いの止まり）']) assert(p.includes(w), w);
  for (const w of ['選ばずに止まり、節目で聞く', '前の止まりからの']) assert(!p.includes(w), w);
});

test('the pointer runs pending-work next to the backbone check in its own call, and cleans MASTER first only on 整理する (v4.9)', async () => {
  const p = read('scripts/pointer.template.md');
  const bb = p.split('\n').find(l => l.includes('**背骨の確かめ**'));
  for (const w of ['同じ組の別のツール呼び出しで（シェルでつながない）', '`node <写し>/pending-work.mjs --project __PROJECT_NAME__`',
    '`-- 未処理:` の行は最初の報告にそのまま添える', '終了コードは常に 0 で止めない', '「未処理は未確認」']) assert(bb.includes(w), w);
  const fold = p.split('\n').find(l => l.includes('**MASTER の整理**'));
  assert(fold, 'the pointer has no MASTER cleanup line');
  for (const w of ['「整理する」で終わる', '読む順の問いの聞き直しの次に', 'オーナーが整理を後にと言ったときだけ後にする',
    'MASTER §4 冒頭の引用と §6 の冒頭', '§6 から外した番号と archive に足した番号を並べる', '並列の phase では整理せず']) assert(fold.includes(w), w);
  const { lastFold, pending } = await import('../pending-work.mjs');
  const m = /`(## 整理 <日付>（§6 の残り <件数> 件）)`/.exec(fold);
  assert(m, 'the pointer names the fold heading');
  assert.deepEqual(lastFold(m[1].replace('<日付>', '2026-11-08').replace('<件数>', '12') + '\n'), { date: '2026-11-08', rest: 12 });
  assert.equal(typeof pending, 'function');
});

test('the pre-answer stops at the milestone finishing menu and merges into the production branch only on a named answer (v4.9)', () => {
  const p = read('scripts/pointer.template.md');
  const block = p.slice(p.indexOf('<!-- backbone:start'), p.indexOf('<!-- backbone:end'));
  for (const w of ['節目の phase では（並列の phase は下の「そのまま」）、最終レビューの残りが 0 でもメニューを出して止まる',
    'ローカルでも、push・PR と同じく', 'その操作を名指しして聞いた問いへの答えか、オーナーがその操作を名指しした指示を受けてから行う',
    '問いを出す前の「残りを進めて」「続けて」は、この答えにならない']) assert(block.includes(w), w);
  assert(read('PROCESS.md').includes('本番ブランチへの merge（ローカルでも。ほかの phase・トラックが切る元を変える。§11.1 の S1）'));
});

test('the pointer takes <vault> from the pending-work line and never assumes ../vault; vault-search uses the vault it is given (v4.10)', () => {
  const p = read('scripts/pointer.template.md');
  assert(!p.includes('../vault'), 'no ../vault is left in the pointer');
  const s = p.slice(p.indexOf('## vault の場所'), p.indexOf('## 読む順'));
  for (const w of ['`pending-work: vault <場所>`', '`<vault>`', 'tklouis0110/vault', 'クラウド実行時', '「vault が 2 つある」', 'pending-work が無い', '**停止してユーザーに尋ねる。**'])
    assert(s.includes(w), w);
  for (const w of ['兄弟並び', '/Users/tklouis', 'C:\\Dev\\GitHub\\vault']) assert(!s.includes(w), w);
  assert(p.includes('次の呼び出しで `git -C <vault> status --short -- projects/__PROJECT_NAME__/`'));
  assert(p.includes('`vault-search` に `<vault>` を渡して'));
  for (const f of ['.claude/agents/vault-search.md', '.codex/agents/vault-search.toml']) {
    const v = read(f);
    for (const w of ['呼び出し元が渡した vault の場所', '`../vault/.git/config`', 'tklouis0110/vault', '「vault の場所が要る」']) assert(v.includes(w), `${f}: ${w}`);
    assert(!v.includes('/Users/tklouis'), f);
  }
});
