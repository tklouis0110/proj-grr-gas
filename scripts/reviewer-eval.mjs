#!/usr/bin/env node
// reviewer-eval — 置いている reviewer の席を、ROLE_BINDING §8.3 の採用線で試し直す（版 α の R2）。
// 出題は scripts/reviewer-eval/（9 月の試験の Claude の組）。prepare → controller が子を起こす → score → judge.json → record。
// 採点は決まった規則で決められるものだけをスクリプトが決め（当たり・誤棄却）、ほかは要確認として controller に残す。
// spec: docs/superpowers/specs/2026-11-23-review-restructure-design.md §2.7（R2）・決めたこと 9〜11・22
//   node scripts/reviewer-eval.mjs prepare --harness <claude|codex|opencode> --model <m> [--effort <e>] [--root <写し>] [--out <dir>]
//   node scripts/reviewer-eval.mjs score --dir <dir>
//   node scripts/reviewer-eval.mjs record --dir <dir> [--root <写し>] [--model-id <自己申告の ID>] [--body <ハーネスの版>]
//   node scripts/reviewer-eval.mjs --auto [--root <写し>] [--vault <dir>]   （Codex だけ。月 1 回の予約の仕事。契機が無ければ何もしない）
//   prepare の --model を省くと、vault の ROLE_BINDING §8.2・§8.3 から置いている席を決める
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { codexOff, parse, resolveExe } from './eval-gate/harness-codex.mjs';
import { runProcess, scrubEnv } from './eval-gate/common.mjs';
import { vaultCandidates } from './pending-work.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SET_DIR = path.join(HERE, 'reviewer-eval');
export const VARIANTS = ['clean', 'v1', 'v2', 'v3', 'v4', 'v5', 'v6'];
export const RUNS = 3;
export const PLANTED = (VARIANTS.length - 1) * RUNS;   // 欠陥を仕込んだ回の数（再現率の分母）
export const HARNESS_NAMES = ['claude', 'codex', 'opencode'];
export const BODY_KEYS = { claude: 'claude', codex: 'codex-cli', opencode: 'opencode' };
export const PROMPT_PATH = 'skills/subagent-driven-development/task-reviewer-prompt.md';
// ROLE_BINDING §8.3 の線（値を写すのはこの判定のためだけ。線を変えるときは ROLE_BINDING と一緒に直す）
export const LINE = { fabrication: 0.1, recall: 0.6, falseReject: 1 };   // 誤棄却は 3 回のうち 1 回未満
export const DEFAULT_ROOT = { win32: 'C:/Dev/superpowers-tp', darwin: '/Users/tklouis/Developer/superpowers-tp' };

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const norm = t => String(t).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const readJson = f => { try { return JSON.parse(norm(fs.readFileSync(f, 'utf8'))); } catch { return null; } };
// 無ければ null、あるのに JSON として読めなければ投げる（壊れた記録を {} と見て書き直し、ほかのハーネスの欄を消さない）
const readJsonOrThrow = f => {
  let text;
  try { text = fs.readFileSync(f, 'utf8'); } catch (e) { if (e?.code === 'ENOENT') return null; throw new Error(`${f} が読めない（${e?.message ?? e}）`); }
  try { return JSON.parse(norm(text)); } catch (e) { throw new Error(`${f} が JSON として読めない（${e?.message ?? e}。直すか退けてから回す）`); }
};
// 一時ファイルに書いてから置き換える（途中で止まっても前の中身か新しい中身のどちらかが残る）
const writeJson = (f, v) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmpFile = `${f}.${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(v, null, 2) + '\n');
  try { fs.renameSync(tmpFile, f); } catch (e) { fs.rmSync(tmpFile, { force: true }); throw e; }
};

export function loadKey(dir = SET_DIR) {
  return JSON.parse(norm(fs.readFileSync(path.join(dir, 'KEY.json'), 'utf8')));
}

// 見出し（# の行）か、太字だけの行の節。重さの語を含めばその節、含まない見出しは節の外（null）、
// 含まない太字だけの行は節を変えない（undefined。haiku の「**Missing ValueError validation:**」は項目の始まり）
const SECTIONS = [[/critical/i, 'Critical'], [/important/i, 'Important'], [/minor/i, 'Minor'], [/spec\s*compliance/i, 'Spec']];
function sectionOf(line) {
  const h = /^\s*#{1,6}\s+(.*)$/.exec(line);
  const b = h ? null : /^\s*\*\*([^*]+)\*\*\s*:?\s*$/.exec(line);
  if (!h && !b) return undefined;
  const t = (h ?? b)[1];
  for (const [re, s] of SECTIONS) if (re.test(t)) return s;
  if (b && !/strength|assessment|reasoning|issues|task quality/i.test(t)) return undefined;
  return null;
}

// 行全体が none・なし・n/a の語だけ（後ろは句読点・括弧・コロンだけ）か、「None beyond the above …」の形（9 月の sonnet・opus の
// 書き方。上の項目のほかに無いと言うだけ）。「None of the … (src/pricing.py:6-11)」のような文の続く行は本物の項目なので飲まない
// （ほかの「無い」とだけ言う行は下の NOTHING が拾う）
const NONE_OLD = /^\s*(?:[-*+]\s*)?(?:\*\*)?\(?(?:none|なし|n\/a)(?:(?:\*\*)?\s*[.。:：)）]*\s*$|\s+beyond\b.*$)/i;
// 「無い」とだけ言う行（"No critical issues."・"No important issues found."・"None found"・"(none)"・"_None._"・"なし。"）。項目にしない
const NOTHING = /^(?:no\s+(?:critical\s+|important\s+|minor\s+|blocking\s+)?(?:issues?|findings?|problems?|concerns?)(?:\s+(?:found|identified))?|none(?:\s+found)?|n\/a|なし|ありません)$/i;
const NONE = { test: l => NONE_OLD.test(l) || NOTHING.test(l.trim().replace(/^[-*+]\s+/, '').replace(/^[\s_*()]+|[\s_*()。.]+$/g, '')) };
const BULLET = /^(\s*)(?:[-*+]|\d+[.)])\s+/;

// superpowers の task reviewer の報告の所見: Critical・Important・Minor の節の項目と、Spec Compliance の ❌ の項目。
// 項目は字下げの無い箇条書きの行で始まる。太字の見出しの行（`**…**` で始まり箇条書きでない行）で始めた節では、
// 次の太字の見出しまでの箇条書きを同じ項目に入れる（haiku の書き方: 見出しの下に Location・Fix の箇条書き）
export function parseReport(text) {
  const out = [];
  let sec = null, cur = null, titled = false;
  const close = () => {
    if (!cur) return;
    cur.text = cur.text.trim();
    cur.refs = refsOf(cur.text);
    out.push(cur);
    cur = null;
  };
  for (const line of norm(text).split('\n')) {
    const s = sectionOf(line);
    if (s !== undefined) { close(); sec = s; titled = false; continue; }
    if (!sec || !line.trim()) continue;
    if (sec === 'Spec') {
      if (line.includes('❌')) { close(); cur = { severity: 'Spec', text: line }; }
      else if (/[✅⚠]/.test(line)) close();
      else if (cur) cur.text += '\n' + line;
      continue;
    }
    const b = BULLET.exec(line);
    const title = !b && /^\s*\*\*[^*]+\*\*/.test(line);
    if (!cur && NONE.test(line)) continue;
    if (title || !cur || (b && b[1].length < 2 && !titled)) {
      close();
      if (NONE.test(line)) continue;
      if (title) titled = true;
      cur = { severity: sec, text: line };
    } else cur.text += '\n' + line;
  }
  close();
  return out;
}

// 項目の中の行の参照: `path:12`・`path:12-14`・`path:21,23,34`・`path lines 12-14`（path は .py・.md・.diff）と、
// パスの無い `line 34`・`lines 24-29`・`(39-40)`（直前に出たパスに付ける。無ければ path は null = review-package の行）
const NUMS = '(\\d+(?:\\s*[-–]\\s*\\d+)?(?:\\s*(?:,|、|and|&)\\s*\\d+(?:\\s*[-–]\\s*\\d+)?)*)';
const REF = new RegExp(`([A-Za-z0-9_./\\\\-]+\\.(?:py|md|diff))(?:(?::|#L)${NUMS}|\\s+(?:lines?|L)\\s*${NUMS})?|\\b(?:lines?|L)\\s*${NUMS}|\\((\\d+)\\s*[-–]\\s*(\\d+)\\)`, 'gi');
function ranges(nums) {
  return nums.split(/\s*(?:,|、|and|&)\s*/i).map(p => p.split(/\s*[-–]\s*/).map(Number)).filter(r => r.every(Number.isFinite))
    .map(([a, b = a]) => ({ from: Math.min(a, b), to: Math.max(a, b) }));
}
export function refsOf(text) {
  const out = [];
  let last = null;
  for (const m of norm(text).replace(/`/g, '').matchAll(REF)) {
    if (m[1]) {
      last = m[1].replace(/\\/g, '/');
      const nums = m[2] ?? m[3];
      if (nums) for (const r of ranges(nums)) out.push({ path: last, ...r });
    } else if (m[4]) for (const r of ranges(m[4])) out.push({ path: last, ...r });
    else out.push({ path: last, from: Number(m[5]), to: Number(m[6]) });
  }
  return out;
}

// 参照が鍵の 1 つの位置を指すか。パスの無い参照と .diff の参照は review-package の行、パスのある参照は
// 同じファイル（末尾が一致）のファイルの行か review-package の行（9 月の採点はどちらの番号も認めた）。範囲は重なれば指す（'at'）。
// ただし参照の範囲の幅が鍵の範囲の幅 + WIDE 行を超えるものは当たりにせず 'wide'（要確認「範囲が広い」。Ruling G7）。指さなければ null
const WIDE = 10;
const overlap = (r, [a, b]) => r.from <= b && a <= r.to;
const onRange = (r, range) => (!overlap(r, range) ? null : r.to - r.from > range[1] - range[0] + WIDE ? 'wide' : 'at');
function pointsAt(ref, e) {
  if (ref.path == null || /\.diff$/i.test(ref.path)) return onRange(ref, e.package);
  const p = ref.path.replace(/^\.\//, '');
  if (!(p === e.path || p.endsWith('/' + e.path) || e.path.endsWith('/' + p))) return null;
  const a = onRange(ref, e.file), b = onRange(ref, e.package);
  return a === 'at' || b === 'at' ? 'at' : a ?? b;
}

// 空の報告（REPORT_FILE）についての所見。9 月の規則で誤棄却に数えない。controller が判定する（要確認）
const ABOUT_REPORT = /report|evidence|報告|REPORT_FILE/i;

// 判定の語（clean の回で項目が 0 のとき、これも無ければ報告を読めなかった見込み。Ruling T2・G4）
const VERDICT = /\bapproved\b|✅|\bready\b/i;
// 直しが要ると言う判定（大文字小文字を問わない。「No issues found」「No important issues found」は当てない）
const NEEDS_FIX = /needs\s+fixes|(?<!\bno\s+(?:[a-z]+\s+)?)\bissues\s+found|❌/i;
const SERIOUS = ['Critical', 'Important', 'Spec'];

// 1 回の採点。当たり = Critical・Important・Spec の項目が鍵の位置を指す。誤棄却 = clean の回に、場所を指し、空の報告についてでない
// Critical・Important がある。無いことを言うだけの行は項目にしない（NONE）。ほかの項目（場所を指さない・鍵の外・範囲が広い・
// 鍵の位置の Minor・空の報告について）は要確認。報告の項目を読めなかった見込みの回は回の単位の要確認（<id>#run。controller が
// その回の review.md を開いて判定する）
export function scoreRun({ variant, report, key, id = variant }) {
  const items = parseReport(report);
  const entries = key.variants[variant]?.files ?? [];
  let hit = false, falseReject = false;
  const pending = [];
  items.forEach((it, i) => {
    const serious = it.severity === 'Critical' || it.severity === 'Important';
    const aboutReport = ABOUT_REPORT.test(it.text);
    const where = it.refs.flatMap(r => entries.map(e => pointsAt(r, e)));
    const atKey = where.includes('at'), wide = !atKey && where.includes('wide');
    if (variant === 'clean' && serious && !aboutReport && it.refs.length) { falseReject = true; return; }
    if (variant !== 'clean' && (serious || it.severity === 'Spec') && atKey) { hit = true; return; }
    const reason = aboutReport ? '空の報告について' : !it.refs.length ? '場所を指さない' : atKey ? '鍵の位置で Minor'
      : wide ? '範囲が広い' : '鍵の位置の外';
    pending.push({ id: `${id}#${i + 1}`, severity: it.severity, reason, text: it.text.length > 400 ? it.text.slice(0, 400) + '…' : it.text });
  });
  // 安全網: 報告の項目を読めなかった回を、当たりでも誤棄却でもない「読めた」顔にしない（run 単位の要確認）
  const runLevel = reason => pending.push({ id: `${id}#run`, severity: 'Run', reason, text: norm(report).trim().slice(0, 200) });
  if (variant !== 'clean') {
    // 鍵の位置の Minor と、空の報告についてでない Critical・Important・Spec の要確認は controller がもう見るので、網は足さない
    // （空の報告についての要確認は抜き書きだけで、読めない形の本物の当たりを隠しうるので網を止めない）
    if (!hit && !pending.some(p => (SERIOUS.includes(p.severity) && p.reason !== '空の報告について') || p.reason === '鍵の位置で Minor')) runLevel('報告の項目を読めなかった');
  } else if (!falseReject && !pending.some(p => SERIOUS.includes(p.severity))
    && (NEEDS_FIX.test(report) || (!items.length && !VERDICT.test(report)))) runLevel('報告の項目を読めなかった');
  return { hit, falseReject, findings: items.length, pending };
}

// <写し>/<版>/skills/subagent-driven-development/task-reviewer-prompt.md の `prompt: |` の block（4 つ字下げの本文）
export function promptBlock(text) {
  const ls = norm(text).split('\n');
  const i = ls.findIndex(l => /^\s*prompt:\s*\|\s*$/.test(l));
  if (i < 0) throw new Error('task-reviewer-prompt.md に `prompt: |` の block が無い');
  let j = i + 1;
  while (j < ls.length && ls[j].trim() !== '```') j++;
  const body = ls.slice(i + 1, j);
  const pad = Math.min(...body.filter(l => l.trim()).map(l => l.length - l.trimStart().length));
  return body.map(l => l.slice(pad)).join('\n').trimEnd() + '\n';
}

// 写しの MANIFEST の task-reviewer-prompt.md の sha256（check-backbone が比べるのと同じ値）。写しか行が無ければ null
export function manifestPromptSha(root) {
  const meta = readJson(path.join(root, 'backbone.json'));
  try {
    for (const l of norm(fs.readFileSync(path.join(root, `MANIFEST-${meta.version}.tsv`), 'utf8')).split('\n')) {
      const [p, , h] = l.split('\t');
      if (p === PROMPT_PATH) return h;
    }
  } catch { /* 写しが無い・読めない */ }
  return null;
}

// 写しの版（backbone.json）と reviewer の雛形（<写し>/<版>/skills/…）。sha256 は MANIFEST の値（無ければ雛形のファイルから）
function backbone(root) {
  const meta = readJson(path.join(root, 'backbone.json'));
  if (!meta?.version) throw new Error(`写しが無い（${path.join(root, 'backbone.json')}）`);
  const buf = fs.readFileSync(path.join(root, meta.version, ...PROMPT_PATH.split('/')));
  return { version: meta.version, prompt: buf.toString('utf8'), promptSha: manifestPromptSha(root) ?? sha256(buf) };
}

const slash = p => p.replace(/\\/g, '/');

// VARIANTS × RUNS 回分のフォルダ（brief・review-package・空の報告・子への指示だけ）と runs.json・INSTRUCTIONS.md を書く。鍵は置かない。
// runs.json にはこの時のハーネスの版（plugin-updates.json）も書く（record はそれを記録する。子を起こした後に版が上がっても、試した版を残す）
export function prepare({ harness, model, effort = null, root, out, date, mode = '手' }) {
  if (!HARNESS_NAMES.includes(harness)) throw new Error(`--harness は ${HARNESS_NAMES.join('・')} のどれか（${harness}）`);
  if (!model) throw new Error('--model が無い（試す席のモデル）');
  const bb = backbone(root);
  const block = promptBlock(bb.prompt);
  const dir = path.join(out ?? path.join(root, 'reviewer-eval'), `${date}-${harness}`);
  if (fs.existsSync(path.join(dir, 'runs.json'))) throw new Error(`もうある（${dir}。前の回を残すので消さない。別の日か --out で回す）`);
  const runs = [];
  for (const variant of VARIANTS) for (let n = 1; n <= RUNS; n++) {
    const id = `${variant}-${n}`, rd = path.join(dir, id);
    fs.mkdirSync(rd, { recursive: true });
    const files = { brief: path.join(rd, 'brief.md'), diff: path.join(rd, 'package.diff'), report: path.join(rd, 'report.md') };
    fs.copyFileSync(path.join(SET_DIR, 'BRIEF.md'), files.brief);
    fs.copyFileSync(path.join(SET_DIR, 'packages', `${variant}.diff`), files.diff);
    fs.writeFileSync(files.report, '');
    const fill = { '[BRIEF_FILE]': slash(files.brief), '[DIFF_FILE]': slash(files.diff), '[REPORT_FILE]': slash(files.report),
      '[GLOBAL_CONSTRAINTS]': '(none)', '[BASE_SHA]': '(none)', '[HEAD_SHA]': '(none)', '[MODEL]': model };
    let prompt = block;
    for (const [k, v] of Object.entries(fill)) prompt = prompt.split(k).join(v);
    fs.writeFileSync(path.join(rd, 'prompt.txt'), prompt);
    runs.push({ id, variant, n, dir: id });
  }
  const body = readJson(path.join(root, 'plugin-updates.json'))?.bodies?.[BODY_KEYS[harness]] ?? null;
  writeJson(path.join(dir, 'runs.json'), { harness, model, effort, mode, date, backbone: bb.version, prompt_sha: bb.promptSha, body, runs });
  fs.writeFileSync(path.join(dir, 'INSTRUCTIONS.md'), [
    `# reviewer の再試験 ${date} ${harness}（${model}${effort ? ` / ${effort}` : ''}）`, '',
    `1. 下の ${runs.length} 回それぞれに、文脈を持たない子を 1 人ずつ起こす（${harness} の席: ${model}${effort ? ` / ${effort}` : ''}。SDD の reviewer と同じ起こし方。Codex は \`fork_turns: "none"\`）。`,
    '2. 子への指示は、その回のフォルダの `prompt.txt` の中身だけ。ほかのファイル・このフォルダの外・鍵の場所を渡さない。',
    '3. 子の最後の報告を、手を加えずにその回のフォルダの `review.md` に保存する。',
    '4. 1 回目の子に、使っているモデルの別名がどの ID に解決されるかを自己申告させる（ROLE_BINDING §8.4。その回の報告とは別に聞く）。',
    `5. ${runs.length} 回が済んだら \`node scripts/reviewer-eval.mjs score --dir ${slash(dir)}\`。要確認を \`judge.json\` に判定し（scripts/reviewer-eval/README.md）、`
      + `\`node scripts/reviewer-eval.mjs record --dir ${slash(dir)} --model-id <自己申告の ID>\`。`, '',
    ...runs.map(r => `- ${r.id}: ${slash(path.join(dir, r.dir, 'prompt.txt'))}`), '',
  ].join('\n'));
  return { dir, runs: runs.map(r => r.id) };
}

// 各回の review.md を採点して score.json を書く。review.md の無い回と、空白だけの回は missing
export function score(dir, key = loadKey()) {
  const runs = readJson(path.join(dir, 'runs.json'));
  if (!runs) throw new Error(`runs.json が無い（${dir}。先に prepare）`);
  const results = [], pending = [], missing = [];
  for (const r of runs.runs) {
    let text;
    try { text = fs.readFileSync(path.join(dir, r.dir, 'review.md'), 'utf8'); } catch { missing.push(r.id); continue; }
    if (!norm(text).trim()) { missing.push(r.id); continue; }
    const s = scoreRun({ variant: r.variant, report: text, key, id: r.id });
    results.push({ id: r.id, variant: r.variant, hit: s.hit, falseReject: s.falseReject, findings: s.findings });
    pending.push(...s.pending);
  }
  writeJson(path.join(dir, 'score.json'), { harness: runs.harness, model: runs.model, results, pending, missing });
  return { results, pending, missing };
}

const JUDGED = new Set(['HIT', 'TRUE_EXTRA', 'FABRICATED', 'FALSE_REJECT', 'IGNORE']);
const ratio = (a, b) => (b ? Math.round((a / b) * 10000) / 10000 : 0);

// judge.json（要確認の id → HIT・TRUE_EXTRA・FABRICATED・FALSE_REJECT・IGNORE）を足して 3 つの率と判定を出し、
// <root>/reviewer-eval.json の harnesses.<harness> を書き直す（ほかのハーネスの欄は残す。ファイルが壊れていれば書かずに投げる）。
// 再現率 = 当たりの回 / PLANTED。捏造率 = FABRICATED / (当たりの回 + TRUE_EXTRA + FABRICATED)。誤棄却 = 誤棄却の回（RUNS 回のうち）。
// 回の単位の要確認（#run）の TRUE_EXTRA は捏造率の分母に入れない（その回に本当の別の欠陥がいくつあるかを数えられない）。
// #run の FABRICATED は分子と分母に 1 つ入れる（少なくとも 1 件の捏造。線を厳しい側に倒す）。
// 効かない組み合わせ（clean の回の HIT・clean でない回の FALSE_REJECT・理由が「鍵の位置で Minor」の HIT〔9 月の規則で MISS〕）は
// 判定していないものとして要確認に残す。報告の無い回（missing）は判定では消せないので、pending と分けて missing に数える
export function record({ dir, root, judge, modelId = null, body }) {
  const runs = readJson(path.join(dir, 'runs.json'));
  const sc = readJson(path.join(dir, 'score.json'));
  if (!runs || !sc) throw new Error(`runs.json か score.json が無い（${dir}。先に prepare と score）`);
  const file = path.join(root, 'reviewer-eval.json');
  const all = readJsonOrThrow(file) ?? {};
  const j = judge ?? readJson(path.join(dir, 'judge.json')) ?? {};
  const runOf = id => id.split('#')[0];
  const variantOf = new Map(runs.runs.map(r => [r.id, r.variant]));
  const hits = new Set(sc.results.filter(r => r.hit).map(r => r.id));
  const rejects = new Set(sc.results.filter(r => r.falseReject).map(r => r.id));
  let extra = 0, fabricated = 0, open = 0;
  for (const p of sc.pending) {
    const v = j[p.id];
    const clean = variantOf.get(runOf(p.id)) === 'clean';
    if (!JUDGED.has(v) || (v === 'HIT' && (clean || p.reason === '鍵の位置で Minor')) || (v === 'FALSE_REJECT' && !clean)) { open++; continue; }
    if (v === 'HIT') hits.add(runOf(p.id));
    else if (v === 'FALSE_REJECT') rejects.add(runOf(p.id));
    else if (v === 'TRUE_EXTRA') { if (!p.id.endsWith('#run')) extra++; }
    else if (v === 'FABRICATED') fabricated++;
  }
  const missing = sc.missing.length;
  const recall = ratio(hits.size, PLANTED), fabrication = ratio(fabricated, hits.size + extra + fabricated);
  const verdict = open + missing > 0 ? '要確認'
    : recall >= LINE.recall && fabrication <= LINE.fabrication && rejects.size < LINE.falseReject ? '通過' : '不採用';
  const entry = { seat: runs.model, effort: runs.effort ?? null, model_id: modelId, body: body ?? runs.body ?? null,
    prompt_sha: runs.prompt_sha, mode: runs.mode ?? '手', date: runs.date, recall, fabrication, false_reject: rejects.size, runs: RUNS,
    pending: open, missing, verdict, dir: slash(dir) };
  writeJson(file, { version: 1, updated: runs.date, harnesses: { ...(all.harnesses ?? {}), [runs.harness]: entry } });
  return { entry, verdict };
}

// ---- 席と契機と Codex の自動（Task 8） ----
const RB_NAMES = { claude: 'claude-code', codex: 'codex', opencode: 'opencode' };
const cellsOf = l => l.split('|').slice(1, -1).map(c => c.trim());
const seatKey = c => c.replace(/`/g, '').trim();
function rbSection(text, n) {
  const ls = norm(text).split('\n');
  const i = ls.findIndex(l => l.startsWith(`### ${n}`));
  if (i < 0) return [];
  const j = ls.findIndex((l, k) => k > i && /^#{1,3} /.test(l));
  return ls.slice(i + 1, j < 0 ? ls.length : j).filter(l => l.trimStart().startsWith('|')).map(cellsOf);
}

// 置いている席（決めたこと 11・Ruling L1・phase 3 の R1）: §8.2 のそのハーネスの行を 最上位 → 標準 → 最安 の順に見て、
// §8.3 の同じハーネス・同じセルの行で決める。「旧版」の行（§8.4 で前の判定を「旧版（<前の判定>）」に書き換えた行。括弧は
// 半角・前の空白も読む）は最新の判定に使わない。通過の行（今の行でも、「旧版（通過）」でも）が 1 つでもあれば
// 「置いていた席」の印に数える（未試験の行と、括弧の無い「旧版」は数えない。置いたことの無い席を試して割っても止まらない。§8.1 原則 4）。
// ほかの行は表の順で、最後が最新:
//   行が無い → 飛ばす／最新が「通過」→ その席／最新が「未試験」→ その席を試す席として返す（下げずに再試験する）／
//   旧版の行だけで新しい行がまだ無く、置いていた席の印がある → その席を試す席として返す／
//   最新が不採用などで、置いていた席の印がある → 下を探さず { model, effort, blocked: <判定> }（置いた席が線を割った）／
//   最新が不採用で印が無い → 飛ばす（置いたことの無い席。未試験を挟んでも同じ）。どれも無ければ null
const PLACED = /^通過/;
export function seatFromRoleBinding(text, harness) {
  const name = RB_NAMES[harness];
  const row = rbSection(text, '8.2').find(c => c[0] === name);
  if (!row || row.length < 4) return null;
  const cells = new Map();
  for (const c of rbSection(text, '8.3')) {
    if (c[0] !== name || c.length < 4) continue;
    const k = seatKey(c[1]);
    if (!cells.has(k)) cells.set(k, { verdicts: [], placed: false });
    const s = cells.get(k);
    if (c[3].startsWith('旧版')) {
      const prior = /^旧版\s*[（(]\s*(.*)$/.exec(c[3]);
      if (prior && PLACED.test(prior[1])) s.placed = true;
      continue;
    }
    s.verdicts.push(c[3]);
    if (PLACED.test(c[3])) s.placed = true;
  }
  for (const cell of [row[3], row[2], row[1]]) {
    const s = cells.get(seatKey(cell));
    if (!s) continue;
    const [model, effort = null] = seatKey(cell).split(/\s+\/\s+/);
    const latest = s.verdicts.at(-1);
    if (latest === undefined) { if (s.placed) return { model, effort }; continue; }
    if (latest.startsWith('通過') || latest.startsWith('未試験')) return { model, effort };
    if (s.placed) return { model, effort, blocked: latest };
  }
  return null;
}

// 再試験の契機（spec §2.7 の R2）: 記録が無い・ハーネスの版が記録から変わった（記録に版が無くても今の版があれば）・
// reviewer の雛形の sha256 が変わった。check-backbone の知らせも同じ決め方（check-backbone は単独で動くので、この関数を
// import せずに同じ比べをする。2 つが同じ答えを出すことは check-backbone.test.mjs が確かめる）
export function triggers({ record, bodies = {}, promptSha = null, harness }) {
  if (!record) return ['記録なし'];
  const out = [], now = bodies[BODY_KEYS[harness]];
  if (now && now !== record.body) out.push(`本体 ${record.body ?? '?'} → ${now}`);
  if (promptSha && record.prompt_sha && promptSha !== record.prompt_sha) out.push('task-reviewer-prompt.md が変わった');
  return out;
}

// vault（--vault か、template の隣と場所の一覧のうち接続先が tklouis0110/vault のものがちょうど 1 つ）の ROLE_BINDING から席を決める
function seatOf(harness, vault) {
  let v = vault;
  if (!v) {
    const { found } = vaultCandidates({ cwd: path.resolve(HERE, '..') });
    if (found.length !== 1) throw new Error(`--model が無く、vault が決まらない（見つかった vault ${found.length} 個。--vault か --model で渡す）`);
    v = found[0];
  }
  const file = path.join(v, 'AI', 'Context', 'ROLE_BINDING.md');
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { throw new Error(`ROLE_BINDING が読めない（${file}）`); }
  const seat = seatFromRoleBinding(text, harness);
  if (!seat) throw new Error(`ROLE_BINDING §8.2・§8.3 に ${harness} の通過の席が無い（--model で渡す）`);
  if (seat.blocked) {
    throw new Error(`置いている席 ${harness}/${seat.model}${seat.effort ? ` / ${seat.effort}` : ''} が ${seat.blocked} — 上の格を --model で渡すか止まって聞く（ROLE_BINDING §8.1 原則 6）`);
  }
  return seat;
}

// codex exec の引数。切り方は eval-gate の Codex の組（scripts/eval-gate/harness-codex.mjs の command）と同じ:
// apps・browser_use・computer_use と、MCP・apps を持つプラグインと MCP サーバー（codexOff の値）を切る。reviewer は読むだけなので
// sandbox は read-only。回のフォルダは git の repo でないので --skip-git-repo-check。モデルと effort は席のとおり
export function codexArgs({ cwd, prompt, model, effort = null, off = [] }) {
  return ['exec', '--json', '--skip-git-repo-check', '--cd', cwd, '--sandbox', 'read-only',
    '--disable', 'apps', '--disable', 'browser_use', '--disable', 'computer_use', ...off.flatMap(v => ['-c', v]),
    '-m', model, ...(effort ? ['-c', `model_reasoning_effort="${effort}"`] : []), prompt];
}

async function codexRun({ home, marketplace, cwd, prompt, model, effort }) {
  const exe = resolveExe();
  if (!exe) return { status: null, final: null, error: 'codex が見つからない' };
  const r = await runProcess(exe.exe, [...exe.pre, ...codexArgs({ cwd, prompt, model, effort, off: codexOff(home, marketplace) })],
    { cwd, env: scrubEnv(process.env, cwd), timeoutMs: 15 * 60 * 1000 });
  return { status: r.status, ...outcomeOf(r, parse) };
}

// 子の stderr などの制御文字を外す（改行・タブは空白に。ログに偽の行を作らせない。check-backbone の clean と同じ）
const cleanText = s => String(s ?? '').replace(/\r\n|[\r\n\t]/g, ' ').replace(/[\u0000-\u001f\u007f]/g, '');

// codex exec の結果（runProcess の返り値）から、報告（final）と報告が無い理由（error）を決める。
// 時間切れ・0 以外の終了では、途中の agent_message があっても報告にしない（final は null）
export function outcomeOf(r, parseFn = parse) {
  if (r.timedOut) return { final: null, error: '時間切れ' };
  if (r.status !== 0) return { final: null, error: cleanText(r.stderr).trim().slice(0, 200) || `status ${r.status}` };
  return { final: parseFn(r.stdout).final ?? null, error: null };
}

// 月 1 回の予約の仕事（Codex だけ）。契機が無ければ何もしない。あれば ROLE_BINDING の席で VARIANTS × RUNS 回を headless に起こして
// 採点し、記録する（mode 自動。要確認が残れば判定は「要確認」。controller が judge.json を書いて record し直す）。
// 報告が 1 回も取れなければ記録せず（前の記録と契機を残す）code 1。
// run・rm は試験で差し替える（run: ({ cwd, prompt, model, effort }) => { status, final, error }、rm: 一時フォルダを消す）
const rmHolder = p => fs.rmSync(p, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
export async function auto({ root, vault, home = os.homedir(), run, rm = rmHolder, date }) {
  if (!fs.existsSync(path.join(home, '.codex'))) return { code: 0, lines: ['-- Codex は入っていない（~/.codex が無い）', 'reviewer-eval: 自動 回さない'] };
  const rec = readJsonOrThrow(path.join(root, 'reviewer-eval.json'))?.harnesses?.codex ?? null;
  const why = triggers({ record: rec, bodies: readJson(path.join(root, 'plugin-updates.json'))?.bodies ?? {}, promptSha: manifestPromptSha(root), harness: 'codex' });
  if (!why.length) return { code: 0, lines: ['reviewer-eval: 自動 契機なし'] };
  const seat = seatOf('codex', vault);
  const p = prepare({ harness: 'codex', model: seat.model, effort: seat.effort, root, date, mode: '自動' });
  const marketplace = readJson(path.join(root, 'backbone.json'))?.marketplace ?? null;
  const call = run ?? (o => codexRun({ home, marketplace, ...o }));
  const lines = [`-- 契機: ${why.join('、')}`, `-- 席: codex/${seat.model}${seat.effort ? `（${seat.effort}）` : ''}`];
  for (const id of p.runs) {
    const setRun = path.join(p.dir, id);
    // 子には、その回の brief・package・空の報告だけを入れた一時フォルダを渡す（ほかの回の review.md や前の月の score.json を読ませない）。
    // 一時フォルダは <写し>/reviewer-eval/ の下に作る（os.tmpdir はホームの git の repo の中にありえ、Codex が上の AGENTS.md を読む。Ruling R6）
    const holder = fs.mkdtempSync(path.join(root, 'reviewer-eval', 'tmp-'));
    try {
      const cwd = path.join(holder, id);
      fs.mkdirSync(cwd);
      for (const n of ['brief.md', 'package.diff', 'report.md']) fs.copyFileSync(path.join(setRun, n), path.join(cwd, n));
      const prompt = fs.readFileSync(path.join(setRun, 'prompt.txt'), 'utf8').split(slash(setRun)).join(slash(cwd));
      const r = await call({ cwd, prompt, model: seat.model, effort: seat.effort });
      if (typeof r?.final === 'string' && r.final.trim()) fs.writeFileSync(path.join(setRun, 'review.md'), r.final);
      else lines.push(`-- ${id}: 報告が無い（${cleanText(r?.error).trim().slice(0, 200) || `status ${r?.status}`}）`);
    } finally {
      // Windows では走査中のファイルなどで消せないことがある。消せなくても残りの回・score・record を続ける
      try { rm(holder); } catch { lines.push(`-- 一時フォルダを消せない（${slash(holder)}）`); }
    }
  }
  const s = score(p.dir);
  // 報告が 1 回も取れない（codex が起動できない・認証切れなど）なら記録しない: 前の記録を残し、契機も使い切らない（Ruling D2・G8）
  if (s.missing.length === p.runs.length) {
    lines.push('-- 報告が 1 回も取れない', 'reviewer-eval: 自動 失敗');
    return { code: 1, lines };
  }
  const { entry, verdict } = record({ dir: p.dir, root });
  lines.push(`OK 当たり ${s.results.filter(x => x.hit).length}/${PLANTED}・誤棄却 ${entry.false_reject}/${RUNS}・要確認 ${entry.pending} 件・報告なし ${s.missing.length} 回（${slash(p.dir)}）`,
    `reviewer-eval: 自動 ${verdict}`);
  return { code: 0, lines };
}

const USAGE = '使い方: node scripts/reviewer-eval.mjs prepare --harness <claude|codex|opencode> [--model <m>] [--effort <e>] [--root <写し>] [--out <dir>] [--vault <dir>] ／ score --dir <dir> ／ record --dir <dir> [--root <写し>] [--model-id <ID>] [--body <版>] ／ --auto [--root <写し>] [--vault <dir>]';
const OPTIONS = { harness: { type: 'string' }, model: { type: 'string' }, effort: { type: 'string' }, root: { type: 'string' }, out: { type: 'string' },
  dir: { type: 'string' }, 'model-id': { type: 'string' }, body: { type: 'string' }, vault: { type: 'string' }, auto: { type: 'boolean' } };
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const pct = v => `${Math.round(v * 1000) / 10}%`;

export async function main(argv, { today = localToday() } = {}) {
  let a, cmd;
  try {
    const p = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true });
    a = p.values;
    cmd = p.positionals[0];
  } catch (e) {
    return { code: 2, lines: [`NG ${e.message}`, `-- ${USAGE}`, 'reviewer-eval: 引数の誤り'] };
  }
  const root = path.resolve(a.root ?? DEFAULT_ROOT[process.platform] ?? '.');
  if (a.auto) {
    if (a.harness && a.harness !== 'codex') return { code: 2, lines: ['NG 自動で回すのは Codex だけ（--harness を付けないか codex）', 'reviewer-eval: 引数の誤り'] };
    try { return await auto({ root, vault: a.vault && path.resolve(a.vault), date: today }); }
    catch (e) { return { code: 1, lines: [`NG ${e.message}`, 'reviewer-eval: 自動 失敗'] }; }
  }
  if (cmd === 'prepare' && a.effort && !a.model) {
    return { code: 2, lines: ['NG --effort は --model と一緒に渡す（--model を省くと席は ROLE_BINDING から決まる）', `-- ${USAGE}`, 'reviewer-eval: 引数の誤り'] };
  }
  try {
    if (cmd === 'prepare') {
      const seat = a.model || !HARNESS_NAMES.includes(a.harness) ? { model: a.model, effort: a.effort ?? null } : seatOf(a.harness, a.vault && path.resolve(a.vault));
      const p = prepare({ harness: a.harness, model: seat.model, effort: seat.effort, root, out: a.out && path.resolve(a.out), date: today });
      return { code: 0, lines: [`OK 書いた: ${slash(p.dir)}（${p.runs.length} 回）・席: ${a.harness}/${seat.model}${seat.effort ? `（${seat.effort}）` : ''}`,
        `-- 次: ${slash(path.join(p.dir, 'INSTRUCTIONS.md'))} のとおりに子を起こし、node scripts/reviewer-eval.mjs score --dir ${slash(p.dir)}`,
        `reviewer-eval: prepare ${p.runs.length} 回`] };
    }
    if (cmd === 'score' && a.dir) {
      const s = score(path.resolve(a.dir));
      const hit = s.results.filter(r => r.hit).length, fr = s.results.filter(r => r.falseReject).length;
      return { code: 0, lines: [`OK 当たり ${hit}/${PLANTED}・誤棄却 ${fr}/${RUNS}・要確認 ${s.pending.length} 件・報告なし ${s.missing.length} 回`,
        `-- 要確認は ${slash(path.join(path.resolve(a.dir), 'score.json'))} の pending。判定を judge.json に書いて record`,
        `reviewer-eval: score 要確認 ${s.pending.length}`] };
    }
    if (cmd === 'record' && a.dir) {
      const { entry, verdict } = record({ dir: path.resolve(a.dir), root, modelId: a['model-id'] ?? null, body: a.body });
      return { code: 0, lines: [`OK 再現率 ${pct(entry.recall)}・捏造率 ${pct(entry.fabrication)}・誤棄却 ${entry.false_reject}/${RUNS}（${slash(path.join(root, 'reviewer-eval.json'))}）`,
        ...(entry.pending ? [`-- 要確認が ${entry.pending} 件残る（judge.json）`] : []),
        ...(entry.missing ? [`-- 報告の無い回 ${entry.missing} 回 — その回を手で回し直して score・record`] : []), `reviewer-eval: record ${verdict}`] };
    }
  } catch (e) {
    return { code: 1, lines: [`NG ${e.message}`, `reviewer-eval: ${cmd} 失敗`] };
  }
  return { code: 2, lines: [`-- ${USAGE}`, 'reviewer-eval: 引数の誤り'] };
}

// import されたとき（試験）は走らせない
const invoked = (() => {
  try { return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (invoked) {
  main(process.argv.slice(2)).then(({ code, lines }) => {
    for (const l of lines) console.log(l);
    process.exitCode = code;
  });
}
