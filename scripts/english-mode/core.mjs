// 英語モードの核。判定の規則と数・切り替えの文・指示の文面はここ 1 か所（hook・plugin に写さない）。依存なし。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const NOTICE_ON = '英語モード: ON（このセッションだけ。英語のメッセージには、フィードバックと最適なプロンプトを出して許可を待つ）';
export const NOTICE_OFF = '英語モード: OFF';
export const NON_OWNER_MARKERS = ['<agent-message', '<task-notification', '<cross-session-message', '<teammate-message', '<channel source=', '[SYSTEM NOTIFICATION - NOT USER INPUT]'];

const MAX_CHARS = 2000;
const MIN_WORDS = 4;

export function parseToggle(text) {
  if (typeof text !== 'string') return null;
  const t = text.normalize('NFKC').replace(/[\s、，,]/g, '').replace(/[.。!！]+$/, '').toLowerCase();
  if (t === '英語モードon' || t === '英語モードオン' || t === 'englishmodeon') return 'on';
  if (t === '英語モードoff' || t === '英語モードオフ' || t === 'englishmodeoff') return 'off';
  return null;
}

// 英語の spec §2.1 の 4〜7（`/` で始まるかは見ない）
function looksEnglish(text) {
  if (typeof text !== 'string') return false;
  const rest = text
    .replace(/<pasted_content[\s\S]*?(?:<\/pasted_content[^>]*>|$)/g, ' ')
    .replace(/```[\s\S]*?(?:```|$)/g, ' ')
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/[\x21-\x7E]+/g, (w) => (/[\/\\]/.test(w) ? ' ' : w));
  if (/[ぁ-ゟ]/.test(rest)) return false;
  if (rest.length > MAX_CHARS) return false;
  return (rest.match(/[A-Za-z]+(?:'[A-Za-z]+)*/g) || []).length >= MIN_WORDS;
}

export function isEnglish(text) {
  if (typeof text !== 'string') return false;
  if (text.trimStart().startsWith('/')) return false;
  return looksEnglish(text);
}

export function typedAnswer(answer, labels) {
  let s = String(answer ?? '');
  for (const l of [...labels].filter(Boolean).sort((a, b) => b.length - a.length)) s = s.split(l).join(' ');
  return s.replace(/^[\s,，、]+|[\s,，、]+$/g, '').replace(/[\s,，、]*[,，、][\s,，、]*/g, ' ').replace(/\s+/g, ' ');
}

export function stateDir(env = process.env) {
  return env.ENGLISH_MODE_DIR || path.join(os.tmpdir(), 'english-mode');
}

const stateFile = (dir, harness, sessionId) => path.join(dir, `${harness}-${sessionId}`);

export function isOn(dir, harness, sessionId) {
  try { return fs.existsSync(stateFile(dir, harness, sessionId)); } catch { return false; }
}

export function setOn(dir, harness, sessionId, on) {
  const f = stateFile(dir, harness, sessionId);
  if (on) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(f, '');
  } else if (fs.existsSync(f)) {
    fs.rmSync(f);
  }
}

export function englishInstruction() {
  return [
    'これはオーナーが学習のために英語で書いたメッセージである。',
    'このターンでは作業をしない: 道具を使わず、ファイルを読まない・書かない。返事は次の順で、全体を短く。',
    '1. フィードバック: ① 直した英文（ビジネスの専門的な会話の言い方。意味は変えない） ② 文法の間違いと理由（日本語で一言） ③ 語彙の言い換え（より正確な語・専門の場で使う語） ④ 論文調ならこう（同じ内容を学術論文の書き方にした 1 文）。説明は日本語、例は英語。',
    '2. 最適なプロンプト: 指示として誤解の無い英文。2 通りに読める所は、推測で埋めずに日本語で聞く。',
    '3. 最後に「この指示で進めてよいですか？」と聞く。',
    '最適なプロンプトが新機能・変更・段階移行・統合の設計の依頼で、長くあいまいなら、許可の問いの前に「用紙（PROCESS §6.7）を作りますか」と 1 行添える。作るなら PROCESS §6.7 の作り方のとおりで、埋めるのはオーナー（AI はオーナーの英文を用紙に置かない）。',
    '次のメッセージが直前の最適なプロンプトへの承認（ok・yes・はい・進めて など）なら、そのプロンプトのとおりに作業する。承認が 4 語以上の英文でこの指示がまた来たときは、短いフィードバックだけを付けて作業に進む（もう一度許可を求めない）。直しが来たら、それに同じことをする。',
    '文書・commit・ledger などの成果物の言語はいつもどおり（日本語）。PROCESS §11.5 の Asked: には、英語の原文と、承認された最適なプロンプトの両方を書く。',
  ].join('\n');
}

export function answerInstruction() {
  return [
    'これは問いへの答えである。オーナーが学習のために英語で打った答えなので、このターンでは作業をしない（道具を使わず、ファイルを読まない・書かない）。',
    '返事は次の順で、全体を短く。',
    '1. フィードバック: ① 直した英文（ビジネスの専門的な言い方。意味は変えない） ② 文法の間違いと理由（日本語で一言） ③ 語彙の言い換え（より正確な語・専門の場で使う語） ④ 論文調ならこう（同じ内容を学術論文の書き方にした 1 文）。説明は日本語、例は英語。',
    '2. 答えとして最適な英文: 指示として誤解の無い英文。2 通りに読める所は、推測で埋めずに日本語で聞く。',
    '3. 最後に「その答えで進めてよいですか？」と聞く。許可が出るまでその答えで進めない。',
    '承認（ok・yes・はい・進めて など）が来たら、最適な英文の答えのとおりに作業する。承認が 4 語以上の英文でこの指示がまた来たときは、短いフィードバックだけを付けて作業に進む（もう一度許可を求めない）。直しが来たら、それに同じことをする。',
    '成果物の言語はいつもどおり（日本語）。PROCESS §11.5 の Asked: には、英語の原文と、承認された答えの英文の両方を書く。',
  ].join('\n');
}

export function markLine(corePath) {
  return `英語モード: ON（用紙の判定: node "${corePath}" brief <用紙のパス>）`;
}

export function toggleReply(on) {
  return `「英語モード: ${on ? 'ON' : 'OFF'}」とだけ答える。道具を使わない。`;
}

const validId = (id) => typeof id === 'string' && id !== '' && !/[\/\\]|\.\./.test(id);

export function decide({ text, harness, sessionId, subagent = false, dir = stateDir(), corePath }) {
  const none = { kind: 'none' };
  if (typeof text !== 'string' || !validId(sessionId)) return none;
  if (subagent || NON_OWNER_MARKERS.some((m) => text.includes(m))) return none;
  const toggle = parseToggle(text);
  if (toggle) {
    const on = toggle === 'on';
    setOn(dir, harness, sessionId, on);
    return { kind: 'toggle', on, notice: on ? NOTICE_ON : NOTICE_OFF };
  }
  if (!isOn(dir, harness, sessionId)) return none;
  if (text.trimStart().startsWith('/')) return none;
  if (isEnglish(text)) return { kind: 'english', context: englishInstruction() + '\n' + markLine(corePath) };
  return { kind: 'mark', context: markLine(corePath) };
}

export function decideAnswer({ typed, harness, sessionId, subagent = false, dir = stateDir() }) {
  if (subagent || typeof typed !== 'string' || !validId(sessionId)) return { kind: 'none' };
  if (!isOn(dir, harness, sessionId)) return { kind: 'none' };
  if (!isEnglish(typed)) return { kind: 'none' };
  return { kind: 'english', context: answerInstruction() };
}

const FIELD = /^(?:-\s*)?(?:例|こうではない|迷っている・未定)\s*[:：]\s*(.*)$/;
const SKIP = /^(?:#|-\s*書くこと\s*[:：]|-\s*問い（AI|-\s*読み（AI|-\s*決めたこと（AI)/;
const READING = /^-\s*読み（AI/;

export function briefLines(markdown) {
  const lines = String(markdown ?? '').split(/\r?\n/);
  const out = [];
  let i = 0;
  if (lines[0] !== undefined && lines[0].trim() === '---') {
    i = 1;
    while (i < lines.length && lines[i].trim() !== '---') i++;
    i++;
  }
  let readingIndent = null;
  for (; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trimStart();
    const indent = raw.length - trimmed.length;
    if (trimmed === '') continue;
    const closes = readingIndent !== null && indent <= readingIndent;
    if (SKIP.test(trimmed)) {
      if (READING.test(trimmed)) readingIndent = indent;
      else if (closes) readingIndent = null;
      continue;
    }
    const f = FIELD.exec(trimmed);
    if (f) {
      const kind = readingIndent !== null && indent > readingIndent ? '直し' : '本文';
      if (closes) readingIndent = null;
      if (looksEnglish(f[1])) out.push({ line: i + 1, kind, text: raw });
      continue;
    }
    let kind = '本文';
    if (readingIndent !== null) {
      if (indent > readingIndent) kind = '直し';
      else readingIndent = null;
    }
    if (looksEnglish(trimmed.replace(/^-\s+/, ''))) out.push({ line: i + 1, kind, text: raw });
  }
  return out;
}

// node core.mjs … で起動されたか。Node は起動したファイルのリンクをたどった先を import.meta.url にするので、argv[1] も同じに直して比べる
function isMain() {
  if (!process.argv[1]) return false;
  let p = path.resolve(process.argv[1]);
  try { p = fs.realpathSync(p); } catch { /* 直せなければ今の比べ方 */ }
  return import.meta.url === pathToFileURL(p).href;
}

if (isMain()) {
  const [cmd, file] = process.argv.slice(2);
  if (cmd === 'brief') {
    let md;
    try { md = fs.readFileSync(file, 'utf8'); } catch (e) {
      process.stderr.write(`brief: cannot read ${file}: ${e.code || e.message}\n`);
      process.exit(2);
    }
    const rows = briefLines(md);
    process.stdout.write(rows.map((r) => `${r.line}\t${r.kind}\t${r.text}`).join('\n') + (rows.length ? '\n' : '') + `english-lines: ${rows.length}\n`);
  } else {
    process.stderr.write('usage: node core.mjs brief <用紙のパス>\n');
    process.exit(2);
  }
}
