#!/usr/bin/env node
// review-due — 版の前の design-review が要るかを決める（v4.10。版 α の R1。
// spec docs/superpowers/specs/2026-11-23-review-restructure-design.md §2.7）。
// 最新の docs/DESIGN_REVIEW_*.md の前書きの「対象: <起点の commit>..<見た commit>」の見た commit から、HEAD と作業ツリーまでに、
// scripts/design-docs.txt の一覧に当たるファイルが変わっていれば並べて 1、無ければ 0。報告が無い・「対象:」が無い・
// 見た commit が commit の id（7〜40 桁の 16 進）でない・この repo に無い → 理由を出して 1。一覧（design-docs.txt）は自分も一覧に持つ。
// 同じ日付の報告が複数なら、見た commit の時刻が最も新しいもの。読むだけ（git は rev-parse・diff・status・cat-file だけ）。
// 終了コードは最後の行の値と同じ。
//   node scripts/review-due.mjs [--root <template の根>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const USAGE = '使い方: node scripts/review-due.mjs [--root <template の根>]';
const REPORT = /^DESIGN_REVIEW_(\d{4}-\d{2}-\d{2}).*\.md$/;
const toSlash = p => p.replace(/\\/g, '/');

// 「対象: <起点>..<見た commit>」（全角の「：」も。行頭の「- 」とバッククォートは外す。起点はタグでもよいので最初の .. で分ける）
export function readTarget(text) {
  for (const l of text.replace(/^﻿/, '').replace(/\r\n/g, '\n').split('\n')) {
    const m = /^\s*(?:[-*]\s+)?対象\s*[:：]\s*`?([^\s`]+?)\.\.([^\s`]+?)`?\s*$/.exec(l);
    if (m) return { from: m[1], to: m[2] };
  }
  return null;
}

const COMMIT_ID = /^[0-9a-f]{7,40}$/i;

// docs の DESIGN_REVIEW_<YYYY-MM-DD>…md のうち、日付が最も新しいもの。無ければ null。
// 同じ日付が複数で root があれば、「対象:」の見た commit の committer の時刻が最も新しいもの（読めない報告は後回し）。
// 同じ時刻か root が無ければ、ファイル名の順で最後
export function latestReport(docsDir, { root, run = git } = {}) {
  let names;
  try { names = fs.readdirSync(docsDir); } catch { return null; }
  const hits = names.filter(n => REPORT.test(n))
    .sort((a, b) => REPORT.exec(a)[1].localeCompare(REPORT.exec(b)[1]) || (a < b ? -1 : a > b ? 1 : 0));
  if (!hits.length) return null;
  const same = hits.filter(n => REPORT.exec(n)[1] === REPORT.exec(hits.at(-1))[1]);
  if (same.length === 1 || root === undefined) return path.join(docsDir, hits.at(-1));
  const seenAt = n => {
    let t;
    try { t = readTarget(fs.readFileSync(path.join(docsDir, n), 'utf8')); } catch { return -1; }
    if (!t || !COMMIT_ID.test(t.to)) return -1;
    const r = run(root, ['cat-file', '-p', `${t.to}^{commit}`]);
    const m = r.status === 0 ? /^committer .* ([0-9]+) [+-][0-9]{4}$/m.exec(r.stdout) : null;
    return m ? Number(m[1]) : -1;
  };
  let best = same[0], bestAt = seenAt(best);
  for (const n of same.slice(1)) { const at = seenAt(n); if (at >= bestAt) { best = n; bestAt = at; } }
  return path.join(docsDir, best);
}

// ** は / をまたぐ、* はまたがない。ほかの字はそのまま
export function globToRegExp(pattern) {
  const esc = s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${pattern.split('**').map(p => p.split('*').map(esc).join('[^/]*')).join('.*')}$`);
}

const git = (root, args) => spawnSync('git', ['-C', root, '-c', 'core.quotePath=false', ...args], { encoding: 'utf8' });

export function due({ root, run = git }) {
  const lines = [];
  const finish = code => { lines.push(`review-due: ${code}`); return { code, lines }; };
  let patterns;
  try {
    patterns = fs.readFileSync(path.join(root, 'scripts', 'design-docs.txt'), 'utf8').replace(/\r\n/g, '\n').split('\n')
      .map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(globToRegExp);
  } catch {
    lines.push('-- review-due: scripts/design-docs.txt が読めない');
    return finish(1);
  }
  const report = latestReport(path.join(root, 'docs'), { root, run });
  if (!report) { lines.push('-- review-due: docs/DESIGN_REVIEW_*.md が無い — design-review を回す'); return finish(1); }
  const rel = toSlash(path.relative(root, report));
  const target = readTarget(fs.readFileSync(report, 'utf8'));
  if (!target) { lines.push(`-- review-due: ${rel} に「対象:」の行が無い — design-review を回して前書きに書く`); return finish(1); }
  // HEAD や枝の名前は今の位置に結び付き、報告の時の commit にならない
  if (!COMMIT_ID.test(target.to)) {
    lines.push(`-- review-due: ${rel} の見た commit ${target.to} が commit の id でない（7〜40 桁の 16 進で書く）`);
    return finish(1);
  }
  if (run(root, ['rev-parse', '--verify', '--quiet', `${target.to}^{commit}`]).status !== 0) {
    lines.push(`-- review-due: ${rel} の対象 ${target.to} がこの repo に無い`);
    return finish(1);
  }
  const diff = run(root, ['diff', '--no-renames', '--name-only', '-z', target.to, 'HEAD']);
  const st = run(root, ['status', '--no-renames', '--porcelain', '-z', '--untracked-files=all']);
  if (diff.status !== 0 || st.status !== 0) {
    lines.push(`-- review-due: git が読めない（${(diff.status !== 0 ? diff.stderr : st.stderr).trim()}）`);
    return finish(1);
  }
  const changed = new Set(diff.stdout.split('\0').filter(Boolean));
  // status -z --no-renames: 「XY <パス>」。名前の変更は古いパスの削除と新しいパスの追加として出る
  const ents = st.stdout.split('\0');
  for (const e of ents) {
    if (e.length < 4) continue;
    changed.add(e.slice(3));
  }
  const hits = [...changed].filter(p => patterns.some(re => re.test(p))).sort();
  if (!hits.length) return finish(0);
  for (const p of hits) lines.push(`-- 変わった: ${p}`);
  lines.push(`-- review-due: ${rel} の対象 ${target.to} の後に設計文書が ${hits.length} 件変わった — design-review を回す`);
  return finish(1);
}

export function main(argv) {
  let a;
  try {
    a = parseArgs({ args: argv, options: { root: { type: 'string' } } }).values;
  } catch (e) {
    return { code: 1, lines: [`-- review-due: 引数が読めない（${e?.message ?? e}。${USAGE}）`, 'review-due: 1'] };
  }
  return due({ root: path.resolve(a.root ?? path.join(HERE, '..')) });
}

// import されたとき（試験）は走らせない。Windows ではパスの大文字・小文字をそろえて比べる。
const samePath = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
const invoked = (() => {
  try { return Boolean(process.argv[1]) && samePath(fs.realpathSync(process.argv[1]), fs.realpathSync(fileURLToPath(import.meta.url))); } catch { return false; }
})();
if (invoked) {
  let r;
  try { r = main(process.argv.slice(2)); } catch (e) { r = { code: 1, lines: [`-- review-due: 止まった（${e?.message ?? e}）`, 'review-due: 1'] }; }
  for (const l of r.lines) console.log(l);
  process.exitCode = r.code;
}
