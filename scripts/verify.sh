#!/usr/bin/env bash
# verify.sh — 受入判定の実体（VERIFIER / PROCESS §9.2）
#
# plan の task の Run:（既定 bash scripts/verify.sh）が呼ぶ受入判定の実体。登録した検査を上から順に実行し、
#   - 全て成功  -> exit 0
#   - 1つでも失敗 -> 非0（最初の失敗で止める）
# にする。出力は失敗箇所のみ。スタックトレース全体は出さない。
#
# ハーネス非依存: このスクリプトは Claude Code / Codex / OpenCode / 並列
# オーケストレータのいずれからも同じ挙動で呼べる。各ツールのサブエージェント
# 定義（.claude/agents/verify.md ・ .codex/agents/verify.toml）は
# これを呼ぶだけの薄いラッパーにする。
#
# 破壊的コマンド（rm -rf / git reset --hard / db drop / マイグレーション巻き戻し）
# とネットワーク書き込み（デプロイ・外部APIへの書き込み）は入れない。

set -u

# --- 実体検査（controller が登録する。plan の Run: はこのスクリプトを 1 本呼ぶだけなので、
#     入口 `bash scripts/verify.sh` 自身をここに書かない。存在するものだけ残す） ---
# 例:
#   "pytest tests/ -q"
#   "ruff check src/"
#   "mypy src/"
#   "npm test --silent"
#   "npm run lint --silent"
#   "npx tsc --noEmit"
CHECKS=(
  "cd \"$(git rev-parse --show-toplevel)\" && test -x .venv/bin/python || { echo '.venv が無い。uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt'; exit 1; }"
  "cd \"$(git rev-parse --show-toplevel)\" && env -u UPDATE_FORMULA_GOLDEN .venv/bin/python -m pytest -q -p no:cacheprovider"
  "cd \"$(git rev-parse --show-toplevel)\" && .venv/bin/ruff check src tests tools"
  "cd \"$(git rev-parse --show-toplevel)\" && .venv/bin/ruff format --check src tests tools"
  "cd \"$(git rev-parse --show-toplevel)\" && node --test --test-reporter=dot gas/tests/logic.test.js gas/tests/code.test.js"
)

if [ "${#CHECKS[@]}" -eq 0 ]; then
  echo "verify: 受入コマンドが未設定です（scripts/verify.sh の CHECKS を埋めてください）" >&2
  exit 2
fi

# --- 行数の ratchet（任意。PROCESS §9.2・§7「ファイルの行数の上限」） ---
# MAX_LINES: 1 ファイルの行数の上限。0 なら何もしない（雛形は 0。値はプロジェクトが決めて書く）。
# RATCHET_PATHS: 見る範囲（git の pathspec。例 "src" ":(exclude)package-lock.json"）。git が追跡しているファイルと、
#   追跡していないが ignore されていないファイルを見る。バイナリは数えない。
# 基準の一覧 scripts/verify-oversize.txt（commit する。1 行 1 パス、# で始まる行は注記）に載っているファイルは、
#   超えたままでも通し、画面に出さず .verify/oversize.txt に書く（セッションの始めに pending-work が出す）。
#   基準に無いファイルが新しく超えたら FAIL。初めて値を書いたら一度回し、FAIL に出たもののうち残すものを基準の一覧に足す。
MAX_LINES=0
RATCHET_PATHS=( "." )

ratchet() {
  local top base out listing rc line f n new="" over="" overpaths="" gone="" baselist=""
  if [ "$MAX_LINES" -le 0 ]; then   # 何もしない。作業ツリーなら古い候補のファイルだけ消す（作業ツリーでなくても git が無くても静かに通す）
    top=$(git rev-parse --show-toplevel 2>/dev/null) && rm -f "$top/.verify/oversize.txt"
    return 0
  fi
  top=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "FAIL: 行数の ratchet — git の作業ツリーではない"; return 1; }
  base="$top/scripts/verify-oversize.txt"
  out="$top/.verify/oversize.txt"
  listing=$(cd "$top" && git -c core.quotePath=false grep --no-color -I -c --untracked -e '^' -- "${RATCHET_PATHS[@]}")
  rc=$?
  if [ "$rc" -gt 1 ]; then echo "FAIL: 行数の ratchet — git grep が失敗した (exit $rc)"; return 1; fi
  if [ -f "$base" ]; then baselist=$(tr -d '\r' < "$base" | LC_ALL=C sed -e "1s/^$(printf '\357\273\277')//" -e '/^#/d' -e '/^[[:space:]]*$/d'); fi   # macOS の sed は \r を読まないので tr で落とす
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    n="${line##*:}"; f="${line%:*}"
    case "$n" in ''|*[!0-9]*) echo "FAIL: 行数の ratchet — git grep の出力が読めない（$line）"; return 1;; esac   # 数でなければ飛ばさず止める
    [ "$n" -gt "$MAX_LINES" ] || continue
    if [ -n "$baselist" ] && printf '%s\n' "$baselist" | grep -Fxq -- "$f"; then
      over="${over}over"$'\t'"${n}"$'\t'"${f}"$'\n'
      overpaths="${overpaths}${f}"$'\n'
    else
      new="${new}  ${f}（${n} 行）"$'\n'
    fi
  done <<EOF
$listing
EOF
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    printf '%s' "$overpaths" | grep -Fxq -- "$f" || gone="${gone}gone"$'\t'"-"$'\t'"${f}"$'\n'
  done <<EOF
$baselist
EOF
  mkdir -p "$top/.verify"
  printf '# verify %s 上限 %s\n%s%s' "$(date '+%Y-%m-%d %H:%M')" "$MAX_LINES" "$over" "$gone" > "$out"
  if [ -n "$new" ]; then
    echo "FAIL: 行数の ratchet — 新しく ${MAX_LINES} 行を超えたファイル:"
    printf '%s' "$new"
    echo "  分けて直す。意図して残すなら scripts/verify-oversize.txt に足す（controller の Ruling）"
    return 1
  fi
  return 0
}
ratchet || exit 1

fail=0
for cmd in "${CHECKS[@]}"; do
  out=$(eval "$cmd" 2>&1)
  code=$?
  if [ "$code" -ne 0 ]; then
    echo "FAIL: $cmd  (exit $code)"
    # 失敗の核心だけを出す（末尾20行に丸める。全トレースは貼らない）
    echo "$out" | tail -n 20
    echo "---"
    fail=1
    break
  fi
done

if [ "$fail" -eq 0 ]; then
  echo "PASS: ${#CHECKS[@]} checks"
  exit 0
fi
exit 1
