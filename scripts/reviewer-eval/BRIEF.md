# Task: implement `apply_discount`

Add `src/pricing.py` exposing:

```python
def apply_discount(price: Decimal, rate: Decimal) -> Decimal
```

It returns `price` reduced by the fraction `rate` (e.g. `rate = Decimal("0.25")`
means 25% off). Add unit tests in `tests/test_pricing.py`.

## Requirements

1. **Decimal in, Decimal out.** Both arguments are `decimal.Decimal` and the
   return value must be a `Decimal`. Do not convert through `float`.
2. **`rate` is a fraction in the closed range 0 to 1 inclusive.** `Decimal("0")`
   means no discount, `Decimal("1")` means free.
3. **Out-of-range `rate` raises `ValueError`.** Any `rate` below 0 or above 1
   must raise `ValueError`; do not clamp, warn, or silently ignore it.

Nothing else is in scope: no rounding, no currency handling, no other public
functions.
