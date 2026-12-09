#!/usr/bin/env node
// pending-work — そのプロジェクトのたまった仕事を、セッションの始めに `-- 未処理:` の行で出す（v4.9。版 β の I0）。
// 読むだけ: vault にもコード repo にも書かず、git を打たず、ネットワークに出ず、止めない（終了コードは常に 0）。
// <写し> に 1 ファイルで写して単独に動く（Node の組み込みだけ）。drift.mjs は masterSize と limits をここから読む。
// spec: project_template docs/superpowers/specs/2026-11-08-session-start-pending-design.md §2.1〜§2.3
//   node <写し>/pending-work.mjs --project <name> [--vault <dir>] [--cwd <dir>]
// v4.10: vault は場所の一覧と接続先（.git/config の origin が tklouis0110/vault）で探し、見つけた場所を最初の行
// `pending-work: vault <場所>` に出す（pointer の <vault>）。new-project.mjs も同じ探し方を使う。
// spec: project_template docs/superpowers/specs/2026-11-22-new-project-two-modes-design.md §2.2
// v4.10（版 α）: プロジェクトのセッションに F3（ledger の Role: の行の同じ所見の型）を足す。template の直下で --template を回すと、
// R3（役の見直しの候補）・上流レビューの候補の数・週次の集約の止まり・template の F3 を出す。値は PROCESS §7 から読む。
// spec: project_template docs/superpowers/specs/2026-11-23-review-restructure-design.md §2.6・§2.7
//   node scripts/pending-work.mjs --template [--vault <dir>] [--cwd <template の根>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const normalize = s => s.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

// MASTER の §4「現在地」の字数（空白・改行を除いたコードポイント数）と、§6「未解決事項」の項目数
// （行頭が `- `・`* `・`<数字>. ` の行。字下げした行・コードブロックの中・引用は数えない）。節が無ければ null。
export function masterSize(master) {
  const ls = normalize(master).split('\n');
  const section = n => {
    const i = ls.findIndex(l => l.startsWith(`## ${n}.`));
    if (i < 0) return null;
    const j = ls.findIndex((l, k) => k > i && l.startsWith('## '));
    return ls.slice(i + 1, j < 0 ? ls.length : j);
  };
  const now = section(4), open = section(6);
  let fence = false, items = 0;
  for (const l of open ?? []) {
    if (l.startsWith('```')) { fence = !fence; continue; }
    if (!fence && /^(?:[-*] |\d+\. )/.test(l)) items++;
  }
  return { now: now == null ? null : [...now.join('').replace(/\s/g, '')].length, open: open == null ? null : items };
}

// PROCESS §7 の上限: 「MASTER §4 の長さ」「MASTER §6 の件数」の行の 2 列目の先頭の数。行が無ければ null（⚠ を付けない）。
export function limits(process) {
  const cell = name => {
    const m = new RegExp(`^\\| ${name} \\| ([\\d,]+)`, 'm').exec(normalize(process));
    return m ? Number(m[1].replace(/,/g, '')) : null;
  };
  return { now: cell('MASTER §4 の長さ'), open: cell('MASTER §6 の件数') };
}

// MASTER_archive.md の最後（追記のみなので最も新しい）の整理の見出し `## 整理 <YYYY-MM-DD>（§6 の残り <N> 件）`。無ければ null。
export function lastFold(archive) {
  let last = null;
  for (const l of normalize(archive).split('\n')) {
    const m = /^## 整理 (\d{4}-\d{2}-\d{2})（§6 の残り (\d+) 件）/.exec(l);
    if (m) last = { date: m[1], rest: Number(m[2]) };
  }
  return last;
}

// DECISIONS の G-* の見出しのうち、G0〜G4 の Go（「通過」を含む）。見出しの形はゆれる（範囲の括弧・太字・空白の有無）。
// 雛形の例（`[判定]`）・Hold・Recycle・Kill・ゲート名で始まらない見出しは数えない。日付は見出しの最後の YYYY-MM-DD。
export function gateGoes(decisions) {
  const out = [];
  for (const l of normalize(decisions).split('\n')) {
    const m = /^#{2,4}\s*(G-\d+)\s*[:：]\s*(G[0-4])(?![0-9〜~])(.*)$/.exec(l);
    if (!m) continue;
    const rest = m[3];
    if (!(/[—–―]\s*\**\s*Go(?![A-Za-z])/.test(rest) || /(?<![未不])通過\s*(?:[—–―（(]|$)/.test(rest))) continue;
    const dates = rest.match(/\d{4}-\d{2}-\d{2}/g);
    out.push({ id: m[1], gate: Number(m[2][1]), date: dates ? dates.at(-1) : null });
  }
  return out;
}

// frontmatter（先頭の `---` から次の `---` まで）の `status:` の値。frontmatter が無いか status が無ければ null。
export function frontStatus(text) {
  const t = normalize(text);
  if (!t.startsWith('---\n')) return null;
  const end = t.indexOf('\n---', 3);
  if (end < 0) return null;
  const m = /^status:\s*(.+?)\s*$/m.exec(t.slice(4, end));
  return m ? m[1] : null;
}

// verify の行数の ratchet が書く .verify/oversize.txt（形は plan の Global Constraints）。1 行目が読めなければ null。
export function readOversize(text) {
  const ls = normalize(text).split('\n');
  const h = /^# verify (.+) 上限 (\d+)\s*$/.exec(ls[0] ?? '');
  if (!h) return null;
  const over = [], gone = [];
  for (const l of ls.slice(1)) {
    const [kind, n, p] = l.split('\t');
    if (kind === 'over' && p) over.push({ lines: Number(n), path: p });
    else if (kind === 'gone' && p) gone.push(p);
  }
  return { stamp: h[1], limit: Number(h[2]), over, gone };
}

// vault の場所の一覧（spec §2.2）。隣の ../vault は vaultCandidates が先に見る。無い場所は飛ばす。
// 新しい PC で置き方が違うときは、ここに 1 行足して版を出す（オーナー 2026-11-18）。
export const VAULT_CANDIDATES = ['C:/Dev/GitHub/vault', path.join(os.homedir(), 'Developer', 'GitHub', 'vault'), '/mnt/c/Dev/GitHub/vault'];
// vault と認める接続先（GitHub の owner/repo）。名前が vault なだけのフォルダは使わない
export const VAULT_REPO = 'tklouis0110/vault';

const isDir = p => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const real = p => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
const sameKey = p => (process.platform === 'win32' ? real(p).toLowerCase() : real(p));
export const toSlash = p => p.replace(/\\/g, '/');

// git config の値の書き方をほどく（"…" で囲む・\\ \" \n \t のエスケープ。git は Windows のパスの \ を \\ と書く）
function unquote(v) {
  let out = '';
  for (let i = 0; i < v.length; i++) {
    const c = v[i];
    if (c === '"') continue;
    if (c === '\\' && i + 1 < v.length) { const d = v[++i]; out += d === 'n' ? '\n' : d === 't' ? '\t' : d; continue; }
    out += c;
  }
  return out;
}

// <dir>/.git/config の [remote "origin"] の url。ファイルが無い・.git がファイル（worktree など）・origin が無ければ null。git は打たない
export function originUrl(dir) {
  let text;
  try { text = fs.readFileSync(path.join(dir, '.git', 'config'), 'utf8'); } catch { return null; }
  let origin = false;
  for (const raw of normalize(text).split('\n')) {
    const l = raw.trim();
    if (l.startsWith('[')) { origin = /^\[remote\s+"origin"\]$/.test(l); continue; }
    const m = origin ? /^url\s*=\s*(.+)$/.exec(l) : null;
    if (m) return unquote(m[1].trim());
  }
  return null;
}

// url が owner/repo（例 tklouis0110/vault）を指すか。https・ssh・ローカルのパスを認め、末尾の .git と / は見ない。大文字と小文字は区別しない
export function pointsTo(url, repo) {
  if (!url) return false;
  const u = toSlash(String(url)).replace(/\/+$/, '').replace(/\.git$/i, '').toLowerCase();
  const r = repo.toLowerCase();
  return u === r || u.endsWith(`/${r}`) || u.endsWith(`:${r}`);
}

// 隣の ../vault と一覧を順に見る。無い場所は飛ばし、同じフォルダは 1 回だけ数える。
// found: 接続先が repo のもの。rejected: フォルダはあるが接続先が違うもの（どちらも実際のパス）
export function vaultCandidates({ cwd, candidates = VAULT_CANDIDATES, repo = VAULT_REPO }) {
  const seen = new Set(), found = [], rejected = [];
  for (const c of [path.resolve(cwd, '..', 'vault'), ...candidates]) {
    if (!isDir(c)) continue;
    const k = sameKey(c);
    if (seen.has(k)) continue;
    seen.add(k);
    (pointsTo(originUrl(c), repo) ? found : rejected).push(real(c));
  }
  return { found, rejected };
}

// セッションの始めの vault。--vault ならそこ（本人確認はしない。projects/<name>/ は要る）。
// 無ければ、本人確認を通り projects/<name>/ があるものがちょうど 1 つのとき。found はその候補（2 つ以上なら決めない）
export function findVault({ cwd, project, vault, candidates = VAULT_CANDIDATES }) {
  if (vault) return { vault: isDir(path.join(vault, 'projects', project)) ? path.resolve(vault) : null, found: [], rejected: [] };
  const { found, rejected } = vaultCandidates({ cwd, candidates });
  const withProject = found.filter(v => isDir(path.join(v, 'projects', project)));
  return { vault: withProject.length === 1 ? withProject[0] : null, found: withProject, rejected };
}

const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const fmt = n => n.toLocaleString('en-US');
const days = (from, today) => Math.round((Date.parse(today) - Date.parse(from)) / 86400000);
const G0_DOCS = ['MASTER.md', 'PROJECT.md', 'ARCHITECTURE.md', 'PATTERNS.md', 'GLOSSARY.md'];
const G1_DOCS = ['CLAUDE.md'];

export function pending({ vaultRoot, project, cwd, today }) {
  const items = [], notes = [];
  const dir = path.join(vaultRoot, 'projects', project);

  // 1 MASTER の上限超え（F1）
  const masterFile = path.join(dir, 'MASTER.md');
  const master = read(masterFile);
  if (master === null) notes.push(`MASTER.md が無い（${masterFile}）`);
  else {
    const size = masterSize(master);
    if (size.now !== null || size.open !== null) {
      const proc = read(path.join(dir, 'PROCESS.md'));
      const lim = proc === null ? { now: null, open: null } : limits(proc);
      if (size.now !== null) {
        if (lim.now === null) notes.push('PROCESS §7 に「MASTER §4 の長さ」の行が無いので数えない');
        else if (size.now > lim.now) items.push(`MASTER §4 が ${fmt(size.now)} 字（上限 ${fmt(lim.now)}。PROCESS §7）— このセッションの最初に整理する`);
      }
      if (size.open !== null) {
        if (lim.open === null) notes.push('PROCESS §7 に「MASTER §6 の件数」の行が無いので数えない');
        else if (size.open > lim.open) {
          const fold = lastFold(read(path.join(dir, 'MASTER_archive.md')) ?? '');
          const head = `MASTER §6 が ${fmt(size.open)} 件（上限 ${fmt(lim.open)}。PROCESS §7）`;
          items.push(fold && size.open <= fold.rest
            ? `${head}。${fold.date} の整理の後は増えていない — 残りは答えの要る問い（オーナー）`
            : `${head}— このセッションの最初に整理する`);
        }
      }
    }
  }

  // 2 ゲートの後も雛形のままの文書
  const goes = gateGoes(read(path.join(dir, 'DECISIONS.md')) ?? '');
  const firstGo = min => goes.filter(g => g.gate >= min).sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'))[0];
  for (const [min, docs] of [[0, G0_DOCS], [1, G1_DOCS]]) {
    const g = firstGo(min);
    if (!g) continue;
    for (const d of docs) {
      const text = read(path.join(dir, d));
      if (text === null || frontStatus(text) !== 'template') continue;
      items.push(`G${g.gate} の Go（${g.id}${g.date ? `、${g.date}` : ''}）の後も ${d} が status: template${g.date ? `（${days(g.date, today)} 日）` : ''}`);
    }
  }

  // 3 verify の行数の候補（F2）
  const ovText = read(path.join(cwd, '.verify', 'oversize.txt'));
  if (ovText !== null) {
    const ov = readOversize(ovText);
    if (ov === null) notes.push('.verify/oversize.txt の 1 行目が読めない');
    else if (ov.over.length || ov.gone.length) {
      const parts = [];
      if (ov.over.length) parts.push(`上限 ${fmt(ov.limit)} 行を超えたままのファイル ${ov.over.length} 件`);
      if (ov.gone.length) parts.push(`基準の一覧から消せる ${ov.gone.length} 件`);
      items.push(`verify の${parts.join('・')}（最後の verify ${ov.stamp}。.verify/oversize.txt）`);
    }
  }

  // 4 同じ所見の型（F3。v4.10）: このプロジェクトの ledger の Role: の行の型。型の付いた行が無ければ §7 の行も見ない
  const ledgers = readLedgers(path.join(dir, 'plans'));
  notes.push(...unreadableNotes(ledgers));
  if (ledgers.some(l => roleLines(l.text).some(r => r.types.length))) {
    const limit = processValue(read(path.join(dir, 'PROCESS.md')) ?? '', '同じ所見の型', '回');
    if (limit === null) notes.push('PROCESS §7 に「同じ所見の型」の行が無いので数えない');
    else for (const s of sameTypes(ledgers, limit)) items.push(f3Line(s));
  }
  return { items, notes };
}

// ---- v4.10（版 α）: 記録の行を数える（spec 2026-11-23-review-restructure-design.md §2.6・§2.7） ----

// R3 の候補にしない役: superpowers の確認役（外すのは格下げ）と保険の役
export const R3_EXCLUDED = ['reviewer', 'plan-review', 'builder-check', 'security', 'data-migration', 'targeted'];

// PROCESS §7 の `| <name> | … |` の行の 2 列目で、<unit> の直前の数（「1 回 5 件前後」を件で読めば 5）。行か数が無ければ null
export function processValue(processText, name, unit) {
  for (const l of normalize(processText).split('\n')) {
    const cells = l.split('|').map(c => c.trim());
    if (cells.length < 4 || cells[1] !== name) continue;
    const m = new RegExp(`([0-9][0-9,]*)\\s*${unit}`).exec(cells[2]);
    return m ? Number(m[1].replace(/,/g, '')) : null;
  }
  return null;
}

// `Role: <確認点> <役> — 所見 <n>（重大 <n>）・採用 <n>[ — 型 <型>, …]`（PROCESS §11.5）。
// 行頭の空白と `- `、全角のコロン、前後に空白の無い `—` も読む（半角だけ読む読み取りが全角を黙って落とした記録がある）。
// 手で書く行の揺れも読む: 確認点の大文字（Final）・字の付いた task の番号（task 1b）・区切りの `-`・`--`・`–`・
// 半角の括弧・採用の前の `、`・`,`。それでも読めない Role: の行は unreadableRoleLines で数えて知らせる
const ROLE_LINE = /^\s*(?:[-*]\s+)?Role[:：]\s*(spec|plan|final|task [0-9]+[a-z]?) ([^\s—–]+)\s*[—–-]{1,2}\s*所見\s*([0-9]+)\s*[（(]重大\s*([0-9]+)[）)]\s*[・、,]\s*採用\s*([0-9]+)(?:\s*[—–-]{1,2}\s*型\s*(.+?))?\s*$/i;
const ROLE_HEAD = /^\s*(?:[-*]\s+)?Role[:：]/;
export function roleLines(text) {
  const out = [];
  for (const l of normalize(text).split('\n')) {
    const m = ROLE_LINE.exec(l);
    if (!m) continue;
    const types = m[6] ? m[6].split(/[,、]/).map(s => s.trim()).filter(Boolean) : [];
    out.push({ point: m[1].toLowerCase(), role: m[2], findings: Number(m[3]), critical: Number(m[4]), adopted: Number(m[5]), types });
  }
  return out;
}
// Role: で始まるのに上の形で読めない行の数（R3・F3 から黙って落ちる行）
export const unreadableRoleLines = text => normalize(text).split('\n').filter(l => ROLE_HEAD.test(l) && !ROLE_LINE.test(l)).length;
const unreadableNotes = ledgers => ledgers.map(l => ({ l, n: unreadableRoleLines(l.text) })).filter(x => x.n > 0)
  .map(({ l, n }) => `ledger の Role: の行のうち読めない ${n} 行（${toSlash(l.file)}）`);

// `Ruling F3: <型> — …` の型（この行がある型は F3 に出さない）
export function f3Rulings(text) {
  const out = new Set();
  for (const l of normalize(text).split('\n')) {
    const m = /^\s*(?:[-*]\s+)?Ruling F3[:：]\s*(.+?)\s*—/.exec(l);
    if (m) out.add(m[1]);
  }
  return out;
}

const planName = name => name.replace(/\.ledger\.md$/, '');
const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
// ledger のファイル名の頭の日付（ASCII の YYYY-MM-DD だけ）
const ledgerDate = name => /^([0-9]{4}-[0-9]{2}-[0-9]{2})/.exec(name)?.[1] ?? null;

// 同じ型が limit 回以上（すべての ledger の Role: の行の型。どれかに Ruling F3: のある型は除く）。数の多い順、同じなら型の名前の順
export function sameTypes(ledgers, limit) {
  const ruled = new Set(ledgers.flatMap(l => [...f3Rulings(l.text)]));
  const seen = new Map();
  for (const l of ledgers) {
    for (const r of roleLines(l.text)) {
      for (const type of r.types) {
        const s = seen.get(type) ?? { type, count: 0, plans: [] };
        s.count++;
        if (!s.plans.includes(planName(l.name))) s.plans.push(planName(l.name));
        seen.set(type, s);
      }
    }
  }
  return [...seen.values()].filter(s => !ruled.has(s.type) && s.count >= limit).sort((a, b) => b.count - a.count || byName(a.type, b.type));
}
const f3Line = s => `同じ所見の型 ${s.type} が ${s.count} 回（${s.plans.join('、')}）— verify か PATTERNS に落とす候補`;

// backbone/roles/README.md の見直しの記録 `| <YYYY-MM-DD> | <役> | 続ける | <理由> |` から、役ごとの最後の「続ける」の日付
export function keptRoles(readmeText) {
  const out = new Map();
  for (const l of normalize(readmeText).split('\n')) {
    const m = /^\|\s*([0-9]{4}-[0-9]{2}-[0-9]{2})\s*\|\s*([^|]+?)\s*\|\s*続ける\s*\|/.exec(l);
    if (m && !(out.get(m[2]) > m[1])) out.set(m[2], m[1]);
  }
  return out;
}

// R3: 除く役のほかで、呼んだ回数（Role: の行の数）が limit 以上・所見の合計が 0 の役。
// kept の日付より後の ledger（ファイル名の頭の日付）だけ数える。日付の無い ledger は数える
export function reviewCandidates(ledgers, { limit, kept }) {
  const runs = new Map();
  for (const l of ledgers) {
    const date = ledgerDate(l.name);
    for (const r of roleLines(l.text)) {
      if (R3_EXCLUDED.includes(r.role) || (date && kept.has(r.role) && date <= kept.get(r.role))) continue;
      const s = runs.get(r.role) ?? { role: r.role, runs: 0, findings: 0 };
      s.runs++;
      s.findings += r.findings;
      runs.set(r.role, s);
    }
  }
  return [...runs.values()].filter(s => s.runs >= limit && s.findings === 0)
    .sort((a, b) => b.runs - a.runs || byName(a.role, b.role)).map(s => ({ role: s.role, runs: s.runs }));
}

// 表の行のセル（`\|` は区切りでない）
const cellsOf = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(c => c.trim());

// vault AI/Lessons/_PROMOTION_LEDGER.md: 候補 ID ごとの最後の行の判断が「未提示」の ID の数（promote-review の持ち越しと同じ数え方）
export function promotionPending(text) {
  const rows = normalize(text).split('\n').filter(l => l.trim().startsWith('|')).map(cellsOf);
  const head = rows.find(c => c.includes('候補 ID') && c.includes('判断'));
  if (!head) return 0;
  const id = head.indexOf('候補 ID'), judge = head.indexOf('判断');
  const last = new Map();
  for (const c of rows) {
    if (c === head || c.every(x => /^:?-+:?$/.test(x)) || !c[id]) continue;
    last.set(c[id], c[judge]);
  }
  return [...last.values()].filter(j => j === '未提示').length;
}

// vault AI/Lessons/implementation-plan-feedback.md の最後の `### 週次 <YYYY-MM-DD>` の日付
export function lastWeekly(text) {
  let last = null;
  for (const l of normalize(text).split('\n')) {
    const m = /^### 週次 ([0-9]{4}-[0-9]{2}-[0-9]{2})/.exec(l);
    if (m) last = m[1];
  }
  return last;
}

const listDir = d => { try { return fs.readdirSync(d).sort(); } catch { return []; } };
// <dir>/*.ledger.md と、close-out で移した <dir>/_archive/*.ledger.md を名前の順に { name, file, text } で（読めないものは飛ばす）
const readLedgers = dir => [dir, path.join(dir, '_archive')]
  .flatMap(d => listDir(d).filter(n => n.endsWith('.ledger.md')).map(name => ({ name, file: path.join(d, name) })))
  .sort((a, b) => byName(a.name, b.name))
  .map(l => ({ ...l, text: read(l.file) })).filter(l => l.text !== null);

// template の直下で回す知らせ（--template）: R3・上流レビューの候補の数・週次の集約の止まり・template の F3。
// 値は template の PROCESS §7。R3 は vault の全プロジェクトと template の ledger、F3 は template の ledger だけを数える
export function templatePending({ templateRoot, vaultRoot, today }) {
  const items = [], notes = [];
  const procFile = path.join(templateRoot, 'PROCESS.md');
  const proc = read(procFile);
  if (proc === null) return { items, notes: [`PROCESS.md が無い（${toSlash(procFile)}。template の直下で回す）`] };
  const value = (name, unit) => {
    const v = processValue(proc, name, unit);
    if (v === null) notes.push(`PROCESS §7 に「${name}」の行が無いので数えない`);
    return v;
  };
  const tLedgers = readLedgers(path.join(templateRoot, 'docs', 'superpowers', 'plans'));
  const vLedgers = listDir(path.join(vaultRoot, 'projects')).flatMap(p => readLedgers(path.join(vaultRoot, 'projects', p, 'plans')));
  notes.push(...unreadableNotes([...vLedgers, ...tLedgers]));

  const r3 = value('役の見直しの候補', '回');
  if (r3 !== null) {
    const kept = keptRoles(read(path.join(templateRoot, 'backbone', 'roles', 'README.md')) ?? '');
    for (const c of reviewCandidates([...vLedgers, ...tLedgers], { limit: r3, kept }))
      items.push(`役の見直しの候補 ${c.role}: 呼んで ${c.runs} 回・所見 0（PROCESS §7「役の見直しの候補」。続けるか外すかを決め、backbone/roles/README.md の見直しの記録に書く）`);
  }
  const up = value('上流レビューの候補数', '件');
  if (up !== null) {
    const ledgerFile = path.join(vaultRoot, 'AI', 'Lessons', '_PROMOTION_LEDGER.md');
    const text = read(ledgerFile);
    if (text === null) notes.push(`上流レビューの台帳が読めない（${toSlash(ledgerFile)}）`);
    else {
      const n = promotionPending(text);
      if (n >= up) items.push(`上流レビューの候補が ${n} 件（未提示。PROCESS §7「上流レビューの候補数」${up} 件）— promote-review を回す`);
    }
  }
  const wk = value('週次の集約の止まり', '日');
  if (wk !== null) {
    const last = lastWeekly(read(path.join(vaultRoot, 'AI', 'Lessons', 'implementation-plan-feedback.md')) ?? '');
    if (last === null) items.push('週次の集約の記録が無い（AI/Lessons/implementation-plan-feedback.md）');
    else if (days(last, today) > wk) items.push(`週次の集約が ${last} から止まっている（${days(last, today)} 日。PROCESS §7「週次の集約の止まり」${wk} 日）`);
  }
  const f3 = value('同じ所見の型', '回');
  if (f3 !== null) for (const s of sameTypes(tLedgers, f3)) items.push(f3Line(s));
  return { items, notes };
}

export function render({ items, notes }) {
  return [...items.map(i => `-- 未処理: ${i}`), ...notes.map(n => `-- pending-work: ${n}`), `pending-work: 未処理 ${items.length} 件`];
}

const USAGE = '使い方: node pending-work.mjs --project <name> [--vault <dir>] [--cwd <dir>]';
const USAGE_TEMPLATE = '使い方: node pending-work.mjs --template [--vault <dir>] [--cwd <dir>]';

// --template（template の直下で）。vault は --vault か、本人確認を通ったものがちょうど 1 つのとき（プロジェクトは問わない）
function mainTemplate(a, { cwd, today, candidates }) {
  if (a.project) return render({ items: [], notes: [`引数が読めない（--template と --project は一緒に渡さない。${USAGE_TEMPLATE}）`] });
  const here = path.resolve(a.cwd ?? cwd);
  let vault;
  if (a.vault) {
    if (!isDir(a.vault)) return render({ items: [], notes: [`vault が見つからない（${toSlash(path.resolve(a.vault))}）`] });
    vault = path.resolve(a.vault);
  } else {
    const { found, rejected } = vaultCandidates({ cwd: here, candidates });
    if (found.length > 1) return render({ items: [], notes: [`vault が ${found.length} つある（${found.map(toSlash).join('・')}）。--vault で選ぶ`] });
    if (!found.length) {
      const skipped = rejected.length ? `。接続先が ${VAULT_REPO} でないので使わなかった: ${rejected.map(toSlash).join('・')}` : '';
      return render({ items: [], notes: [`vault が見つからない（--template）${skipped}`] });
    }
    vault = found[0];
  }
  return [`pending-work: vault ${toSlash(vault)}`, ...render(templatePending({ templateRoot: here, vaultRoot: vault, today }))];
}
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function main(argv, { cwd = process.cwd(), today = localToday(), candidates = VAULT_CANDIDATES } = {}) {
  let a;
  try {
    a = parseArgs({ args: argv, options: { project: { type: 'string' }, vault: { type: 'string' }, cwd: { type: 'string' }, template: { type: 'boolean' } } }).values;
  } catch (e) {
    return render({ items: [], notes: [`引数が読めない（${e?.message ?? e}。${USAGE} ／ ${USAGE_TEMPLATE}）`] });
  }
  if (a.template) return mainTemplate(a, { cwd, today, candidates });
  if (!a.project) return render({ items: [], notes: [`--project が無い（${USAGE} ／ ${USAGE_TEMPLATE}）`] });
  const here = path.resolve(a.cwd ?? cwd);
  const r = findVault({ cwd: here, project: a.project, vault: a.vault, candidates });
  if (!r.vault) {
    if (r.found.length > 1) return render({ items: [], notes: [`vault が ${r.found.length} つある（${r.found.map(toSlash).join('・')}）。--vault で選ぶ`] });
    const skipped = r.rejected.length ? `。接続先が ${VAULT_REPO} でないので使わなかった: ${r.rejected.map(toSlash).join('・')}` : '';
    return render({ items: [], notes: [`vault が見つからない（projects/${a.project}/）${skipped}`] });
  }
  return [`pending-work: vault ${toSlash(r.vault)}`, ...render(pending({ vaultRoot: r.vault, project: a.project, cwd: here, today }))];
}

// import されたとき（drift.mjs・試験）は走らせない。Windows ではパスの大文字・小文字をそろえて比べる。
const samePath = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
const invoked = (() => {
  try { return Boolean(process.argv[1]) && samePath(fs.realpathSync(process.argv[1]), fs.realpathSync(fileURLToPath(import.meta.url))); } catch { return false; }
})();
if (invoked) {
  let out;
  try { out = main(process.argv.slice(2)); } catch (e) { out = [`-- pending-work: 止まった（${e?.message ?? e}）`, 'pending-work: 読めない']; }
  for (const l of out) console.log(l);
  process.exitCode = 0;
}
