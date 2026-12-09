// 英語モードの OpenCode の差し込み。判定は核（core.mjs）に任せ、ここは OpenCode の形に合わせるだけ。例外は投げない。
import { fileURLToPath } from 'node:url';
import { decide, decideAnswer, typedAnswer, toggleReply } from './core.mjs';

const corePath = fileURLToPath(new URL('./core.mjs', import.meta.url)).replaceAll('\\', '/');

// 親のあるセッション（子）・取得の失敗・data なしは、オーナーのセッションと言えないので false
async function isOwnerSession(client, sessionID) {
  try {
    const res = await client.session.get({ path: { id: sessionID } });
    if (!res || !res.data) return false;
    return !res.data.parentID;
  } catch {
    return false;
  }
}

export const EnglishModePlugin = async ({ client }) => ({
  'chat.message': async (input, output) => {
    try {
      const sessionId = input.sessionID;
      if (!(await isOwnerSession(client, sessionId))) return;
      const textParts = output.parts.filter((p) => p && p.type === 'text' && typeof p.text === 'string' && !p.synthetic && !p.ignored);
      if (textParts.length === 0) return;
      const text = textParts.map((p) => p.text).join('\n');
      const d = decide({ text, harness: 'opencode', sessionId, corePath });
      if (d.kind === 'toggle') {
        textParts[0].text = toggleReply(d.on);
        await client.tui.showToast({ body: { message: d.notice, variant: 'info' } });
      } else if (d.kind === 'english' || d.kind === 'mark') {
        const first = textParts[0];
        output.parts.push({ ...first, id: `${first.id}-en`, text: d.context, synthetic: true });
      }
    } catch {
      // 何も投げない
    }
  },
  'tool.execute.after': async (input, output) => {
    try {
      if (input.tool !== 'question') return;
      const sessionId = input.sessionID;
      if (!(await isOwnerSession(client, sessionId))) return;
      const answers = output.metadata.answers;
      const questions = (input.args && input.args.questions) || [];
      const typed = answers
        .map((a, i) => {
          const labels = ((questions[i] && questions[i].options) || []).map((o) => o.label);
          return (Array.isArray(a) ? a : [a])
            .map((s) => typedAnswer(s, labels.includes(s) ? [s] : []))
            .filter(Boolean)
            .join(' ');
        })
        .filter(Boolean)
        .join('\n');
      const d = decideAnswer({ typed, harness: 'opencode', sessionId });
      if (d.kind === 'english') output.output += '\n\n' + d.context;
    } catch {
      // 何も投げない
    }
  },
});
