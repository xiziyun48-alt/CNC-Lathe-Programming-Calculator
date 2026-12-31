#!/usr/bin/env python3
"""
Static G-code & Macro B Linter for KND K1000T-Ci CNC Lathe (G-code System A).
Derived strictly from KND K1000T-Ci Programming Manual (B039B-0202-T31N-0002, V3.1.13a).
"""
import argparse
import json
import re
import sys
from pathlib import Path

COMMENT_RE = re.compile(r"\(([^)]*)\)")
WORD_RE = re.compile(r"([A-Za-z])(\s*(?:[-+]?(?:\d+(?:\.\d*)?|\.\d+)|-?#\d+|-?\[[^\]]+\]))")


def lint_knd(text: str, inc_system: str = "is-b"):
    scale = 10000 if inc_system == "is-c" else 1000
    errors = []
    warnings = []
    lines = text.splitlines()

    has_g99 = False
    has_m30 = False
    g76_r_fin = None
    g76_q_min = None
    g83_active = False
    while_stack = []

    for idx, raw_line in enumerate(lines, start=1):
        line = raw_line.strip()
        if not line or line == "%":
            continue

        # 1. Comment checks (Manual P103: no ';' or '%' inside comments)
        for cm in COMMENT_RE.finditer(line):
            cbody = cm.group(1)
            if ";" in cbody or "%" in cbody:
                errors.append((idx, "KND-CMT", f"Comment contains forbidden ';' or '%': ({cbody})"))

        code_only = COMMENT_RE.sub("", line).split(";")[0].strip()
        if not code_only or re.match(r"^O\d+$", code_only, re.I):
            continue

        # 2. Spurious N0000/N0010 sequential prefix check
        if re.match(r"^N0\d{3}\s", code_only):
            errors.append((idx, "KND-SEQ", f"Unexpected sequential N-prefix: {code_only}"))

        code_no_lbl = re.sub(r"^N\d+\s*", "", code_only).strip()
        if not code_no_lbl:
            continue

        # 3. Macro B checks (Manual P230-252)
        if re.search(r"\bG65\s+H\d+", code_no_lbl, re.I):
            errors.append((idx, "KND-MACA", f"GSK Macro A (G65 Hxx) is not supported on K1000T-Ci: {code_no_lbl}"))

        if re.search(r"(?<![A-Za-z])ABS\s*\[", code_no_lbl, re.I):
            errors.append((idx, "KND-ABS", f"ABS[...] alarms on floats in K1000T-Ci (Manual P248); use FABS[...]: {code_no_lbl}"))

        # Check integer division in macro expressions (e.g., /2* or /360- without decimal point)
        if "#" in code_no_lbl:
            for dm in re.finditer(r"/(\d+)(?![.\d])", code_no_lbl):
                errors.append((idx, "KND-INTDIV", f"Bare integer divisor '/{dm.group(1)}' risks integer truncation on K1000T-Ci (Manual P251-252): {code_no_lbl}"))

        wm = re.match(r"^WHILE\s*\[(.+)\]\s*DO\s*(\d+)", code_no_lbl, re.I)
        if wm:
            while_stack.append((wm.group(2), idx))
            continue
        em = re.match(r"^END\s*(\d+)", code_no_lbl, re.I)
        if em:
            if not while_stack or while_stack[-1][0] != em.group(1):
                errors.append((idx, "KND-LOOP", f"Unmatched END{em.group(1)}"))
            else:
                while_stack.pop()
            continue

        if re.match(r"^(?:IF\s*\[|GOTO\s*\d+|#\d+\s*=)", code_no_lbl, re.I):
            # Check G32 Q#1 step size if stepping #1 by > 360
            sm = re.match(r"^#1\s*=\s*#1\s*\+\s*(\d+(?:\.\d+)?)$", code_no_lbl)
            if sm and float(sm.group(1)) >= 360.0:
                errors.append((idx, "KND-Q360", f"Suspicious #1 angle step >= 360 (K1000T-Ci Q is degrees 0..360): {code_no_lbl}"))
            continue

        # 4. Parse CNC words
        words = []
        gcodes = []
        mcodes = []
        for m in WORD_RE.finditer(code_no_lbl):
            addr = m.group(1).upper()
            val_str = m.group(2).replace(" ", "")
            words.append((addr, val_str))
            if addr == "G":
                try:
                    gcodes.append(float(val_str))
                except ValueError:
                    pass
            elif addr == "M":
                try:
                    mcodes.append(int(float(val_str)))
                except ValueError:
                    pass

        if 99.0 in gcodes:
            has_g99 = True

        # Single M per block (Manual P93)
        if len(mcodes) > 1:
            errors.append((idx, "KND-MULTI-M", f"Multiple M-codes in one block (Manual P93): {code_no_lbl}"))

        # M30 alone on line (Manual P95)
        if 30 in mcodes:
            has_m30 = True
            if len(words) > 1:
                errors.append((idx, "KND-M30", f"M30 must be on its own block (Manual P95): {code_no_lbl}"))

        # Forbidden GSK-only G codes (System A)
        for g in gcodes:
            if g == 78.0:
                errors.append((idx, "PS1205", f"G78 is illegal in K1000T-Ci System A (use G76 E01): {code_no_lbl}"))
            elif g in (6.2, 6.3, 7.2, 7.3):
                errors.append((idx, "PS1205", f"G{g} is illegal/incompatible on K1000T-Ci (use Macro B): {code_no_lbl}"))

        word_map = {a: v for a, v in words}

        # Tool code validation: T01..T12, offset 00..32
        if "T" in word_map:
            tval = word_map["T"]
            if not re.match(r"^\d{4}$", tval):
                errors.append((idx, "KND-TOOL", f"Tool code must be 4 digits TxxYY: T{tval}"))
            else:
                t_no = int(tval[:2])
                o_no = int(tval[2:])
                if t_no < 1 or t_no > 12:
                    errors.append((idx, "KND-TOOL", f"Tool station {t_no} out of K1000T-Ci range 01..12: T{tval}"))
                if o_no > 32:
                    errors.append((idx, "KND-TOOL", f"Offset number {o_no} out of K1000T-Ci range 00..32: T{tval}"))

        # G71 check: no J parameter (GSK-only); F belongs on line 2 (P Q), not line 1 (U R)
        if 71.0 in gcodes:
            if "J" in word_map:
                errors.append((idx, "KND-G71J", f"G71 J parameter is GSK-only and illegal on K1000T-Ci: {code_no_lbl}"))
            if "P" not in word_map and "Q" not in word_map and "F" in word_map:
                errors.append((idx, "KND-G71F", f"G71 F must be on line 2 (G71 P Q U W F), not line 1 (Manual P142): {code_no_lbl}"))

        # G74 / G75 checks (Manual P157-159: P/Q must be integer without decimal when PQDOT=0)
        if 74.0 in gcodes or 75.0 in gcodes:
            for pq in ("P", "Q"):
                if pq in word_map:
                    if "." in word_map[pq]:
                        errors.append((idx, "PS1202", f"G74/G75 {pq} must be integer without decimal (PQDOT=0): {code_no_lbl}"))
                    elif not word_map[pq].startswith("#") and int(word_map[pq]) <= 0:
                        errors.append((idx, "KND-G7475", f"G74/G75 {pq} must be > 0: {code_no_lbl}"))

        # G76 checks (Manual P159-166: PS0514 k > d + Δd, PQDOT integer P/Q, E00..13)
        if 76.0 in gcodes:
            if "X" not in word_map and "U" not in word_map and "Z" not in word_map and "W" not in word_map:
                # Line 1
                if "P" in word_map and not re.match(r"^\d{6}$", word_map["P"]):
                    errors.append((idx, "KND-G76P1", f"G76 line 1 P must be 6 digits: P{word_map['P']}"))
                if "Q" in word_map:
                    if "." in word_map["Q"]:
                        errors.append((idx, "PS1202", f"G76 line 1 Q must be integer without decimal: {code_no_lbl}"))
                    else:
                        g76_q_min = int(word_map["Q"])
                if "R" in word_map:
                    g76_r_fin = float(word_map["R"])
                if "E" in word_map:
                    if not re.match(r"^[01][0-3]$", word_map["E"]):
                        errors.append((idx, "KND-G76E", f"G76 E must be [0|1][0..3] (e.g. E01): E{word_map['E']}"))
            else:
                # Line 2
                for pq in ("P", "Q"):
                    if pq in word_map and "." in word_map[pq]:
                        errors.append((idx, "PS1202", f"G76 line 2 {pq} must be integer without decimal: {code_no_lbl}"))
                if "P" in word_map and "Q" in word_map and not word_map["P"].startswith("#") and not word_map["Q"].startswith("#"):
                    p_k = int(word_map["P"])
                    q_first = int(word_map["Q"])
                    d_int = round((g76_r_fin or 0.0) * scale)
                    if not (p_k > d_int + q_first):
                        errors.append((idx, "PS0514", f"G76 violates k > d + Δd (Manual P165 Note 6): P={p_k}, d={d_int}, Q={q_first}"))
                    if g76_q_min is not None and g76_q_min > q_first:
                        errors.append((idx, "KND-G76Q", f"G76 Q(min)={g76_q_min} > Q(first)={q_first}"))
                if "L" in word_map:
                    if "." in word_map["L"] or not (1 <= int(word_map["L"]) <= 99):
                        errors.append((idx, "KND-G76L", f"G76 L must be integer 1..99: L{word_map['L']}"))

        # G92 checks (Manual P137-138, P160)
        if 92.0 in gcodes:
            for jk in ("J", "K"):
                if jk in word_map:
                    v = float(word_map[jk])
                    if v < 0.01 or v > 4.0:
                        errors.append((idx, "KND-G92JK", f"G92 {jk}{word_map[jk]} out of K1000T-Ci accel ratio 0.01..4.0 (use P for runout!): {code_no_lbl}"))
            if "P" not in word_map:
                warnings.append((idx, "KND-G92P", f"G92 omits P runout width (Manual P160 recommends explicit P0..99): {code_no_lbl}"))
            else:
                if "." in word_map["P"] or not (0 <= int(word_map["P"]) <= 99):
                    errors.append((idx, "KND-G92P", f"G92 P must be integer 0..99: P{word_map['P']}"))
            if "Q" in word_map and not word_map["Q"].startswith("#"):
                qv = float(word_map["Q"])
                if qv < 0 or qv > 360:
                    errors.append((idx, "KND-G92Q", f"G92 Q start angle must be 0..360 deg: Q{word_map['Q']}"))

        # G32 Q check (Manual P37/P40 Note 2: degrees 0..360)
        if 32.0 in gcodes and "Q" in word_map and not word_map["Q"].startswith("#"):
            qv32 = float(word_map["Q"])
            if qv32 < 0 or qv32 > 360:
                errors.append((idx, "KND-G32Q", f"G32 Q start angle must be 0..360 deg (not 0.001 deg): Q{word_map['Q']}"))

        # G83 / G83.5 drilling cycle checks (Manual P110, P116-117)
        if 83.0 in gcodes or 83.5 in gcodes:
            g83_active = True
            if "Q" in word_map and not word_map["Q"].startswith("#"):
                if "." not in word_map["Q"]:
                    errors.append((idx, "PS1202", f"G83 Q must have decimal point (mm): {code_no_lbl}"))
                elif float(word_map["Q"]) <= 0:
                    errors.append((idx, "KND-G83Q", f"G83 Q must be > 0: {code_no_lbl}"))
        if 80.0 in gcodes:
            g83_active = False

        # Decimal point check (POD=1 safety, Manual P72): X/Z/U/W/R/F/I/K must have '.' unless macro var
        for addr, val_str in words:
            if addr in ("X", "Z", "U", "W", "R", "F", "I", "K"):
                if val_str.startswith("#") or val_str.startswith("-#") or "[" in val_str:
                    continue
                if 4.0 in gcodes and addr == "P":
                    continue
                if "." not in val_str:
                    errors.append((idx, "PS1202-POD", f"Missing decimal point on {addr}{val_str} (POD=1 safety, Manual P72): {code_no_lbl}"))

    if while_stack:
        errors.append((while_stack[-1][1], "KND-LOOP", f"Unclosed WHILE DO{while_stack[-1][0]}"))
    if not has_g99:
        warnings.append((1, "KND-G99", "Program does not set G99 (K1000T-Ci boots in G98)"))
    if not has_m30:
        warnings.append((len(lines), "KND-M30", "Program missing M30"))
    if g83_active:
        errors.append((len(lines), "KND-G80", "G83/G83.5 drilling cycle not cancelled with G80"))

    return errors, warnings


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--inc-system", choices=["is-b", "is-c"], default="is-b")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()

    results = []
    any_err = False
    for fp in args.files:
        p = Path(fp)
        errs, warns = lint_knd(p.read_text(encoding="utf-8"), inc_system=args.inc_system)
        if errs:
            any_err = True
        results.append({
            "file": str(p),
            "errors": [{"line": l, "code": c, "msg": m} for l, c, m in errs],
            "warnings": [{"line": l, "code": c, "msg": m} for l, c, m in warns],
        })

    if args.json:
        print(json.dumps(results, ensure_ascii=False, indent=2))
    else:
        for r in results:
            print(f"{r['file']}: {len(r['errors'])} errors, {len(r['warnings'])} warnings")
            for e in r["errors"]:
                print(f"  [ERR] L{e['line']} {e['code']}: {e['msg']}")
            for w in r["warnings"]:
                print(f"  [WARN] L{w['line']} {w['code']}: {w['msg']}")

    sys.exit(1 if any_err else 0)


if __name__ == "__main__":
    main()
