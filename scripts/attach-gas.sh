#!/usr/bin/env bash
# 実行時スクリプト（gas/）を、スプレッドシートに付ける。
#
#   bash scripts/attach-gas.sh <スプレッドシートの ID> <名前>
#
# <名前> は作業フォルダの名前（out/clasp/<名前>/。スクリプトの ID を持つ .clasp.json が残る）。
# 英数字と . _ - だけ（先頭は英数字）。
# 付ける先は、このプロジェクトが作ったスプレッドシートだけ。clasp のログインが要る
# （npx -y @google/clasp show-authorized-user で確かめる）。
#
# 何をするか: スプレッドシートに付くスクリプトのプロジェクトを作り（同じ名前の作業フォルダが
# あれば作らず、そのプロジェクトへ送り直す）、gas/ の 4 ファイルを送り、引き戻して、
# repo のファイルと同じことを確かめる。Drive のファイルは消さない・共有は変えない。
# verify.sh からは呼ばない（外に書く操作）。
#
# **同じスプレッドシートに 2 回付けない。** 付いたスクリプトが 2 つあると、両方のトリガーが
# 走り、後で直した版は片方にしか届かない。この道具は、out/clasp/ の下に同じスプレッドシートの
# 作業フォルダが別の名前であれば止まる。別の PC や作り直した作業ツリーでは分からないので、
# 作業フォルダ（.clasp.json）を写してから呼ぶ。
set -eu
# clasp の版を固定する（オーナーのログインを、その時点の npm の最新版に渡さない）。
CLASP_PACKAGE="@google/clasp@3.4.1"
if [ "$#" -ne 2 ]; then
  echo "使い方: bash scripts/attach-gas.sh <スプレッドシートの ID> <名前>" >&2
  exit 2
fi
sheet_id="$1"
name="$2"
case "$sheet_id" in
  '' | *[!A-Za-z0-9_-]*)
    echo "スプレッドシートの ID の形でない（英数字と _ - だけ。URL ではなく ID を渡す）" >&2
    exit 2
    ;;
esac
case "$name" in
  '' | [!A-Za-z0-9]* | *[!A-Za-z0-9._-]*)
    echo "名前に使えるのは英数字と . _ - だけ（先頭は英数字）" >&2
    exit 2
    ;;
esac
top="$(git rev-parse --show-toplevel)"
gas="${top}/gas"
root="${top}/out/clasp"
work="${root}/${name}"
files="appsscript.json Constants.js Logic.js Code.js"
parent_line="\"parentId\": \"${sheet_id}\""
clasp() { npx -y "$CLASP_PACKAGE" "$@"; }

if [ -f "${work}/.clasp.json" ]; then
  grep -Fq "$parent_line" "${work}/.clasp.json" || {
    echo "out/clasp/${name} は別のスプレッドシートのもの（.clasp.json の parentId が違う）" >&2
    exit 1
  }
else
  for other in "$root"/*/.clasp.json; do
    [ -f "$other" ] || continue
    if grep -Fq "$parent_line" "$other"; then
      echo "このスプレッドシートには、もうスクリプトが付いています（$(basename "$(dirname "$other")")）。同じ名前で呼んで送り直す" >&2
      exit 1
    fi
  done
  mkdir -p "$work"
  (cd "$work" && clasp create-script --parentId "$sheet_id" --title "GRR runtime (${name})" >/dev/null)
fi
for file in $files .claspignore; do cp "${gas}/${file}" "${work}/${file}"; done
(cd "$work" && clasp push -f >/dev/null)

rm -rf "${work}/pulled"
mkdir "${work}/pulled"
cp "${work}/.clasp.json" "${work}/pulled/.clasp.json"
(cd "${work}/pulled" && clasp pull >/dev/null)
for file in $files; do
  cmp -s "${work}/pulled/${file}" "${gas}/${file}" || {
    echo "引き戻した ${file} が repo と違う" >&2
    exit 1
  }
done
echo "付けました: ${name}（4 ファイルを送り、引き戻して repo と同じ）"
