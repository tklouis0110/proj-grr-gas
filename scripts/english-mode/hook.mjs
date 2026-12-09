// 英語モードの差し込み（Claude Code・Codex 共通）。判定は core.mjs。ここは入力を核に渡し、出力の形を整えるだけ。
// 使い方: node hook.mjs <claude|codex>（stdin に hook の JSON）。いつも exit 0。壊れた入力・例外では何も出さない。
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { decide, decideAnswer, typedAnswer } from './core.mjs';

const corePath = fileURLToPath(new URL('./core.mjs', import.meta.url)).replaceAll('\\', '/');

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const questionsOf = (toolInput) => (Array.isArray(toolInput?.questions) ? toolInput.questions : []);
const labelsOf = (q) => (Array.isArray(q?.options) ? q.options.map((o) => o?.label).filter((l) => typeof l === 'string') : []);
// メモだけを付けた答えの値（打った文ではない）
const NOTES_ONLY = '(notes only)';

function claudeTyped(input) {
  const qs = questionsOf(input.tool_input);
  const answers = input.tool_response?.answers ?? input.tool_input?.answers;
  const parts = [];
  if (isObj(answers)) {
    for (const [key, value] of Object.entries(answers)) {
      if (value === NOTES_ONLY) continue;
      const q = qs.find((x) => x?.question === key);
      parts.push(typedAnswer(value, q ? labelsOf(q) : qs.flatMap(labelsOf)));
    }
  }
  const ann = input.tool_response?.annotations ?? input.tool_input?.annotations;
  if (isObj(ann)) for (const v of Object.values(ann)) if (typeof v?.notes === 'string') parts.push(v.notes);
  // 「Chat about this」で打った文
  const response = input.tool_response?.response;
  if (typeof response === 'string' && response.trim() !== '') parts.push(response);
  return parts.filter(Boolean).join('\n');
}

// 文字列なら JSON として読み、オブジェクトか配列になればそれを返す。読めなければ undefined。文字列でなければそのまま
function readJson(v) {
  if (typeof v !== 'string') return v;
  try {
    const o = JSON.parse(v);
    return o !== null && typeof o === 'object' ? o : undefined;
  } catch {
    return undefined;
  }
}

// tool_response の値の文字列を深さ順（幅優先）に集める。オブジェクトの鍵は数えない。
function stringsBreadthFirst(root) {
  const out = [];
  let level = [root];
  while (level.length) {
    const next = [];
    for (const v of level) {
      if (typeof v === 'string') out.push(v);
      else if (Array.isArray(v)) next.push(...v);
      else if (isObj(v)) next.push(...Object.values(v));
    }
    level = next;
  }
  return out;
}

function codexTyped(input) {
  const toolInput = readJson(input.tool_input);
  const toolResponse = readJson(input.tool_response);
  if (toolInput === undefined && input.tool_input !== undefined) return '';
  if (toolResponse === undefined) return '';
  const qs = questionsOf(toolInput);
  const labels = qs.flatMap(labelsOf);
  const echoed = new Set(labels);
  for (const q of qs) for (const k of ['question', 'header', 'id']) if (typeof q?.[k] === 'string') echoed.add(q[k]);
  return stringsBreadthFirst(toolResponse)
    .map((s) => s.replace(/^user_note: /, ''))
    .filter((s) => !echoed.has(s))
    .map((s) => typedAnswer(s, labels))
    .filter(Boolean)
    .join('\n');
}

function handle(input, harness) {
  if (!isObj(input)) return null;
  const codex = harness === 'codex';
  const sessionId = input.session_id;
  if (typeof sessionId !== 'string') return null;
  const subagent = codex && input.agent_id != null;
  if (input.hook_event_name === 'UserPromptSubmit') {
    const d = decide({ text: input.prompt, harness, sessionId, subagent, corePath });
    if (d.kind === 'toggle') {
      return codex
        ? { decision: 'block', reason: d.notice, systemMessage: d.notice }
        : { decision: 'block', reason: d.notice, hookSpecificOutput: { hookEventName: 'UserPromptSubmit', suppressOriginalPrompt: true } };
    }
    if (d.kind === 'english' || d.kind === 'mark') {
      return { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: d.context } };
    }
    return null;
  }
  if (input.hook_event_name === 'PostToolUse') {
    if (input.tool_name !== (codex ? 'request_user_input' : 'AskUserQuestion')) return null;
    const typed = codex ? codexTyped(input) : claudeTyped(input);
    const d = decideAnswer({ typed, harness, sessionId, subagent });
    return d.kind === 'english' ? { hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: d.context } } : null;
  }
  return null;
}

try {
  const harness = process.argv[2] === 'codex' ? 'codex' : 'claude';
  const out = handle(JSON.parse(fs.readFileSync(0, 'utf8')), harness);
  if (out) process.stdout.write(JSON.stringify(out));
} catch {
  // 何も出さない
}
process.exitCode = 0;
