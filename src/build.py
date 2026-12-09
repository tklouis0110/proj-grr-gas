"""GRR の調査の雛形と台帳の入れ物（Google Drive の変換に渡す .xlsx）を作る CLI。

xbar-r-gas 3c686de の build を写して直した（版の代わりにファイルの種類を選ぶ。配色は 1 つ）。
"""

from __future__ import annotations

import argparse
import os
import sys
from collections.abc import Sequence
from pathlib import Path

from . import i18n
from .ledger_book import build_ledger
from .workbook import build_study

OUTPUT_STEMS = {"study": "grr_study", "ledger": "grr_ledger"}
BUILDERS = {"study": build_study, "ledger": build_ledger}


def output_name(kind: str, language: str = "ja") -> str:
    """出力のファイル名。日本語だけ接尾辞を付けない。"""
    i18n.check_language(language)
    stem = OUTPUT_STEMS[kind]
    return f"{stem}.xlsx" if language == "ja" else f"{stem}_{language}.xlsx"


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m src.build",
        description="GRR の調査の雛形と台帳（Google Drive の変換に渡す .xlsx）を作ります。",
    )
    parser.add_argument(
        "--file",
        choices=tuple(OUTPUT_STEMS),
        default="study",
        help="作るファイル（既定: study）",
    )
    parser.add_argument(
        "--lang",
        choices=i18n.LANGUAGES,
        default="ja",
        help="言語のセルの初めの値と、メモ・入力規則の文の言語（ja/en/th）。画面は言語のセルで替えられる",
    )
    parser.add_argument(
        "--out", type=Path, default=Path("out"), help="出力のディレクトリ（既定: out）"
    )
    parser.add_argument(
        "--force", action="store_true", help="あるファイルを確かめずに上書きする"
    )
    return parser


def _confirm_overwrite(path: Path) -> bool:
    if not path.exists():
        return True
    if not sys.stdin.isatty():
        return False
    answer = input(f"{path} はすでにあります。上書きしますか？ [y/N]: ").strip().lower()
    return answer in {"y", "yes"}


def main(argv: Sequence[str] | None = None) -> int:
    args = _parser().parse_args(argv)
    output_path = args.out / output_name(args.file, args.lang)
    try:
        if not args.force and not _confirm_overwrite(output_path):
            print(
                f"上書きをやめました: {output_path}（自動の実行では --force を付ける）",
                file=sys.stderr,
            )
            return 1
        workbook = BUILDERS[args.file](args.lang)
        args.out.mkdir(parents=True, exist_ok=True)
        # 一時ファイルに書いてから置き換える（途中で失敗しても壊れた .xlsx を残さない）
        partial = output_path.with_name(output_path.name + ".part")
        try:
            workbook.save(partial)
            os.replace(partial, output_path)
        finally:
            partial.unlink(missing_ok=True)
    except Exception as exc:  # noqa: BLE001 - CLI の境ではトレースバックを見せない
        print(f"作れませんでした: {exc}", file=sys.stderr)
        return 1
    print(f"作りました: {output_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
