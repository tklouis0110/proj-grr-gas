"""Google の上の受入の読み戻し（spec §5.6・P2 の出口指標「受入の集計の不一致 0」）。

生成器が 1 セルでも変わればブックの名前が変わり、読み戻しが無いと赤になる（上げ直す）。
"""

from __future__ import annotations

from tools import google_accept


def test_every_accept_book_on_google_matches_the_independent_expected_values():
    code, lines = google_accept.check()
    assert code == 0, "\n".join(lines)
