"""
Rebuild the rulebook's Weapons Chart into public/data/tables.json.

Grid structure comes from PyMuPDF's geometric table detection, but every cell's
text is re-read from the page's words (sorted by position) so spaces and signs
survive.  Columns are identified from the right edge, because the book uses
several grid widths for the same logical columns.

Range MODs sit in coloured cells that often span two range bands (e.g. the
"-3" printed across both 24" and 32").  A merged cell centres its number on the
boundary between the two band columns, so band assignment is done by x position:
a value centred on a boundary belongs to both neighbouring bands.
"""
import json
import re
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "eng-n5-update-5-3.pdf"
OUT = ROOT / "public" / "data" / "tables.json"

BAND_RE = re.compile(r'^(\d+)\s*["”]?$')
PROFILE_RE = re.compile(r"^(ARM|BTS|STR|S)=")
VALUE_RE = re.compile(r"^[+-]?\d+$")
FIELD_KEYS = ["traits", "nsr", "sr", "ammo", "b", "ps"]  # from the right edge
HEADER_TOKEN_RE = re.compile(
    r"(NAME|RANGE|PS|B|AMMUNITION|SAVING|ROLL|ATTRIBUTE|NUMBER|OF|ROLLS|TRAITS?|SAVING ROLL ATTRIBUTE|NUMBER OF SAVING ROLLS)")


def clean(s):
    s = s.replace("\u2008", " ").replace("\u2009", " ").replace("\u202f", " ").replace("\u00a0", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def fix_signs(s):
    s = clean(s)
    s = s.replace("ç-", "-").replace("ç -", "-")
    return s


def cell_text(words, rect):
    x0, y0, x1, y1 = rect
    ws = [w for w in words
          if x0 - 0.5 <= (w[0] + w[2]) / 2 <= x1 + 0.5 and y0 - 0.5 <= (w[1] + w[3]) / 2 <= y1 + 0.5]
    if not ws:
        return ""
    ws.sort(key=lambda w: (w[1], w[0]))
    # drop words printed twice on top of each other (artefact of the PDF)
    dedup = []
    for w in ws:
        if dedup and abs(w[0] - dedup[-1][0]) < 0.6 and abs(w[1] - dedup[-1][1]) < 0.6 and w[4] == dedup[-1][4]:
            continue
        dedup.append(w)
    lines = []
    for w in dedup:
        if lines and abs(w[1] - lines[-1][1]) < 3.0:
            if w[0] - lines[-1][2] > 0.3:
                lines[-1][0].append(w[4])
            lines[-1][2] = w[2]
        else:
            lines.append([[w[4]], w[1], w[2]])
    return clean(" ".join(" ".join(t) for t, _, _ in lines))


def _area(r):
    return max(0.0, r[2] - r[0]) * max(0.0, r[3] - r[1])


def _overlap(a, b):
    return _area((max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])))


def page_tables(page):
    words = page.get_text("words")
    out = []
    kept_boxes = []
    for t in page.find_tables().tables:
        box = tuple(t.bbox)
        # skip tables that merely re-detect part of a larger table on this page
        if any(_overlap(box, k) / max(_area(box), 1.0) > 0.5 for k in kept_boxes):
            continue
        kept_boxes.append(box)
        rows, bboxes = [], []
        for r in t.rows:
            rows.append([cell_text(words, c) if c else "" for c in r.cells])
            bboxes.append(r.bbox)
        out.append({"rows": rows, "bboxes": bboxes})
    return out, words


def band_columns(words):
    """Locate the range-band header row and return [(label, left_x, right_x)]."""
    band_words = [w for w in words if re.fullmatch(r'\d+\s*["”]', w[4]) and w[0] < 270]
    # group by line
    lines = {}
    for w in band_words:
        key = round(w[1] / 3.0)
        lines.setdefault(key, []).append(w)
    best = None
    for key, ws in lines.items():
        if len(ws) >= 5:
            ws.sort(key=lambda w: w[0])
            labels = [clean(w[4]) for w in ws]
            if all(re.fullmatch(r'\d+["”]', lab.replace(" ", "")) for lab in labels):
                best = ws
                break
    if not best:
        return []
    centers = [((w[0] + w[2]) / 2, clean(w[4]).replace("”", '"')) for w in best]
    bounds = []
    for i in range(len(centers) - 1):
        bounds.append((centers[i][0] + centers[i + 1][0]) / 2)
    half = (centers[1][0] - centers[0][0]) / 2 if len(centers) > 1 else 13.0
    edges = [bounds[0] - half] + [b for b in bounds]
    # left edges of each column: edges[0..n-1], right edge of last column: edges[-1]
    cols = []
    for i, (cx, lab) in enumerate(centers):
        left = edges[i] if i > 0 else cx - half
        right = bounds[i] if i < len(centers) - 1 else cx + half
        cols.append({"label": lab, "center": cx, "left": left, "right": right, "bounds": bounds})
    return cols


def row_ranges(words, bbox, cols):
    """Read the range-MOD coloured cells of a data row geometrically."""
    if not cols:
        return None, None, []
    _, y0, _, y1 = bbox
    left = cols[0]["center"] - (cols[1]["center"] - cols[0]["center"]) / 2 if len(cols) > 1 else cols[0]["left"]
    right = cols[-1]["right"]
    values = {c["label"]: None for c in cols}
    profile = []
    for w in words:
        wy = (w[1] + w[3]) / 2
        if not (y0 - 0.5 <= wy <= y1 + 0.5):
            continue
        cx = (w[0] + w[2]) / 2
        if not (left - 1 <= cx <= right + 1):
            continue
        t = clean(w[4])
        if t == "|":
            continue
        if PROFILE_RE.match(t):
            if t not in [p[1] for p in profile]:
                profile.append((cx, t))
            continue
        t = fix_signs(t)
        if re.fullmatch(r"[1-9]\d*", t):
            t = "+" + t  # the '+' glyph is missing in a couple of cells
        if not re.fullmatch(r"[+-]?\d+|--", t):
            continue
        # a number centred on a column boundary belongs to both neighbouring bands
        on_boundary = next((i for i in range(1, len(cols)) if abs(cx - cols[i]["left"]) <= 2.2), None)
        if on_boundary is not None:
            values[cols[on_boundary - 1]["label"]] = t
            values[cols[on_boundary]["label"]] = t
            continue
        for c in cols:
            if c["left"] <= cx < c["right"]:
                values[c["label"]] = t
                break
        else:
            c = min(cols, key=lambda c: abs(cx - c["center"]))
            values[c["label"]] = t
    prof = " ".join(t for _, t in sorted(profile)) if profile else None
    return (values if any(values.values()) else None), prof, []


def parse_page(rows_by_table, page_no, prev_layout, prev_category, words):
    weapons = []
    layout = prev_layout
    category = prev_category or "Uncategorized"
    cols = band_columns(words) if rows_by_table else []
    for ti, tab in enumerate(rows_by_table):
        rows, bboxes = tab["rows"], tab["bboxes"]
        header_i = next((i for i, r in enumerate(rows) if r and r[0] == "NAME"), None)
        if header_i is None:
            if layout is None:
                continue
            start = 0
        else:
            # category title sits in the rows above the header; skip note rows
            # and the parts of the header that wrap above the NAME row
            title_parts = []
            for r in reversed(rows[:header_i]):
                cells = [c for c in r if c]
                if not cells:
                    continue
                if any("NOTE" in c.upper() for c in cells):
                    continue
                if all(HEADER_TOKEN_RE.fullmatch(c) for c in cells):
                    continue
                title_parts = cells
                break
            category = clean(" ".join(title_parts)) if title_parts else None
            width = max(len(r) for r in rows)
            layout = {"width": width, "header": header_i}
            start = header_i + 1
            # skip wrapped header lines between NAME and the first data row
            while start < len(rows):
                cells = [c for c in rows[start] if c]
                if not cells or all(HEADER_TOKEN_RE.fullmatch(c) or BAND_RE.match(c.replace(" ", "")) for c in cells):
                    start += 1
                    continue
                break
        width = layout["width"]
        pending_name = ""
        i = start
        while i < len(rows):
            r = rows[i]
            filled = [(ci, c) for ci, c in enumerate(r) if c]
            if not filled:
                i += 1
                continue
            nxt = rows[i + 1] if i + 1 < len(rows) else None
            # header row in the middle of a tall table -> new layout
            if r[0] == "NAME":
                layout = {"width": max(len(x) for x in rows), "header": i}
                width = layout["width"]
                i += 1
                continue
            # single-cell rows: category title, or a wrapped weapon name
            if len(filled) == 1:
                ci, c = filled[0]
                if nxt is not None and nxt[0] == "NAME":
                    category = c
                    i += 1
                    continue
                if weapons and ci >= len(r) - 2 and not pending_name:
                    # wrapped traits cell of the previous weapon
                    weapons[-1]["traits"] = clean(weapons[-1]["traits"] + " " + c)
                    i += 1
                    continue
                if (weapons and not pending_name and len(r) >= width - 2
                        and weapons[-1]["name"].count("(") > weapons[-1]["name"].count(")")):
                    # name wrapped onto a line below the data row: "(Anti-Materiel" + "Mode)"
                    weapons[-1]["name"] = clean(weapons[-1]["name"] + " " + c)
                    i += 1
                    continue
                if nxt is not None and any(nxt):
                    pending_name = (pending_name + " " + c).strip()
                    i += 1
                    continue
                if weapons and ci >= len(r) - 2:
                    weapons[-1]["traits"] = clean(weapons[-1]["traits"] + " " + c)
                i += 1
                continue
            nonempty = [ci for ci, _ in filled]
            # nameless row that only carries trait text (wrapped traits cell)
            if not r[0] and weapons and all(ci >= len(r) - 2 for ci in nonempty):
                tail = " ".join(c for _, c in filled)
                weapons[-1]["traits"] = clean(weapons[-1]["traits"] + " " + tail)
                i += 1
                continue
            # header continuation lines such as "ATTRIBUTE | ROLLS"
            if not r[0] and all(HEADER_TOKEN_RE.fullmatch(c) for c in (c for c in r if c)):
                i += 1
                continue
            if not r[0]:
                i += 1
                continue
            # regular data row
            name = clean((pending_name + " " + r[0]).strip())
            pending_name = ""
            vals = {}
            for off, key in enumerate(FIELD_KEYS):
                ci = len(r) - 1 - off
                vals[key] = fix_signs(r[ci]) if 0 <= ci < len(r) else ""
            ranges, prof, _ = row_ranges(words, bboxes[i], cols)
            # words broken across a hyphen at end of line: "NON- LETHAL" -> "NON-LETHAL"
            name = re.sub(r"(\w)- (\w)", r"\1-\2", name)
            vals["traits"] = re.sub(r"(\w)- (\w)", r"\1-\2", vals["traits"])
            item = {
                "category": category or "Uncategorized",
                "name": name,
                "ranges": ranges,
                "ps": vals["ps"], "b": vals["b"], "ammo": vals["ammo"],
                "sr": vals["sr"], "nsr": vals["nsr"], "traits": vals["traits"],
                "page": page_no,
            }
            if prof:
                item["profile"] = prof
            weapons.append(item)
            i += 1
        if category:
            prev_category = category
    return weapons, layout, prev_category


def main():
    doc = pymupdf.open(PDF)
    weapons = []
    layout, category = None, None
    for pno in range(175, 189):
        page = doc[pno]
        tabs, words = page_tables(page)
        if not tabs:
            continue
        got, layout, category = parse_page(tabs, pno + 1, layout, category, words)
        weapons.extend(got)

    # de-duplicate rows repeated by overlapping table detections, keeping the
    # most complete variant of each (page, name)
    def score(w):
        return sum(1 for k in ("ps", "b", "ammo", "sr", "nsr", "traits") if w[k]) + (2 if w["ranges"] else 0)

    best = {}
    for w in weapons:
        key = (w["page"], w["name"])
        if key not in best or score(w) > score(best[key]):
            best[key] = w
    weapons = list(best.values())

    print("weapons:", len(weapons))
    cats = {}
    for w in weapons:
        cats.setdefault(w["category"], []).append(w)
    for k, v in cats.items():
        print(f"  {len(v):3}  {k}")
    missing = [w for w in weapons if not w["ps"] or not w["b"] or not w["ammo"] or not w["sr"] or not w["nsr"]]
    print("rows without a full attack profile:", len(missing), [w["name"] for w in missing])

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"weapons": weapons}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("wrote", OUT, OUT.stat().st_size)


if __name__ == "__main__":
    main()
