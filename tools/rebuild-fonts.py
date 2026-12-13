#!/usr/bin/env python3
"""按站点实际用字重建自托管字体。

页面用到的字裁成小分片（快）；字体里还有的冷僻字，另存一份完整分片兜底，
只在页面上真出现时才下载。这样既不用每次背 4 MB 字体，也不会把生僻字丢给系统楷体。

用法:
    pip install fonttools brotli      # 只需装一次
    python3 tools/rebuild-fonts.py

它做的事：
  1. 扫 index.html / 404.html / script.js 里的可见文字
  2. 按官方 unicode-range 分片，页面用到的裁成 subset
  3. 其余字形存进 fonts/full/，用同一分片范围做兜底
  4. 重写 fonts.css，并核对覆盖率
"""

import os
import re
import sys
import time
import urllib.request

CDN = "https://cdn.staticfile.org/lxgw-wenkai-webfont/1.7.0/"
CSS_URL = CDN + "lxgwwenkai-regular.css"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = os.path.join(ROOT, "fonts")
FULL = os.path.join(FONTS, "full")

EXTRA = " \u00a00123456789.,:;!?·—…（）「」：、。，！“”《》"


def visible_text():
    chars = set()
    for name in ("index.html", "404.html"):
        path = os.path.join(ROOT, name)
        if not os.path.exists(path):
            continue
        html = open(path, encoding="utf-8").read()
        # 输入框的 placeholder、按钮的 title 也会显示出来
        for attr in re.findall(r'(?:placeholder|title|aria-label|alt|value)="([^"]*)"', html):
            chars |= {c for c in attr if c.strip()}
        html = re.sub(r"<(script|style)[^>]*>.*?</\1>", "", html, flags=re.S)
        html = re.sub(r"<[^>]+>", " ", html)
        chars |= {c for c in html if c.strip()}

    # 脚本里也会往页面上写字（提示、按钮），一并收进字体
    js_path = os.path.join(ROOT, "script.js")
    if os.path.exists(js_path):
        js = open(js_path, encoding="utf-8").read()
        js = re.sub(r"/\*.*?\*/", "", js, flags=re.S)
        js = re.sub(r"(?m)//.*$", "", js)
        for a, b in re.findall(r'"([^"\n]*)"|\'([^\'\n]*)\'', js):
            text = a or b
            chars |= {c for c in text if c.strip()}

    return chars | set(EXTRA)


def fetch(url, timeout=40, tries=4):
    """网络不稳时重试几次，别因为一次握手超时就把字体留在半旧状态。"""
    last = None
    for i in range(tries):
        try:
            return urllib.request.urlopen(url, timeout=timeout).read()
        except Exception as error:  # noqa: BLE001 - 统一重试
            last = error
            print(f"  下载失败（第 {i+1}/{tries} 次）：{url.split('/')[-1]} — {error}")
            time.sleep(2 * (i + 1))
    raise last


def parse_ranges(ur):
    out = []
    for tok in ur.split(","):
        tok = tok.strip().lower().replace("u+", "")
        if not tok:
            continue
        a, _, b = tok.partition("-")
        out.append((int(a, 16), int(b, 16)) if b else (int(a, 16), int(a, 16)))
    return out


def fmt_ranges(pairs):
    return ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in pairs)


def compact(codepoints):
    out = []
    for c in sorted(set(codepoints)):
        if out and c == out[-1][1] + 1:
            out[-1] = (out[-1][0], c)
        else:
            out.append((c, c))
    return out


def subtract(ranges, codepoints):
    """range 去掉这些码位，剩下的区间。"""
    cs = sorted(codepoints)
    out = []
    for a, b in ranges:
        cur = a
        for c in cs:
            if c < a:
                continue
            if c > b:
                break
            if c > cur:
                out.append((cur, c - 1))
            cur = c + 1
        if cur <= b:
            out.append((cur, b))
    return out


def face(rng, url):
    return (
        "@font-face{font-family:'LXGW WenKai';font-style:normal;font-weight:400;"
        f"font-display:swap;src:url('{url}') format('woff2');unicode-range:{rng};}}"
    )


def main():
    try:
        from fontTools import subset
        from fontTools.ttLib import TTFont
    except ImportError:
        sys.exit("缺 fonttools：pip install fonttools brotli")

    print("读取字体 CSS …")
    css = fetch(CSS_URL).decode("utf-8")
    blocks = re.findall(r"@font-face\s*\{(.*?)\}", css, re.S)
    chars = visible_text()
    print(f"站点可见字符：{len(chars)}")

    os.makedirs(FONTS, exist_ok=True)
    os.makedirs(FULL, exist_ok=True)

    subset_faces, full_faces, keep = [], [], set()
    sub_before = sub_after = 0
    full_total = 0

    for block in blocks:
        m = re.search(r"url\('([^']+)'\)", block)
        u = re.search(r"unicode-range:\s*([^;}]+)", block)
        if not m or not u:
            continue
        ranges = parse_ranges(u.group(1))
        name = os.path.basename(m.group(1))
        full_path = os.path.join(FULL, name)

        # 完整分片是底本：留下它，才有冷僻字的兜底
        if not os.path.exists(full_path):
            data = fetch(CDN + m.group(1).lstrip("./"))
            with open(full_path, "wb") as fh:
                fh.write(data)
        full_total += os.path.getsize(full_path)

        used = sorted(c for c in chars if any(a <= ord(c) <= z for a, z in ranges))
        if not used:
            full_faces.append(face(fmt_ranges(ranges), f"./fonts/full/{name}"))
            continue

        font = TTFont(full_path)
        cmap = font.getBestCmap()
        text = "".join(c for c in used if ord(c) in cmap)
        if not text:
            full_faces.append(face(fmt_ranges(ranges), f"./fonts/full/{name}"))
            continue

        path = os.path.join(FONTS, name)
        sub_before += os.path.getsize(path) if os.path.exists(path) else 0
        opts = subset.Options()
        opts.flavor = "woff2"
        opts.layout_features = ["*"]
        opts.notdef_outline = True
        sub = subset.Subsetter(options=opts)
        sub.populate(text=text)
        sub.subset(font)
        font.flavor = "woff2"
        font.save(path)
        sub_after += os.path.getsize(path)
        keep.add(name)

        subset_cps = [ord(c) for c in text]
        subset_faces.append(face(fmt_ranges(compact(subset_cps)), f"./fonts/{name}"))

        rest = subtract(ranges, subset_cps)
        if rest:
            full_faces.append(face(fmt_ranges(rest), f"./fonts/full/{name}"))

    # 清掉这次没用到的旧裁切分片；full/ 全留着
    for name in os.listdir(FONTS):
        if name.endswith(".woff2") and name not in keep:
            os.remove(os.path.join(FONTS, name))

    header = (
        "/* LXGW 文楷 · SIL OFL 1.1（见 fonts/OFL.txt）"
        " · 本页用字裁成小片，冷字从 fonts/full/ 按需取 */\n"
    )
    with open(os.path.join(ROOT, "fonts.css"), "w", encoding="utf-8") as fh:
        fh.write(header + "\n".join(subset_faces + full_faces) + "\n")

    # 覆盖率：所有完整分片的并集，就是这个字体真正能写的字
    cover = set()
    for name in os.listdir(FULL):
        if name.endswith(".woff2"):
            cover |= {chr(k) for k in TTFont(os.path.join(FULL, name)).getBestCmap()}
    missing = sorted(c for c in chars if c not in cover)

    print(f"裁切分片：{len(subset_faces)} 个，{sub_before/1024:.0f} KB → {sub_after/1024:.0f} KB")
    print(f"兜底分片：{len(full_faces)} 个，共 {full_total/1024/1024:.1f} MB（只在用到冷字时下载）")
    print(f"缺字：{len(missing)} 个" + ("" if not missing else "  " + "".join(missing[:30])))
    return 0 if not missing else 1


if __name__ == "__main__":
    sys.exit(main())
