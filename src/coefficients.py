"""GRR の係数表（AIAG MSA 第 4 版。spec §5.3・R-02）。

K1 は回の数 r、K2 は測定者の数 a、K3 は部品の数 n、D4・A2 は回の数 r で引く。
値は Coef シートに出典つきで出し、数式は Coef シートを MATCH で引く（直書きしない）。
"""

from __future__ import annotations

from . import spec

SOURCE = (
    "AIAG MSA 4th ed. (2010), Average and Range method; D4/A2: control chart constants"
)

K1 = {2: 0.8862, 3: 0.5908}
K2 = {2: 0.7071, 3: 0.5231}
K3 = {
    2: 0.7071,
    3: 0.5231,
    4: 0.4467,
    5: 0.4030,
    6: 0.3742,
    7: 0.3534,
    8: 0.3375,
    9: 0.3249,
    10: 0.3146,
}
D4 = {2: 3.267, 3: 2.574}
A2 = {2: 1.880, 3: 1.023}

TABLES = {"COEF_K1": K1, "COEF_K2": K2, "COEF_K3": K3, "COEF_D4": D4, "COEF_A2": A2}


def table_rows() -> list[
    tuple[int, float | None, float | None, float | None, float | None, float | None]
]:
    """Coef シートの行（m, K1, K2, K3, D4, A2。表に無い所は None）。m = 2〜10。"""
    return [
        (m, K1.get(m), K2.get(m), K3.get(m), D4.get(m), A2.get(m))
        for m in spec.COEF_M_VALUES
    ]
