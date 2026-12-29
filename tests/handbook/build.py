#!/usr/bin/env python3
"""Makes the handbook (HTML, then PDF) from what collect.cjs and stories.cjs saw in the running panel and from the words in guide.md and pages.txt.
Usage: python3 tests/handbook/build.py OUT.pdf   (IN=dir with admin.json, super.json, stories.json, roles.json and img/)"""
import base64, html, io, json, os, re, subprocess, sys
from pathlib import Path
from PIL import Image
HERE = Path(__file__).resolve().parent; IN = Path(os.environ.get("IN", HERE / "../../../call-b/run/handbook")).resolve(); OUT = Path(sys.argv[1]).resolve(); WORK = IN / "build"; (WORK / "img").mkdir(parents=True, exist_ok=True)
load = lambda n: json.loads((IN / n).read_text()); admin, plat, stories, roles = load("admin.json"), load("super.json"), load("stories.json"), load("roles.json")
if (IN / "bilal.json").exists():  # pages that an administrator who does not clock in has not in the menu
    for k, o in load("bilal.json").items():
        if k not in admin: admin = dict(sorted({**admin, k: o}.items(), key=lambda x: (list(admin) + [k]).index(x[0]) if x[0] != k else max(i for i, y in enumerate(admin.values()) if y["group"] == o["group"]) + .5))
esc = lambda s: html.escape(s or "", quote=False)
slug = lambda s: re.sub(r"\W+", "-", s.lower()).strip("-")
def inline(s): return re.sub(r"\[([^\]]+)\]\((/[^)]*)\)", lambda m: f'<a href="#{pid(m[2])}">{m[1]}</a>', re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", re.sub(r"`([^`]+)`", r"<code>\1</code>", esc(s))))
def pid(path): return "p" + re.sub(r"\W+", "-", path)
def trim(im):
    """Cuts the empty space below the last thing on a page, but keeps the menu down to the marked page."""
    w, h = im.size; k = 8; small = im.convert("L").resize((w // k, h // k), Image.BILINEAR); px = small.load(); sw, sh = small.size; x0, end = round(w * .059), 0
    for y in range(sh - 1, 0, -1):
        row = [px[x, y] for x in range(round(sw * .2), sw - 3)]
        if max(row) - min(row) > 12: end = (y + 5) * k; break
    for y in range(h - 1, 0, -4):
        r, _, bl = im.getpixel((x0, y))
        if bl > 240 and 205 < r < 238: end = max(end, y + 40); break
    return im.crop((0, 0, w, min(h, max(round(h * .42), end))))
def pic(name, width=1400, crop=None):
    """A picture of the size that print needs."""
    src, dst = IN / "img" / name, WORK / "img" / f"{width}-{name}"
    if not src.exists(): return None
    if not dst.exists() or dst.stat().st_mtime < src.stat().st_mtime:
        im = Image.open(src).convert("RGB")
        if name[:2] in ("p-", "s-") and im.width > im.height: im = trim(im)
        if im.width > width: im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        im.save(dst, quality=64, optimize=True, progressive=True)
    return f"img/{width}-{name}"
def fig(name, words="", cls=""):
    p = pic(name, 700 if cls == "phone" else 1400); assert p, f"no picture {name}"; return f'<figure class="{cls}"><img src="{p}" alt="">' + (f"<figcaption>{inline(words)}</figcaption>" if words else "") + "</figure>"

# Pages that only show their use while calls run take the picture of a story.
for path, shot in {"/desk": "st-inbound-talk.jpg", "/floor": "st-queue-floor.jpg", "/queue-control": "st-queue-control.jpg", "/switchboard": "st-queue-board.jpg", "/ai/test": "st-ai-test.jpg"}.items(): admin[path]["shot"] = shot
# ── the words for each page ──
how = {}
for f in ("pages.txt",):
    for l in (HERE / f).read_text().splitlines():
        if l.startswith("/"): k, v = l.split(" :: ", 1); how[k.strip()] = [x.strip() for x in v.split(" || ")]
NAMES = {"admin": "Administrator", "supervisor": "Supervisor", "agent": "Agent"}
def who(path): return [NAMES[r] for r in ("admin", "supervisor", "agent") if path in roles[r]]
MODULE = {"crm": "CRM", "calls": "Call centre", "telephony": "Phone system", "flows": "Call flows", "dialer": "Auto dialer", "robocall": "Order confirmation", "meta": "Meta channels", "outreach": "Email, SMS and robo calls", "ai": "AI", "reports": "Call history and quality", "webchat": "Website chat"}
def needs(m):
    if not m or m == "core": return "Every company"
    l = [x.split("+") for x in m.split("|")]
    if len(l) > 2 and all(len(x) == 2 and x[0] == l[0][0] for x in l): return MODULE.get(l[0][0], l[0][0]) + " with calls or orders" if l[0][0] == "ai" else MODULE.get(l[0][0], l[0][0]) + " with one more module"
    return " or ".join(dict.fromkeys(" with ".join(MODULE.get(y, y) for y in x.split("+")) for x in m.split("|")))
SKIP = {"", "Import", "Search", "Filter", "Columns"}
def fields(f):
    rows = "".join(f'<tr><td><b>{esc(x["label"])}</b>{" <i>needed</i>" if x.get("need") else ""}</td><td>{esc(x["help"])}{(" " if x["help"] else "") + "Choices: " + esc(", ".join(x["options"][:10])) + ("…" if len(x["options"]) > 10 else "") + "." if len(x["options"]) > 1 else ""}</td></tr>' for x in f["fields"])
    return f'<table class="fields"><tbody>{rows}</tbody></table>' if rows else ""
def entry(path, o, platform=False):
    title = o["label"]; intro = o.get("intro") or ""; h = how.get(path); chips = "" if platform else "".join(f"<span>{w}</span>" for w in who(path))
    out = [f'<article class="entry" id="{pid(path)}"><header><p class="where">{esc(o["group"])}{" / " + esc(o["part"]) if o.get("part") and o["part"] != o["group"] else ""}</p><h3>{esc(title)}</h3>', f'<p class="lead">{esc(intro)}</p>' if intro and not intro.startswith("Checked ") else "", f'<p class="meta"><span class="w">{"Super admin" if platform else "Seen by"}</span>{chips}{"" if platform else f"<span class=m>{esc(needs(o.get("module")))}</span>"}<code>{esc(path)}</code></p></header>', fig(o["shot"])]
    out.append('<div class="use">' + (f'<ol>{"".join(f"<li>{inline(x)}</li>" for x in h)}</ol>' if h and len(h) > 1 else f"<p>{inline(h[0])}</p>" if h else "") + "</div>")
    facts = []
    b = [x for x in o.get("buttons", []) if x not in SKIP and not x.isdigit()][:12]; c = [x for x in o.get("cols", []) if 1 < len(x) < 40 and "Add everyone" not in x]; s = o.get("switches", [])
    parts = [x for x in o.get("parts", []) if len(x) < 46][:14]
    if b: facts.append(("Buttons", ", ".join(b)))
    if c: facts.append(("Columns", ", ".join(c)))
    elif parts: facts.append(("On the page", ", ".join(parts)))
    if o.get("fields") and not c: facts.append(("Settings", ", ".join(o["fields"][:26])))
    if s and not c: facts.append(("Switches", ", ".join(s[:10])))
    if facts: out.append('<dl class="facts">' + "".join(f"<dt>{k}</dt><dd>{esc(v)}</dd>" for k, v in facts) + "</dl>")
    f = o.get("form")
    if f and f.get("fields"): out.append(f'<section class="form"><h4>The form “{esc(f["title"] or "New")}”</h4><div class="two">{fig(f["shot"], cls="side")}<div>{fields(f)}</div></div></section>')
    elif f or o.get("next"): n = f or o["next"]; out.append(f'<section class="form"><h4>{esc((n.get("title") or "New"))}</h4>{fig(n["shot"], cls="mid")}</section>')
    return "".join(out) + "</article>"

# ── the guide: a small kind of Markdown ──
def guide(text):
    out, toc, lst, table = [], [], None, None
    def close():
        nonlocal lst, table
        if lst: out.append(f"</{lst}>"); lst = None
        if table is not None: out.append("<table class='grid'><thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in table[0]) + "</tr></thead><tbody>" + "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in table[2:]) + "</tbody></table>"); table = None
    for l in text.splitlines():
        if l.startswith("|"): 
            if table is None: close(); table = []
            table.append([c.strip() for c in l.strip().strip("|").split("|")]); continue
        if m := re.match(r"(\d+\.|-) (.*)", l):
            t = "ol" if m[1] != "-" else "ul"
            if lst != t: close(); out.append(f"<{t}>"); lst = t
            out.append(f"<li>{inline(m[2])}</li>"); continue
        close()
        if not l.strip(): continue
        if l.startswith("# "): toc.append((1, slug(l[2:]), l[2:])); out.append(f'<h1 id="{slug(l[2:])}">{esc(l[2:])}</h1>')
        elif l.startswith("## "): toc.append((2, slug(l[3:]), l[3:])); out.append(f'<h2 id="{slug(l[3:])}">{esc(l[3:])}</h2>')
        elif l.startswith("### "): out.append(f"<h4>{esc(l[4:])}</h4>")
        elif l.startswith("> "): out.append(f'<p class="auto">{inline(l[2:])}</p>')
        elif m := re.match(r"!story (\S+)(?: (.*))?", l):
            pick = m[2].split() if m[2] else None; shots = [s for s in stories.get(m[1], []) if not pick or any(s["shot"] == f"st-{m[1]}-{x}.jpg" for x in pick)]; assert shots, l
            out.append(('<div class="phones">' if m[1] == "phone" else "") + "".join(fig(s["shot"], s["words"], "phone" if m[1] == "phone" else "step") for s in shots) + ("</div>" if m[1] == "phone" else ""))
        elif m := re.match(r"!page (\S+)(?: (.*))?", l): o = (plat if m[1].startswith("/platform") else admin)[m[1]]; out.append(fig(o["shot"], m[2] or o.get("intro", ""), "step"))
        elif l == "!modules": out.append(modules())
        elif l == "!roles": out.append(rolegrid())
        elif l == "@@TESTS@@": close(); out.append(guide((IN / "tests.md").read_text())[0])
        elif l == "!pages": out.append("@@PAGES@@")
        else: out.append(f"<p>{inline(l)}</p>")
    close(); return "\n".join(out), toc
ORDER = list(dict.fromkeys(o["group"] for o in admin.values()))
def modules(): return "<table class='grid'><thead><tr><th>Part of the menu</th><th>Pages</th><th>What it holds</th></tr></thead><tbody>" + "".join(f"<tr><td><b>{esc(g)}</b></td><td>{sum(o['group'] == g for o in admin.values())}</td><td>{esc(', '.join(o['label'] for o in admin.values() if o['group'] == g and o.get('part') != 'Reports' or o['group'] == g and g == 'Reports'))}</td></tr>" for g in ORDER) + "</tbody></table>"
def rolegrid(): 
    out = "<table class='grid tick'><thead><tr><th>Page</th><th>Administrator</th><th>Supervisor</th><th>Agent</th></tr></thead><tbody>"
    for g in ORDER:
        out += f"<tr class='g'><td colspan=4>{esc(g)}</td></tr>" + "".join(f"<tr><td><a href='#{pid(k)}'>{esc(o['label'])}</a></td>" + "".join(f"<td>{'●' if k in roles[r] else ''}</td>" for r in ("admin", "supervisor", "agent")) + "</tr>" for k, o in admin.items() if o["group"] == g)
    return out + "</tbody></table>"
WORDS = json.loads((HERE / "parts.json").read_text())
def pages():
    out, toc = [], []
    for g in ORDER:
        l = [(k, o) for k, o in admin.items() if o["group"] == g]; toc.append((2, "g-" + slug(g), g)); out.append(f'<section class="part"><h2 id="g-{slug(g)}">{esc(g)}</h2><p class="lead">{inline(WORDS[g])}</p><p class="list">{", ".join(f"""<a href="#{pid(k)}">{esc(o["label"])}</a>""" for k, o in l)}</p></section>')
        for k, o in l: toc.append((3, pid(k), o["label"])); out.append(entry(k, o))
    toc.append((2, "g-platform", "Super admin")); out.append(f'<section class="part"><h2 id="g-platform">Super admin</h2><p class="lead">{inline(WORDS["Platform"])}</p><p class="list">{", ".join(f"""<a href="#{pid(k)}">{esc(o["label"])}</a>""" for k, o in plat.items())}</p></section>')
    for k, o in plat.items(): toc.append((3, pid(k), o["label"])); out.append(entry(k, o, True))
    return "".join(out), toc
CSS = (HERE / "print.css").read_text()
def render(nums):
    g, toc = guide((HERE / "guide.md").read_text()); p, ptoc = pages(); i = next(n for n, t in enumerate(toc) if t[1] == "every-page"); toc = toc[:i + 1] + ptoc + toc[i + 1:]
    n = lambda a: nums.get(a, "")
    big = "".join(f'<li class="l{d}"><a href="#{a}"><span>{esc(t)}</span><i></i><b>{n(a)}</b></a></li>' for d, a, t in toc if d < 3)
    az = sorted([(o["label"], o["group"], pid(k)) for k, o in admin.items()] + [(o["label"], "Super admin", pid(k)) for k, o in plat.items()], key=lambda x: (x[0].lower(), x[1]))
    index = '<h1 id="index">Index of pages</h1><ul class="index">' + "".join(f'<li><a href="#{a}"><span>{esc(t)} <em>{esc(gr)}</em></span><b>{n(a)}</b></a></li>' for t, gr, a in az) + "</ul>"
    cover = f'<section class="cover"><svg viewBox="0 0 64 64" width="64"><path d="M6 18h16l20 28h16M6 46h12M46 18h12" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg><h1>Switchyard</h1><p>The handbook of the whole platform</p><small>Every role, every module, every page, and how the work moves between them.<br>{len(admin) + len(plat)} pages of the panel, with pictures from the running system. December 2026.</small></section>'
    doc = f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Switchyard handbook</title><style>{CSS}</style></head><body>{cover}<section class="toc"><h1 id="contents">Contents</h1><ol>{big}<li class="l1"><a href="#index"><span>Index of pages</span><i></i><b>{n("index")}</b></a></li></ol></section>{g.replace("@@PAGES@@", p)}{index}</body></html>'
    (WORK / "book.html").write_text(doc); return [t[1] for t in toc] + ["index"] + [a for _, _, a in az]
def pdf(): subprocess.run(["node", str(HERE / "print.cjs"), str(WORK / "book.html"), str(OUT)], check=True)
def numbers():
    """The page on which each heading landed: Chromium writes a named destination for every link target."""
    from pypdf import PdfReader
    r = PdfReader(str(OUT)); at = {p.indirect_reference.idnum: i + 1 for i, p in enumerate(r.pages)}; out = {}
    for k, d in r.named_destinations.items(): out[k.lstrip("/")] = at.get(d.page.idnum if hasattr(d.page, "idnum") else -1, "")
    return out, len(r.pages)
if __name__ == "__main__":
    miss = [k for k in list(admin) + list(plat) if k not in how]; print(len(miss), "pages without words", miss[:12]); want = render({}); pdf(); nums, n = numbers(); render(nums); pdf(); again, m = numbers()
    print(m, "pages,", round(OUT.stat().st_size / 1e6, 1), "MB; numbers", "right" if again == nums else "MOVED", "; without a number:", [a for a in dict.fromkeys(want) if a not in nums][:8])
