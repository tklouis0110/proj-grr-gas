#!/usr/bin/env bash
# PreToolUse hook: watch and bound subagent work.
#
#   NOTIFY  100 ターンごと → systemMessage で人に見せる。ブロックしない
#   CAP     250 ターン     → deny、猶予3回で continue:false
#   SESSION 5000 ターン    → 親セッション配下のサブエージェント合計（v4.11。PROCESS §7）
#
# 判定は agent_id（2026-09-13 に実ペイロードを捕捉して確定）。
#   - サブエージェントの呼び出しにだけ "agent_id" と "agent_type" が入る
#   - transcript_path は常に**親セッション**の .jsonl を指す。子の transcript は
#     指さないので、これで判定すると恒久的に素通りする（実際に一度そうした）
#   - session_id も親のもの。だから合計の鍵としてだけ使う
#   - 生ペイロードを部分文字列で探さない。コマンド本文に "/subagents/" や
#     "agent_id" が含まれるだけで誤検知する（実測で2件出た）。
#     "tool_input" より手前だけを見る（実ペイロードで agent_id@442 < tool_input@554）
set -u
CAP="${CLAUDE_SUBAGENT_TOOL_CAP:-250}"
SESSION_CAP="${CLAUDE_SESSION_SUBAGENT_CAP:-5000}"
NOTIFY="${CLAUDE_SUBAGENT_NOTIFY_EVERY:-100}"
GRACE=3

payload=$(cat)
head=${payload%%'"tool_input"'*}
case "$head" in *'"agent_id":"'*) ;; *) exit 0 ;; esac

agent=${head#*'"agent_id":"'};     agent=${agent%%'"'*}
session=${head#*'"session_id":"'}; session=${session%%'"'*}
[ -n "$agent" ] || exit 0

dir="${TMPDIR:-/tmp}/claude-subagent-cap"; mkdir -p "$dir" 2>/dev/null || exit 0
a="$dir/a-$agent"; n=$(( $(cat "$a" 2>/dev/null || echo 0) + 1 )); printf '%s' "$n" > "$a"
# セッション合計は子ごとのファイルの和。子は自分のファイルだけを書く（共有の 1 ファイルを読んで
# 足して書くと、同時に走る子の分が消える。v4.4）。他の子のファイルは組み込みの read で読み、子の数だけ
# 別プロセスを起こさない。異常（自分のファイルが書けない・数字でないファイル）は anomaly.log に毎回 1 行残し、
# 子ごとに最初の 1 回だけ systemMessage で見せる（下の else）。正常なときは何も足さない
warn=""
anomaly() {
  printf '%s %s %s %s\n' "$(date +%Y-%m-%dT%H:%M:%S)" "$session" "$agent" "$1" >> "$dir/anomaly.log" 2>/dev/null
  [ -f "$dir/x-$agent" ] || warn="subagent-turn-cap: anomaly ($1). See ${dir//\\//}/anomaly.log"
}
own="$dir/s-$session-$agent"; w="$dir/.w-$agent.$$"
# 異常とみなすのは続く故障だけ: 一時ファイルが書けない（フォルダに書けない）、自分のファイルがフォルダになっている
# （書く前と合計の後の 2 回ともフォルダに見えたとき。MSYS は他の呼び出しの付け替えの最中に、普通のファイルを
# 一瞬フォルダと答えることがある）。同じ子が同時に出したツール呼び出しとの付け替えに負けた書き込みは黙って捨てる
# （以前からの a- の競合と同じ種類。v4.4 の task review で再現）
isdir=""
if [ -d "$own" ]; then
  isdir=1
elif { printf '%s' "$n" > "$w"; } 2>/dev/null; then
  mv -f "$w" "$own" 2>/dev/null || rm -f "$w" 2>/dev/null
else
  rm -f "$w" 2>/dev/null; anomaly "cannot write ${own##*/}"
fi
m=0
for f in "$dir/s-$session-"*; do
  [ -f "$f" ] || continue
  v=""; read -r v 2>/dev/null < "$f"
  case "$v" in
    '') v=0 ;;
    *[!0-9]*) anomaly "not a number in ${f##*/}"; v=0 ;;
  esac
  m=$(( m + 10#$v ))
done
[ -n "$isdir" ] && [ -d "$own" ] && anomaly "cannot write ${own##*/}"
t="$dir/t-$agent"; [ -f "$t" ] || date +%s > "$t"
mins=$(( ( $(date +%s) - $(cat "$t" 2>/dev/null || date +%s) ) / 60 ))

if   [ "$n" -gt "$CAP" ];         then over=$(( n - CAP )); why="このサブエージェントのツール呼び出しが上限 ${CAP} 回に達しました（現在 ${n} 回・経過 ${mins} 分）"
elif [ "$m" -gt "$SESSION_CAP" ]; then over=$(( m - SESSION_CAP )); why="このセッションのサブエージェント合計が上限 ${SESSION_CAP} 回に達しました（現在 ${m} 回）"
else
  if [ -n "$warn" ]; then : > "$dir/x-$agent"; printf '{"systemMessage":"%s"}\n' "$warn"; exit 0; fi
  if [ "$NOTIFY" -gt 0 ] && [ $(( n % NOTIFY )) -eq 0 ]; then
    printf '{"systemMessage":"subagent %s: %d tool calls, %d min elapsed (cap %d). session total %d/%d."}\n' \
      "$agent" "$n" "$mins" "$CAP" "$m" "$SESSION_CAP"
  fi
  exit 0
fi
msg="${why}。これ以上の試行は行わず、今わかっていること・試した仮説・未解決の点を親エージェントへ報告して終了してください。"
if [ "$over" -gt "$GRACE" ]; then
  printf '{"continue":false,"stopReason":"%s","systemMessage":"subagent cap exceeded - hard stop","hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"%s"}}\n' "$msg" "$msg"
else
  printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"%s"}}\n' "$msg"
fi
exit 0
