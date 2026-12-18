"""
Extract the Infinity N5 core rulebook into structured JSON for the
Tactical Awareness app.

Input : eng-n5-update-5-3.pdf
Output: public/data/rules.json

Each section mirrors one entry of the PDF's own table of contents:
  { id, module, title, page, level, blocks: [{ k, text }] }
where k is one of:
  p       paragraph
  sub     small sub-heading inside a section (bold, 8pt)
  callout boxed reminder (NOTE / IMPORTANT / REMEMBER / Sibylla explains)
  ul      bullet / numbered list (lines separated by \n)
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "eng-n5-update-5-3.pdf"
OUT = ROOT / "public" / "data" / "rules.json"

HEADER_Y = 52.0      # running header sits above this
FOOTER_Y = 805.0     # page number sits below this
COL_SPLIT = 297.0    # page midpoint separates the two text columns

CALLOUT_LABELS = {
    "NOTE", "NOTES", "IMPORTANT", "REMEMBER", "EXAMPLE", "EXAMPLES", "TIP",
    "TIP:", "WARNING", "SIBYLLA EXPLAINS", "FAQ", "CLARIFICATION",
    "DESIGNER'S NOTE", "ERRATA",
}

SPACE_FIX = {
    "\u2008": " ", "\u2009": " ", "\u202f": " ", "\u00a0": " ", "\u2007": " ",
    "\u200b": "", "\ufeff": "", "\u00ad": "", "\u2011": "-",
}


def norm_space(s: str) -> str:
    for a, b in SPACE_FIX.items():
        s = s.replace(a, b)
    return re.sub(r"[ \t]{2,}", " ", s).strip()


def norm_key(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.lower())
    s = "".join(c for c in s if c.isalnum())
    return s


def is_bold(span) -> bool:
    return "bold" in span["font"].lower() or bool(span["flags"] & 16)


def load_pages(doc):
    """Return list of pages; each page is a list of line dicts with style."""
    pages = []
    for pno in range(doc.page_count):
        page = doc[pno]
        lines = []
        for block in page.get_text("dict")["blocks"]:
            if block["type"] != 0:
                continue
            for ln in block["lines"]:
                spans = ln["spans"]
                txt = norm_space("".join(s["text"] for s in spans))
                if not txt:
                    continue
                x0, y0, x1, y1 = ln["bbox"]
                if y0 < HEADER_Y or y1 > FOOTER_Y:
                    continue
                a = spans[0]
                # A line counts as bold when most of its visible chars are bold
                bold_chars = sum(len(s["text"]) for s in spans if is_bold(s))
                total_chars = sum(len(s["text"]) for s in spans)
                lines.append({
                    "text": txt,
                    "x": x0, "y": y0,
                    "size": round(max(s["size"] for s in spans), 1),
                    "bold": bold_chars >= total_chars * 0.6,
                    "col": 0 if x0 < COL_SPLIT else 1,
                    "color": a["color"],
                    "font": a["font"],
                })
        pages.append(lines)
    return pages


def group_blocks(lines):
    """Group consecutive lines that belong to the same paragraph."""
    blocks = []
    cur = None
    for ln in lines:
        if cur is None:
            cur = {"lines": [ln], "col": ln["col"], "size": ln["size"], "bold": ln["bold"]}
        else:
            first = cur["lines"][0]
            gap = ln["y"] - cur["lines"][-1]["y"]
            same = (
                ln["col"] == cur["col"]
                and ln["bold"] == first["bold"]
                and ln["color"] == first["color"]
                and ln["font"].split("-")[0] == first["font"].split("-")[0]
                and abs(ln["size"] - cur["size"]) < 0.3
                and gap < 1.9 * ln["size"] + 4
            )
            key = norm_key(ln["text"]).upper()
            cur_is_label = len(cur["lines"]) == 1 and norm_key(cur["lines"][0]["text"]).upper() in LABEL_KEYS
            if cur_is_label or key in LABEL_KEYS:
                same = False
            if same:
                cur["lines"].append(ln)
            else:
                blocks.append(cur)
                cur = {"lines": [ln], "col": ln["col"], "size": ln["size"], "bold": ln["bold"]}
    if cur:
        blocks.append(cur)
    out = []
    for b in blocks:
        text = join_lines([l["text"] for l in b["lines"]])
        out.append({
            "text": text,
            "col": b["col"],
            "y": b["lines"][0]["y"],
            "size": b["size"],
            "bold": b["bold"],
            "h": len(b["lines"]),
            "color": b["lines"][0]["color"],
            "font": b["lines"][0]["font"],
        })
    return out


BULLET_RE = re.compile(r"^(»|►|•|▪|◦|◆|\-\s|\(\d+\)|[0-9]+\.\s)")


def join_lines(parts):
    """Join PDF lines into flowing text. Keep bullet starts on their own lines."""
    out = ""
    for p in parts:
        p = p.strip()
        if not p:
            continue
        if not out:
            out = p
            continue
        if BULLET_RE.match(p):
            out += "\n" + p
        elif out.endswith("-") and not out.endswith(" -") and p[:1].islower():
            out = out[:-1] + p
        elif BULLET_RE.match(out.split("\n")[-1]) and out.split("\n")[-1].endswith(":"):
            out += "\n" + p
        else:
            out += " " + p
    # merge orphan bullet continuation lines produced by join above:
    # every line that does not start with a bullet marker belongs to previous line
    return tidy(out)


def tidy(text):
    """A line belongs to the previous bullet unless it starts with a marker."""
    res = []
    for ln in (x.strip() for x in text.split("\n")):
        if not ln:
            continue
        if res and not BULLET_RE.match(ln):
            if res[-1].endswith(":"):
                res.append(ln)
            else:
                res[-1] += " " + ln
        else:
            res.append(ln)
    return "\n".join(res)


def collect_elements(pages):
    """Flatten the whole book into reading-order elements with absolute position."""
    els = []
    for pno, lines in enumerate(pages):
        for col in (0, 1):
            cl = [l for l in lines if l["col"] == col]
            for blk in group_blocks(cl):
                blk["page"] = pno + 1
                els.append(blk)
    return els


LABEL_KEYS = {norm_key(x).upper() for x in CALLOUT_LABELS}


def classify(blk):
    t = blk["text"]
    key = norm_key(t).upper()
    small = len(t) <= 45 and "\n" not in t
    if blk["bold"] and blk["size"] >= 14 and len(t) <= 110:
        return "big"
    if blk["bold"] and blk["size"] >= 10 and len(t) <= 70 and not t.endswith("."):
        return "big"
    if small and key in LABEL_KEYS and (t.upper() == t or key == "SIBYLLAEXPLAINS"):
        return "label"
    if t and re.fullmatch(r"[\d.,\s]*\s?mm(\s+[\d.,]+\s?mm)*", t) or re.fullmatch(r"[\d\s.,%+-]+", t or "x"):
        return "junk"
    toks = t.split()
    if len(toks) >= 5 and sum(len(x) for x in toks) / len(toks) <= 1.6:
        return "junk"  # letter-spaced artwork labels such as "T O R C H L I G H T"
    if blk["bold"] and len(t) <= 60 and not t.endswith(".") and not BULLET_RE.match(t) and blk["h"] <= 3 and "\n" not in t:
        # small sub-heading inside a section
        return "sub"
    return "body"


def main():
    doc = pymupdf.open(PDF)
    toc = doc.get_toc()
    pages = load_pages(doc)
    els = collect_elements(pages)
    for i, e in enumerate(els):
        e["kind"] = classify(e)
        e["order"] = i

    # ---- Match TOC entries to big headings, in order -------------------
    bigs = [e for e in els if e["kind"] == "big"]
    used = set()
    anchors = []  # (toc_index, element_order)
    bi = 0
    for ti, (lvl, title, page) in enumerate(toc):
        key = norm_key(title)
        found = None
        # search forward from current position
        for j in range(bi, len(bigs)):
            b = bigs[j]
            if b["page"] > page + 1:
                break
            if b["page"] < page - 1:
                continue
            bk = norm_key(b["text"])
            if bk == key or bk.startswith(key) or key.startswith(bk) or (len(key) > 8 and key in bk):
                found = j
                break
        if found is None:
            # try any bold element on that page (part dividers use odd fonts)
            for e in els:
                if e["kind"] in ("big", "sub") and e["page"] == page and norm_key(e["text"]) == key:
                    found = ("el", e["order"])
                    break
        if found is None:
            print(f"  [unmatched TOC] {title!r} p{page}")
            anchors.append((ti, None))
        else:
            if isinstance(found, tuple):
                anchors.append((ti, found[1]))
                bi = max(bi, 0)
            else:
                anchors.append((ti, bigs[found]["order"]))
                bi = found + 1

    # ---- Build sections ------------------------------------------------
    sections = []
    n = len(els)
    # modules (level-1 entries) for labeling
    cur_module = ""
    # Fill unmatched anchors with first element at/after their page
    for idx, (ti, order) in enumerate(anchors):
        if order is None:
            lvl, title, page = toc[ti]
            # find first element on this page after previous anchor, else page start
            prev = anchors[idx - 1][1] if idx > 0 else -1
            cand = None
            for e in els:
                if e["order"] > (prev or -1) and e["page"] >= page:
                    cand = e["order"]
                    break
            anchors[idx] = (ti, cand)

    for idx, (ti, order) in enumerate(anchors):
        lvl, title, page = toc[ti]
        if lvl == 1:
            cur_module = title
        nxt = anchors[idx + 1][1] if idx + 1 < len(anchors) else n
        if order is None or nxt is None or nxt <= order:
            blocks = []
        else:
            blocks = []
            i = order + 1
            while i < nxt:
                e = els[i]
                if e["kind"] == "label":
                    # merge following body element as callout content
                    label = e["text"].rstrip(":").strip()
                    content = ""
                    j = i + 1
                    if j < nxt and els[j]["kind"] == "body":
                        content = els[j]["text"]
                        j += 1
                    blocks.append({"k": "callout", "label": label, "text": content})
                    i = j
                    continue
                if e["kind"] == "junk":
                    i += 1
                    continue
                if e["kind"] in ("big", "sub"):
                    blocks.append({"k": "sub", "text": e["text"]})
                else:
                    t = e["text"]
                    if "\n" in t:
                        blocks.append({"k": "ul", "text": t})
                    else:
                        blocks.append({"k": "p", "text": t})
                i += 1
        sections.append({
            "id": f"s{ti:03d}",
            "title": title,
            "module": cur_module if lvl > 1 else title,
            "page": page,
            "level": lvl,
            "blocks": blocks,
        })

    # ---- Post-pass: drop a trailing sub-heading that is really the next section's title
    for idx in range(len(sections) - 1):
        nxt_title = norm_key(sections[idx + 1]["title"])
        bl = sections[idx]["blocks"]
        while bl and bl[-1]["k"] == "sub":
            k = norm_key(bl[-1]["text"])
            w_k = k[:10]
            if k and (nxt_title.startswith(k) or k.startswith(nxt_title) or (len(w_k) >= 6 and nxt_title.startswith(w_k))):
                bl.pop()
            else:
                break

    # ---- Report --------------------------------------------------------
    total_chars = sum(len(b["text"]) for s in sections for b in s["blocks"])
    empty = [s for s in sections if not s["blocks"]]
    print(f"sections: {len(sections)}  blocks chars: {total_chars}  empty: {len(empty)}")
    for s in empty:
        print("  [empty]", s["level"], s["title"], "p", s["page"])

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"sections": sections}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("wrote", OUT, OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
