"""Smoke-test the built archive before packaging it for publication."""

import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

site = Path(sys.argv[1])


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def read(path):
    return (site / path).read_text(encoding="utf-8")


articles = {
    "en/2023/11/05": ("from the White Sea", 6),
    "en/2024/05/11": ("the SDP and the Finns Party all want", 2),
    "2017/10/17": ("Poliisikouluun kaivataan lisää opiskelijoita", 5),
}
for day, (text, image_count) in articles.items():
    page = read(f"{day}/index.html")
    article = re.search(r'<article\b[^>]*>(.*?)</article>', page, re.S).group(1)
    require(text in article, f"{day}: expected article text is missing")
    require(len(re.findall(r"<img\b", article)) == image_count, f"{day}: image count changed")
    require(len(re.findall(r"<h1\b", article)) == 1, f"{day}: expected one article title")
    require(not re.search(r"<h[1-6]\b[^>]*>\s*</h[1-6]>", article), f"{day}: empty heading")
    require("![" not in article, f"{day}: visible image Markdown")
    require(f'/selkouutiset-archive/{day}/' in page, f"{day}: archive base path changed")
    require('rel=prev' in page and 'rel=next' in page, f"{day}: day navigation is missing")
    require('hreflang=fi' in page and 'hreflang=en' in page, f"{day}: language links are missing")
    require("anki-generator.js" in page, f"{day}: Anki generator is missing")

for day, notice in [
    ("2017/12/14", "säilynyt vain otsikot"),
    ("en/2017/12/14", "Only the headlines"),
]:
    require(notice in read(f"{day}/index.html"), f"{day}: missing headlines-only notice")

for path in ("index.xml", "en/index.xml", "fi/sitemap.xml", "en/sitemap.xml"):
    require(len(ET.parse(site / path).getroot()) > 0, f"{path}: empty XML feed or sitemap")

require((site / "pagefind/pagefind-ui.js").stat().st_size > 0, "missing search index")
require(sum(1 for _ in site.rglob("*.html")) >= 9000, "archive has fewer than 9,000 HTML pages")
require(not any(site.rglob("_request.fi.en.json")), "translation requests were published")
require(not any(site.rglob("_response.fi.en.json")), "translation responses were published")

for day, alt in [
    ("en/2016/12/18", "A red Christmas ornament on a snowy fir branch."),
    ("2018/10/19", "Rivi teollisuuspesukoneita."),
]:
    page = read(f"{day}/index.html")
    require(f'alt="{alt}"' in page, f"{day}: missing photo description")
    require("class=photo-caption" in page, f"{day}: photo captions are missing")
    require("Open image viewer" not in page and "Avaa kuvien katselu" not in page,
            f"{day}: leftover photo viewer label")
require("the great grey owl" in read("en/2023/05/09/index.html"), "owl name translation regressed")

print("Archive smoke tests passed")
