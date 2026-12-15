#!/usr/bin/env python3
"""Tạo lại public/fa.css và public/fa/*.woff2 (Font Awesome Free — chỉ các biểu tượng SPA đang dùng).

Chạy khi thêm một biểu tượng `fa-xxx` mới vào public/*.js (nếu không, biểu tượng đó sẽ hiện trống):
    pip install fonttools brotli pyyaml
    npm pack @fortawesome/fontawesome-free && tar xzf fortawesome-fontawesome-free-*.tgz   # → thư mục ./package
    python3 scripts/build-fa-subset.py ./package

Giấy phép FA Free: biểu tượng CC BY 4.0, phông SIL OFL 1.1, mã MIT (https://fontawesome.com/license/free).
"""
import glob, os, re, sys
import yaml
from fontTools import subset
from fontTools.ttLib import TTFont

FA = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "package")
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PUB = os.path.join(ROOT, "public")
MODS = {"fa-solid", "fa-regular", "fa-brands", "fa-spin", "fa-fw", "fa-lg", "fa-xs", "fa-sm", "fa-2x", "fa-pulse", "fa-beat", "fa-light", "fa-thin", "fa-duotone"}
WEIGHT = {"solid": 900, "regular": 400, "brands": 400}

meta = yaml.safe_load(open(os.path.join(FA, "metadata/icons.yml"), encoding="utf-8"))
by = {}
for name, v in meta.items():
    by[name] = (name, v)
    for al in ((v.get("aliases") or {}).get("names") or []):
        by.setdefault(al, (name, v))

text = "\n".join(open(f, encoding="utf-8").read() for f in glob.glob(os.path.join(PUB, "*.js")) + [os.path.join(PUB, "index.html")])
tokens = sorted(set(re.findall(r"\bfa-[a-z0-9][a-z0-9-]*\b", text)))
unknown = [t for t in tokens if t not in MODS and t[3:] not in by]
if unknown:
    print("CẢNH BÁO — không có trong bộ FA Free (sẽ hiện trống):", unknown)

icons = {}
for m in re.finditer(r"\bfa-([a-z0-9][a-z0-9-]*)\b", text):
    n = m.group(1)
    if f"fa-{n}" in MODS or n not in by:
        continue
    ctx = text[max(0, m.start() - 70): m.end() + 70]
    want = set()
    if re.search(r"fa-brands", ctx): want.add("brands")
    if re.search(r"fa-regular|\"regular\"|'regular'", ctx): want.add("regular")
    if re.search(r"fa-solid|\"solid\"|'solid'|\$\{[^}]*icon[^}]*\}", ctx) or not want: want.add("solid")
    icons.setdefault(n, set()).update(want)

rules, unicodes = [], {"solid": set(), "regular": set(), "brands": set()}
for n in sorted(icons):
    canon, v = by[n]
    avail = set(v.get("styles", []))
    use = (icons[n] & avail) or ({"solid"} if "solid" in avail else set(list(avail)[:1]))
    for s in use:
        unicodes[s].add(v["unicode"])
    rules.append(f'.fa-{n}::before{{content:"\\{v["unicode"]}"}}')

os.makedirs(os.path.join(PUB, "fa"), exist_ok=True)
for style, codes in unicodes.items():
    if not codes:
        continue
    src = os.path.join(FA, "webfonts", f"fa-{style}-{WEIGHT[style]}.woff2")
    opts = subset.Options(flavor="woff2", layout_features=[], hinting=False, desubroutinize=True)
    font = TTFont(src)
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=[int(c, 16) for c in codes])
    sub.subset(font)
    out = os.path.join(PUB, "fa", f"fa-{style}.woff2")
    font.flavor = "woff2"
    font.save(out)
    print(f"{out}: {os.path.getsize(out)} byte, {len(codes)} biểu tượng")

css = f'''/* Font Awesome Free (subset) — chỉ gồm các biểu tượng đang dùng trong SPA (thay cho all.min.css từ cdnjs).
 * Giấy phép FA Free: biểu tượng CC BY 4.0, phông SIL OFL 1.1, mã MIT — https://fontawesome.com/license/free
 * Tạo bằng scripts/build-fa-subset.py. Thêm biểu tượng mới: chạy lại script (nó quét public/*.js) rồi commit public/fa.css + public/fa/. */
@font-face{{font-family:"FA Solid";font-style:normal;font-weight:900;font-display:block;src:url(fa/fa-solid.woff2) format("woff2")}}
@font-face{{font-family:"FA Regular";font-style:normal;font-weight:400;font-display:block;src:url(fa/fa-regular.woff2) format("woff2")}}
@font-face{{font-family:"FA Brands";font-style:normal;font-weight:400;font-display:block;src:url(fa/fa-brands.woff2) format("woff2")}}
.fa-solid,.fa-regular,.fa-brands{{-moz-osx-font-smoothing:grayscale;-webkit-font-smoothing:antialiased;display:inline-block;font-style:normal;font-variant:normal;line-height:1;text-rendering:auto}}
.fa-solid{{font-family:"FA Solid";font-weight:900}}
.fa-regular{{font-family:"FA Regular";font-weight:400}}
.fa-brands{{font-family:"FA Brands";font-weight:400}}
.fa-spin{{animation:fa-spin 2s linear infinite}}
@keyframes fa-spin{{to{{transform:rotate(360deg)}}}}
@media (prefers-reduced-motion:reduce){{.fa-spin{{animation-duration:6s}}}}
''' + "\n".join(rules) + "\n"
open(os.path.join(PUB, "fa.css"), "w", encoding="utf-8").write(css)
print(f"public/fa.css: {len(css)} byte, {len(rules)} biểu tượng")
