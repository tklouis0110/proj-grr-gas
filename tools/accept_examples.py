"""Independent expected values for GRR (spec 5.2-5.4, 5.6, R-18, R-20-R-22)."""

import json
import math
import sys

import numpy as np
from scipy.stats import f as f_dist

# Spec 5.3 coefficient tables (AIAG MSA 4th edition).
K1 = {2: 0.8862, 3: 0.5908}
K2 = {2: 0.7071, 3: 0.5231}
K3 = {5: 0.4030, 6: 0.3742, 7: 0.3534, 8: 0.3375, 9: 0.3249, 10: 0.3146}
D4 = {2: 3.267, 3: 2.574}
A2 = {2: 1.880, 3: 1.023}
NAMES = ("A", "B", "C")


def _is_num(x):
    """Spec 5.2: a cell counts as a number only if int/float (not bool)."""
    return isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)


def _used_cells(example):
    """Spec 5.2 'used': appraiser <= a, trial <= r, part <= n.

    Returns (list of (i, t, j, value)).
    """
    c = example["config"]
    a, n, r = c["appraisers"], c["parts"], c["trials"]
    out = []
    for i in range(min(max(a, 0), 3)):
        grid = example["values"][NAMES[i]]
        for t in range(min(max(r, 0), 3)):
            for j in range(min(max(n, 0), 10)):
                out.append((i, t, j, grid[t][j]))
    return out


def _tolerance(config):
    """Spec 5.2 CFG_LSL/CFG_USL: tolerance only if both numbers and USL > LSL."""
    lsl, usl = config.get("lsl"), config.get("usl")
    if _is_num(lsl) and _is_num(usl) and usl > lsl:
        return usl - lsl
    return None


def _pct(x, tv):
    return 100.0 * x / tv


def _tol_pct(grr, tol, spread):
    """Spec 5.3: %GRR(tolerance) = 100 * spread * GRR / tolerance."""
    if tol is None:
        return None
    return 100.0 * spread * grr / tol


def _array(example):
    """Used cells as ndarray [a, r, n]."""
    c = example["config"]
    a, n, r = c["appraisers"], c["parts"], c["trials"]
    return np.array(
        [
            [[example["values"][NAMES[i]][t][j] for j in range(n)] for t in range(r)]
            for i in range(a)
        ],
        dtype=float,
    )


def _average_range(x, config, tol, scale):
    """Spec 5.3: average and range method. x has shape [a, r, n]."""
    a, r, n = x.shape
    rng = x.max(axis=1) - x.min(axis=1)  # [a, n]
    rbar_i = rng.mean(axis=1)
    rbarbar = float(rbar_i.mean())
    xbar_i = x.reshape(a, -1).mean(axis=1)
    xdiff = float(xbar_i.max() - xbar_i.min())
    part_means = x.transpose(2, 0, 1).reshape(n, -1).mean(axis=1)
    rp = float(part_means.max() - part_means.min())
    ucl_r = D4[r] * rbarbar
    r_out = int((rng > ucl_r).sum())
    xbarbar = float(x.mean())
    ev = rbarbar * K1[r]
    inner = (xdiff * K2[a]) ** 2 - ev**2 / (n * r)
    av = math.sqrt(inner) if inner > 0 else 0.0
    grr = math.sqrt(ev**2 + av**2)
    pv = rp * K3[n]
    tv = math.sqrt(grr**2 + pv**2)
    res = {
        "xbar_a": None,
        "xbar_b": None,
        "xbar_c": None,
        "rbar_a": None,
        "rbar_b": None,
        "rbar_c": None,
        "rbarbar": rbarbar,
        "xdiff": xdiff,
        "xbarbar": xbarbar,
        "rp": rp,
        "ucl_r": ucl_r,
        "r_out": r_out,
        "xbar_ucl": xbarbar + A2[r] * rbarbar,
        "xbar_lcl": xbarbar - A2[r] * rbarbar,
        "ev": ev,
        "av": av,
        "grr": grr,
        "pv": pv,
        "tv": tv,
    }
    for i in range(a):
        res["xbar_" + "abc"[i]] = float(xbar_i[i])
        res["rbar_" + "abc"[i]] = float(rbar_i[i])
    res.update(_ratios(ev, av, grr, pv, tv, tol, config, scale))
    res["part_means"] = [float(v) for v in part_means]
    return res


def _ratios(ev, av, grr, pv, tv, tol, config, scale):
    """Spec 5.3 / 5.4 / R-20: %, ndc, %tolerance; None when GRR or TV is 0."""
    zero = grr <= 1e-7 * scale or tv <= 1e-7 * scale
    if zero:
        return {
            "ev_pct": None,
            "av_pct": None,
            "grr_pct": None,
            "pv_pct": None,
            "ndc": None,
            "grr_tol_pct": None,
        }
    return {
        "ev_pct": _pct(ev, tv),
        "av_pct": _pct(av, tv),
        "grr_pct": _pct(grr, tv),
        "pv_pct": _pct(pv, tv),
        "ndc": math.floor(1.41 * pv / grr),
        "grr_tol_pct": _tol_pct(grr, tol, config["spread"]),
    }


def _anova(x, config, tol, scale):
    """Spec 5.4: two-way crossed ANOVA with interaction pooling."""
    a, r, n = x.shape
    xb = float(x.mean())
    xj = x.transpose(2, 0, 1).reshape(n, -1).mean(axis=1)
    xi = x.reshape(a, -1).mean(axis=1)
    xij = x.mean(axis=1)  # [a, n]
    ss_p = a * r * float(((xj - xb) ** 2).sum())
    ss_a = n * r * float(((xi - xb) ** 2).sum())
    ss_t = float(((x - xb) ** 2).sum())
    ss_e = float(((x - xij[:, None, :]) ** 2).sum())
    ss_ap = ss_t - ss_p - ss_a - ss_e
    df_p, df_a = n - 1, a - 1
    df_ap, df_e, df_t = (n - 1) * (a - 1), n * a * (r - 1), n * a * r - 1
    ms_p, ms_a, ms_ap, ms_e = ss_p / df_p, ss_a / df_a, ss_ap / df_ap, ss_e / df_e
    ms_tol = (1e-7 * scale) ** 2
    e_zero = ms_e <= ms_tol
    ap_zero = ms_ap <= ms_tol
    if e_zero:
        f_val = None
        p_val = None
        pooled = ap_zero
    else:
        f_val = ms_ap / ms_e
        p_val = float(f_dist.sf(max(0.0, f_val), df_ap, df_e))
        pooled = p_val >= config["alpha"]
    if pooled:
        ms_pool = (ss_ap + ss_e) / (df_ap + df_e)
        var_e, var_ap = ms_pool, 0.0
        var_a = (ms_a - ms_pool) / (n * r)
        var_p = (ms_p - ms_pool) / (a * r)
    else:
        var_e = ms_e
        var_ap = (ms_ap - ms_e) / r
        var_a = (ms_a - ms_ap) / (n * r)
        var_p = (ms_p - ms_ap) / (a * r)
    var_e, var_a, var_ap, var_p = (max(0.0, v) for v in (var_e, var_a, var_ap, var_p))
    ev, av, it, pv = (math.sqrt(v) for v in (var_e, var_a, var_ap, var_p))
    grr = math.sqrt(var_e + var_a + var_ap)
    tv = math.sqrt(grr**2 + pv**2)
    res = {
        "ss_p": ss_p,
        "ss_a": ss_a,
        "ss_ap": ss_ap,
        "ss_e": ss_e,
        "ss_t": ss_t,
        "df_p": df_p,
        "df_a": df_a,
        "df_ap": df_ap,
        "df_e": df_e,
        "df_t": df_t,
        "ms_p": ms_p,
        "ms_a": ms_a,
        "ms_ap": ms_ap,
        "ms_e": ms_e,
        "f": f_val,
        "p": p_val,
        "pooled": bool(pooled),
        "var_e": var_e,
        "var_a": var_a,
        "var_ap": var_ap,
        "var_p": var_p,
        "ev": ev,
        "av": av,
        "int": it,
        "grr": grr,
        "pv": pv,
        "tv": tv,
    }
    ratios = _ratios(ev, av, grr, pv, tv, tol, config, scale)
    res.update(ratios)
    zero = ratios["grr_pct"] is None
    res["int_pct"] = None if zero else _pct(it, tv)
    for key, var in (("ev", var_e), ("av", var_a), ("int", var_ap), ("pv", var_p)):
        res["contrib_" + key] = None if zero else 100.0 * var / tv**2
    res["contrib_grr"] = None if zero else 100.0 * (var_e + var_a + var_ap) / tv**2
    return res


def _verdict(config, ready, tol, selected):
    """Spec 5.4 judgement steps 1-5 (R-18, R-20, R-22). Returns (verdict, reason)."""
    if not ready:
        return "NA", "INCOMPLETE"
    if selected["grr_pct"] is None:
        return "NA", "ZERO"
    tol_basis = config["basis"] == "TOL"
    if tol_basis and tol is None:
        return "NA", "NO_TOL"
    pct = selected["grr_tol_pct"] if tol_basis else selected["grr_pct"]
    lim_ok, lim_ng = config["limit_ok"], config["limit_ng"]
    if lim_ok == "=PCT":
        lim_ok = pct
    if lim_ng == "=PCT":
        lim_ng = pct
    if pct <= lim_ok:
        verdict = "PASS"
    elif pct <= lim_ng:
        verdict = "COND"
    else:
        verdict = "FAIL"
    if verdict == "PASS" and selected["ndc"] < config["ndc_min"]:
        verdict = "COND"
    return verdict, None


def expected(example: dict) -> dict:
    """Spec 5.2-5.4: full expected result for one example."""
    c = example["config"]
    a, n, r = c["appraisers"], c["parts"], c["trials"]
    cells = _used_cells(example)
    missing = sum(1 for cell in cells if not _is_num(cell[3]))
    ready = a in (2, 3) and n in range(5, 11) and r in (2, 3) and missing == 0
    tol = _tolerance(c)
    lsl, usl = c.get("lsl"), c.get("usl")
    res_val = c.get("resolution")
    out = {
        "missing": missing,
        "ready": bool(ready),
        "tolerance": tol,
        "spec_warning": bool(_is_num(lsl) and _is_num(usl) and usl <= lsl),
        "resolution_note": bool(
            _is_num(res_val) and tol is not None and res_val > tol / 10
        ),
        "ar": None,
        "anova": None,
        "selected": None,
    }
    if ready:
        x = _array(example)
        scale = float(np.abs(x).max())
        out["ar"] = _average_range(x, c, tol, scale)
        out["anova"] = _anova(x, c, tol, scale)
        src = out["anova"] if c["method"] == "ANOVA" else out["ar"]
        out["selected"] = {
            k: src[k]
            for k in ("ev_pct", "av_pct", "grr_pct", "pv_pct", "ndc", "grr_tol_pct")
        }
    out["verdict"], out["verdict_reason"] = _verdict(c, ready, tol, out["selected"])
    return out


def main(argv) -> int:
    """Spec 5.6: write expected values for every example to a JSON file."""
    if len(argv) != 2:
        print("usage: accept_examples.py <examples.json> <out.json>")
        return 2
    with open(argv[0], encoding="utf-8") as fh:
        examples = json.load(fh)
    result = {e["id"]: expected(e) for e in examples}
    with open(argv[1], "w", encoding="utf-8") as fh:
        json.dump(result, fh, ensure_ascii=False, indent=1)
    print(f"wrote {len(result)} examples to {argv[1]}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
