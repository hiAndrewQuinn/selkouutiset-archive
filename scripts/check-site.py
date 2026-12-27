"""Smoke-test the built archive before packaging it for publication."""

import re
import sys
import tomllib
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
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
    for direction, key in (("prev", "J"), ("next", "K")):
        links = re.findall(rf'<a[^>]*\brel={direction}\b[^>]*>(.*?)</a>', page, re.S)
        require(len(links) == 2, f"{day}: expected {direction} links above and below the article")
        require(page.count(f"aria-keyshortcuts={key}") == 2 and
                all(re.search(rf"<kbd\b[^>]*>{key}</kbd>", link) for link in links),
                f"{day}: missing {key} shortcut in the {direction} links")
    require("js/day-nav.js" in page, f"{day}: missing day-navigation script")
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

class Images(HTMLParser):
    def __init__(self):
        super().__init__()
        self.alts = {}

    def handle_starttag(self, tag, attrs):
        if tag == "img":
            image = dict(attrs)
            if src := image.get("src"):
                self.alts[src.rsplit("/", 1)[-1]] = image.get("alt")


photo_days = {
    "13-3-6047901": "2016/12/18",
    "13-3-5286980": "2018/10/19",
    "13-3-5573014": "2018/09/16",
    "13-3-9977056": "2017/12/14",
    "13-3-6603009": "2018/12/19",
    "13-3-5720152": "2017/07/02",
    "39-119671665491c7602c1a": "2023/11/06",
    "39-418259598093d3a3688": "2024/06/16",
}
with (Path(__file__).resolve().parents[1] / "data/photo_alt.toml").open("rb") as file:
    descriptions = tomllib.load(file)
require(photo_days.keys() == descriptions.keys(), "each photo description needs a CI fixture")
for image_id, day in photo_days.items():
    for lang, prefix in (("fi", ""), ("en", "en/")):
        path = f"{prefix}{day}/index.html"
        page = read(path)
        images = Images()
        images.feed(page)
        expected = descriptions[image_id].get(lang)
        require(expected and images.alts.get(image_id) == expected,
                f"{path}: missing photo description for {image_id}")
        require("Open image viewer" not in page and "Avaa kuvien katselu" not in page,
                f"{path}: leftover photo viewer label")
require("class=photo-caption" in read("2018/10/19/index.html"), "photo captions are missing")

for day, corrected_phrases in {
    "2023/05/09": ("the great grey owl",),
    "2023/11/06": (
        "45,000 children were born in Finland",
        'id=day-of-swedishness>Swedish Day</h2>',
        "Yle Nyheter på lätt svenska",
    ),
    "2024/06/16": (
        "Jacqueline Kennedy",
        'id=the-birth-of-the-poppy>The birth of Unikko</h2>',
        'id=poppy-everywhere>Unikko everywhere</h2>',
        "She was so influential that her life inspired a film and an opera.",
    ),
}.items():
    page = read(f"en/{day}/index.html")
    for phrase in corrected_phrases:
        require(phrase in page, f"en/{day}: missing corrected wording {phrase!r}")

print("Archive smoke tests passed")
