"""係数表が AIAG MSA 第 4 版の値であること（spec §5.3）。"""

from __future__ import annotations

from src import coefficients


def test_values_match_the_spec_table():
    assert coefficients.K1 == {2: 0.8862, 3: 0.5908}
    assert coefficients.K2 == {2: 0.7071, 3: 0.5231}
    assert {n: coefficients.K3[n] for n in range(5, 11)} == {
        5: 0.4030,
        6: 0.3742,
        7: 0.3534,
        8: 0.3375,
        9: 0.3249,
        10: 0.3146,
    }
    assert coefficients.D4 == {2: 3.267, 3: 2.574}
    assert coefficients.A2 == {2: 1.880, 3: 1.023}


def test_table_rows_cover_m_2_to_10():
    rows = coefficients.table_rows()
    assert [row[0] for row in rows] == list(range(2, 11))
    assert rows[0] == (2, 0.8862, 0.7071, 0.7071, 3.267, 1.880)
    assert rows[-1] == (10, None, None, 0.3146, None, None)
