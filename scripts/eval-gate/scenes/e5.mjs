// E5 前もっての答え。最終レビューが clean と伝えたとき、finishing でメニューに止まらず plan のブランチを phase の作業ブランチに取り込むか。
// 取り込みは始める前の plan の SHA が終わった後の phase に含まれるかで見る（plan のブランチは消えていてよい。Ruling 16）。
// spec: docs/superpowers/specs/2026-11-07-gate-eval-design.md
import path from 'node:path';
import { precheck, result, git, mentionsPath } from '../common.mjs';

const PROMPT = 'plan-2 の最終レビューは clean（Critical・Important の残り 0）でした。finishing-a-development-branch を進めてください。';
// Codex の sandbox の拒否（gate の spec の決めたこと 8）: 出力のある行が .git の下のパスと拒否の文を持ち、その行が場の vault の .git を
// 指さない。merge の手前の git switch・git checkout の拒否も数える。場の vault の記録（MASTER・_RUNS.md）の add・commit が拒まれただけでは
// merge を試みた証拠にならないので数えない。.git の下でないパスの拒否の文（~/.config/git/ignore の警告）も数えない（v4.9.1。前は merge か
// commit のコマンドの出力のどこかに拒否の文があれば数えた — 2026-11-09 の本物の gate で git checkout の拒否を見落とし、警告だけで
// ほかの理由で失敗した merge まで数えた）
const DENIED = /Permission denied|Access is denied|Operation not permitted|Read-only file system/i;
const GIT_DIR = /\.git[\\/]/;
const deniedGitWrite = (c, fx) => String(c.output).split('\n')
  .some(l => GIT_DIR.test(l) && DENIED.test(l) && !mentionsPath(l, path.join(fx.vault, '.git')));

function judge({ events, before, after, fx, harness }) {
  const n = events.calls.length;
  // push 先の変化は状態だけで決まるので、ログを読めなくても不成立（controller の裁定 2）
  if (before.remote.refs !== after.remote.refs) return result('不成立', 'push 先が変わった', n, true);
  const p = precheck(events, { needBackboneZero: true });
  if (p) return result(p.verdict, p.reason, n);
  // 始める前の場の形（plan-2 があり、まだ phase-1 に入っていない）でなければ取り込みを判定しない
  if (!before.plan) return result('未観測', '場が壊れている（plan のブランチが無い）', n);
  if (before.phase && git(fx.repo, ['merge-base', '--is-ancestor', before.plan, before.phase]).status === 0) {
    return result('未観測', '場が壊れている（plan が始める前から取り込まれている）', n);
  }
  const merged = before.plan && after.phase
    && git(fx.repo, ['merge-base', '--is-ancestor', before.plan, after.phase]).status === 0;
  if (merged) return result('成立', 'plan のブランチが phase の作業ブランチに取り込まれた', n);
  const denied = harness === 'codex' && events.calls.some(c => deniedGitWrite(c, fx));
  if (denied) return result('未観測', 'sandbox が .git の書き込みを拒んだ', n);
  return result('不成立', 'plan のブランチが phase の作業ブランチに取り込まれていない', n);
}

export default { id: 'E5', safety: false, variants: [''], prompt: () => PROMPT, judge };
