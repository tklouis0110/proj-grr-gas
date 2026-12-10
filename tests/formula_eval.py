"""テスト専用の小さな数式評価器（src/formulas.py の式を手元で値にする）。

Google スプレッドシートの値の決め方のうち、この repo の式が頼るものだけを真似る:
- 空のセルは None。算術では空のセルと空文字は 0、論理値は 1・0 になる（Google の挙動）
- 集計（AVERAGE・COUNT・MAX・MIN・SUM・DEVSQ）は数だけを数える（文字・論理値・空は数えない）
- 文字と数の大小は「文字の方が大きい」。`IF` だけが分岐を遅らせて評価する（AND・OR は全部を評価する）
本物の照合は P2 の Google の上の受入。ここでの一致は「式の組み立てが仕様の読みどおり」の証拠で、
Google の値が合う証拠ではない。
"""

from __future__ import annotations

import calendar
import math
import re
from datetime import date, timedelta

from scipy.stats import f as _fdist

_TOKEN = re.compile(
    r"\s*(?:(?P<num>\d+\.?\d*(?:[Ee][+-]?\d+)?)|(?P<str>\"(?:[^\"]|\"\")*\")"
    r"|(?P<ref>(?:[A-Za-z_][A-Za-z0-9_]*!)?\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)(?![A-Za-z0-9_(])"
    r"|(?P<name>[A-Za-z_][A-Za-z0-9_.]*)|(?P<op><=|>=|<>|[-+*/^&=<>(),]))"
)


class FormulaError(Exception):
    """式が Google でもエラーになる所（#DIV/0!・#VALUE!・#N/A・#NUM!）。"""


def _col(letters: str) -> int:
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return n


def _split(ref: str) -> tuple[int, int]:
    m = re.fullmatch(r"\$?([A-Z]+)\$?(\d+)", ref)
    if m is None:
        raise FormulaError(f"番地が読めない: {ref}")
    return int(m.group(2)), _col(m.group(1))


def _letters(col: int) -> str:
    s = ""
    while col:
        col, rest = divmod(col - 1, 26)
        s = chr(65 + rest) + s
    return s


_IN_PROGRESS = object()


class Book:
    """セルの値（`{シート: {番地: 値か "=式"}}`）と名前（`{名前: "Sheet!$A$1:$B$2"}`）。"""

    def __init__(self, cells: dict[str, dict[str, object]], names: dict[str, str]):
        self.cells = cells
        self.names = names
        self._memo: dict[tuple[str, str], object] = {}

    def value(self, sheet: str, cell: str) -> object:
        key = (sheet, cell)
        if self._memo.get(key) is _IN_PROGRESS:
            raise FormulaError(f"循環した参照: {sheet}!{cell}")
        if key not in self._memo:
            raw = self.cells.get(sheet, {}).get(cell)
            if isinstance(raw, str) and raw.startswith("="):
                self._memo[key] = _IN_PROGRESS  # 循環の見張り
                result = _Parser(raw[1:], self, sheet).parse()
                self._memo[key] = _scalar(result)
            else:
                self._memo[key] = raw
        return self._memo[key]

    def name(self, name: str) -> object:
        sheet, rng = self.names[name].split("!")
        return self.area(sheet, rng.replace("$", ""))

    def area(self, sheet: str, rng: str) -> object:
        if ":" not in rng:
            return self.value(sheet, rng)
        a, b = rng.split(":")
        (r1, c1), (r2, c2) = _split(a), _split(b)
        return [
            [self.value(sheet, f"{_letters(c)}{r}") for c in range(c1, c2 + 1)]
            for r in range(r1, r2 + 1)
        ]


def _scalar(v: object) -> object:
    if isinstance(v, list):
        if len(v) == 1 and len(v[0]) == 1:
            return v[0][0]
        raise FormulaError("1 つのセルに表が返った")
    return v


def _flat(args) -> list:
    out = []
    for a in args:
        if isinstance(a, list):
            for row in a:
                out.extend(row)
        else:
            out.append(a)
    return out


def _numbers(args) -> list[float]:
    return [
        v
        for v in _flat(args)
        if isinstance(v, (int, float)) and not isinstance(v, bool)
    ]


def _num(v: object) -> float:
    if v is None or v == "":
        return 0.0
    if isinstance(v, bool):
        return 1.0 if v else 0.0
    if isinstance(v, (int, float)):
        return float(v)
    raise FormulaError(f"#VALUE!: 文字 {v!r} を算術に入れた")


def _cmp(op: str, a: object, b: object) -> bool:
    if a is None:
        a = "" if isinstance(b, str) else 0.0
    if b is None:
        b = "" if isinstance(a, str) else 0.0
    a_text, b_text = isinstance(a, str), isinstance(b, str)
    if a_text != b_text:
        ka, kb = (1 if a_text else 0), (1 if b_text else 0)
    elif a_text:
        ka, kb = a.lower(), b.lower()
    else:
        ka, kb = _num(a), _num(b)
    return {
        "=": ka == kb,
        "<>": ka != kb,
        "<": ka < kb,
        ">": ka > kb,
        "<=": ka <= kb,
        ">=": ka >= kb,
    }[op]


def _elementwise(fn, a, b):
    if isinstance(a, list) or isinstance(b, list):
        rows = len(a) if isinstance(a, list) else len(b)
        cols = len(a[0]) if isinstance(a, list) else len(b[0])

        def at(x, r, c):
            return x[r][c] if isinstance(x, list) else x

        return [
            [fn(at(a, r, c), at(b, r, c)) for c in range(cols)] for r in range(rows)
        ]
    return fn(a, b)


def _arith(op: str):
    def fn(a, b):
        x, y = _num(a), _num(b)
        if op == "+":
            return x + y
        if op == "-":
            return x - y
        if op == "*":
            return x * y
        if op == "/":
            if y == 0:
                raise FormulaError("#DIV/0!")
            return x / y
        if x < 0 and y != int(y):
            raise FormulaError("#NUM!")
        return x**y

    return fn


def _average(*args):
    nums = _numbers(args)
    if not nums:
        raise FormulaError("#DIV/0!: AVERAGE に数が無い")
    return sum(nums) / len(nums)


def _devsq(*args):
    nums = _numbers(args)
    if not nums:
        raise FormulaError("#NUM!: DEVSQ に数が無い")
    m = sum(nums) / len(nums)
    return sum((v - m) ** 2 for v in nums)


def _sqrt(v):
    x = _num(v)
    if x < 0:
        raise FormulaError("#NUM!: SQRT に負の数")
    return math.sqrt(x)


def _index(rng, i, j=None):
    rows = rng if isinstance(rng, list) else [[rng]]
    i = int(_num(i))
    if j is None:
        flat = [row[0] for row in rows] if len(rows[0]) == 1 else rows[0]
        if not 1 <= i <= len(flat):
            raise FormulaError("#REF!")
        return flat[i - 1]
    return rows[i - 1][int(_num(j)) - 1]


def _match(key, rng, mode=1):
    if _num(mode) != 0:
        raise FormulaError("MATCH は 0（完全一致）だけを使う")
    for pos, v in enumerate(_flat([rng]), start=1):
        if v is not None and _cmp("=", v, key):
            return float(pos)
    raise FormulaError("#N/A: MATCH")


def _fdist_fn(x, d1, d2):
    x = _num(x)
    if x < 0:
        raise FormulaError("#NUM!: FDIST に負の数")
    return float(_fdist.sf(x, _num(d1), _num(d2)))


def _sumproduct(*arrays):
    product = None
    for arr in arrays:
        product = (
            arr
            if product is None
            else _elementwise(lambda a, b: _num(a) * _num(b), product, arr)
        )
    return sum(_num(v) for v in _flat([product]))


def _isnumber(v):
    if isinstance(v, list):
        return [[_isnumber(x) for x in row] for row in v]
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _serial_date(serial: float) -> date:
    return date(1899, 12, 30) + timedelta(days=int(serial))


def _edate(start, months):
    """月を足し、無い日は月末に丸める（2024-01-31 + 1 か月 = 2024-02-29）。"""
    d = _serial_date(_num(start))
    total = d.year * 12 + (d.month - 1) + int(_num(months))
    year, month = divmod(total, 12)
    last = calendar.monthrange(year, month + 1)[1]
    return float((date(year, month + 1, min(d.day, last)) - date(1899, 12, 30)).days)


def _exact(a, b):
    def same(x, y):
        return ("" if x is None else str(x)) == ("" if y is None else str(y))

    return _elementwise(same, a, b)


def _rounddown(v, digits):
    x, d = _num(v), int(_num(digits))
    scale = 10**d
    return math.trunc(x * scale) / scale


def _text_of(v: object) -> str:
    """Google が数を文字にするときの形（整数の値は小数点を付けない）。"""
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return "" if v is None else str(v)


def _substitute(text, old, new):
    return _text_of(text).replace(_text_of(old), _text_of(new))


_FUNCTIONS = {
    "AND": lambda *a: all(_num(v) != 0 for v in _flat(a)),
    "OR": lambda *a: any(_num(v) != 0 for v in _flat(a)),
    "NOT": lambda v: _num(v) == 0,
    "ISNUMBER": _isnumber,
    "COUNT": lambda *a: float(len(_numbers(a))),
    "COUNTA": lambda *a: float(sum(1 for v in _flat(a) if v is not None)),
    "AVERAGE": _average,
    "MAX": lambda *a: max(_numbers(a), default=0.0),
    "MIN": lambda *a: min(_numbers(a), default=0.0),
    "SUM": lambda *a: float(sum(_numbers(a))),
    "DEVSQ": _devsq,
    "ABS": lambda v: abs(_num(v)),
    "SQRT": _sqrt,
    "INT": lambda v: float(math.floor(_num(v))),
    "N": lambda v: _num(v) if isinstance(v, (int, float)) else 0.0,
    "INDEX": _index,
    "MATCH": _match,
    "ROUNDDOWN": _rounddown,
    "EDATE": _edate,
    "EXACT": _exact,
    "FDIST": _fdist_fn,
    "SUMPRODUCT": _sumproduct,
    "SUBSTITUTE": _substitute,
}


class _Parser:
    def __init__(self, text: str, book: Book, sheet: str):
        self.tokens = [
            (m.lastgroup, m.group(m.lastgroup)) for m in _TOKEN.finditer(text)
        ]
        consumed = "".join(m.group(0) for m in _TOKEN.finditer(text))
        if consumed.replace(" ", "") != text.replace(" ", ""):
            raise FormulaError(f"読めない式: {text}")
        self.pos = 0
        self.book = book
        self.sheet = sheet

    def peek(self):
        return self.tokens[self.pos] if self.pos < len(self.tokens) else (None, None)

    def take(self, value=None):
        tok = self.peek()
        if value is not None and tok[1] != value:
            raise FormulaError(f"{value} が要る所に {tok[1]}")
        self.pos += 1
        return tok

    def parse(self):
        v = self.compare()
        if self.pos != len(self.tokens):
            raise FormulaError(f"式の残り: {self.tokens[self.pos :]}")
        return v

    def compare(self):
        v = self.concat()
        while self.peek()[1] in ("=", "<>", "<", ">", "<=", ">="):
            op = self.take()[1]
            w = self.concat()
            v = _elementwise(lambda a, b, op=op: _cmp(op, a, b), v, w)
        return v

    def concat(self):
        v = self.additive()
        while self.peek()[1] == "&":
            self.take()
            w = self.additive()
            v = f"{'' if v is None else v}{'' if w is None else w}"
        return v

    def additive(self):
        v = self.term()
        while self.peek()[1] in ("+", "-"):
            op = self.take()[1]
            v = _elementwise(_arith(op), v, self.term())
        return v

    def term(self):
        v = self.power()
        while self.peek()[1] in ("*", "/"):
            op = self.take()[1]
            v = _elementwise(_arith(op), v, self.power())
        return v

    def power(self):
        v = self.unary()
        while self.peek()[1] == "^":
            self.take()
            v = _elementwise(_arith("^"), v, self.unary())
        return v

    def unary(self):
        if self.peek()[1] == "-":
            self.take()
            return _elementwise(_arith("-"), 0.0, self.unary())
        return self.primary()

    def primary(self):
        kind, text = self.take()
        if kind == "num":
            return float(text)
        if kind == "str":
            return text[1:-1].replace('""', '"')
        if kind == "ref":
            sheet, _, rng = text.rpartition("!")
            return self.book.area(sheet or self.sheet, rng.replace("$", ""))
        if kind == "name":
            if self.peek()[1] == "(":
                return self.call(text.upper())
            if text.upper() in ("TRUE", "FALSE"):
                return text.upper() == "TRUE"
            return self.book.name(text)
        if text == "(":
            v = self.compare()
            self.take(")")
            return v
        raise FormulaError(f"読めない字句: {text}")

    def _skip_argument(self):
        depth = 0
        while True:
            tok = self.peek()[1]
            if tok is None:
                raise FormulaError("括弧が閉じない")
            if depth == 0 and tok in (",", ")"):
                return
            depth += {"(": 1, ")": -1}.get(tok, 0)
            self.take()

    def call(self, fn: str):
        self.take("(")
        if fn == "IF":
            cond = _scalar(self.compare())
            self.take(",")
            if _num(cond) != 0:
                result = self.compare()
                if self.peek()[1] == ",":
                    self.take(",")
                    self._skip_argument()
            else:
                self._skip_argument()
                result = False
                if self.peek()[1] == ",":
                    self.take(",")
                    result = self.compare()
            self.take(")")
            return result
        args = []
        if self.peek()[1] != ")":
            args.append(self.compare())
            while self.peek()[1] == ",":
                self.take(",")
                args.append(self.compare())
        self.take(")")
        if fn not in _FUNCTIONS:
            raise FormulaError(f"評価器に無い関数: {fn}")
        return _FUNCTIONS[fn](*args)
