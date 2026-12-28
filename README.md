# Andrew's Selkouutiset Archive

Now you, too, can have your own Selkouutiset Archive. 🌟

## Quickstart

You will need [Hugo](https://gohugo.io/) installed, at at least version...
```bash
$ hugo version

# hugo v0.123.3-a75a659f6fc0cb3a52b2b2ba666a81f79a459376+extended linux/amd64 BuildDate=2024-02-23T17:09:20Z VendorInfo=snap:0.123.3
```

... Yeah, that one. No other dependencies needed!

Get your website up to date and locally running:

```bash
rm -rf selkouutiset-archive/ && git clone https://github.com/hiAndrewQuinn/selkouutiset-archive.git
pushd selkouutiset-archive/

git submodule update --init --remote
hugo server
popd
```

That's all you need! Go to `http://localhost:1313` to see your website.

## Features

### 🗓️ One page per day, and repeat days

Every calendar day has a page. Each page holds the newest Selkouutiset edition Yle published **on or before** that day, so on days Yle published nothing new (Christmas, Easter, some weekends) the page repeats an earlier edition. Those days are marked:

- the day's page opens with a note: *"Yle published no new edition on this day. Below is the edition of 23.12.2025."* (in Finnish on the Finnish pages), linking to that edition's own day;
- on the home page they are dimmed, with a grey *repeat of …* / *toisto: …* note.

The edition date comes from `edition.json` beside each day's Markdown in [selkouutiset-scrape-cleaned](https://github.com/hiAndrewQuinn/selkouutiset-scrape-cleaned), which records Yle's own `datePublished` for the page. Content without an `edition.json` simply shows no note.

Days before 2023-10-26 (the historical backfill, back to September 2016) are recovered from yle.fi and kept **Finnish-only**, as are a few later days the scraper repaired after their translation was made. The English home page still lists them, linking the Finnish page; both home pages mark them with a grey *(untranslated)* note, and their pages offer only `[fi]`.

Some days are **lost media**: Yle published an edition, but no copy survives anywhere (not on yle.fi, the Wayback Machine, or this archive). Both home pages list them in grey, without a link, as *(lost media)*; their page (still reachable by URL) holds the previous edition under a note saying so. The list of lost days, with the reason for each, is `lost.txt` in [selkouutiset-scrape](https://github.com/hiAndrewQuinn/selkouutiset-scrape); `edition.json` carries it as `"lost": true`.

The home pages list **every day since Selkouutiset began**, on 3.10.1992 (the earliest broadcast Yle documents, as *Special Finnish* on Radio Finland; set as `firstBroadcast` in `hugo.toml`), not just the days the archive holds. Days with no page at all, which is most of 1992–2016, are listed the same way as lost days: grey, unlinked, *(lost media)*. When a copy of one turns up and is filed, it simply becomes a link.

Some days are **partially lost**: for 103 TV editions from 2016–2023, yle.fi now serves only the list of headlines, and the article text is gone. Their pages hold what survives, and the home pages keep them linked with a grey *(partially lost media - headlines only)* note. They are recognised from the page itself (`partials/edition.html`): a TV edition whose Finnish text is under 150 words, where every complete edition has 175 or more.

**Photo captions** are set small, grey and italic under their photo, so the eye can skip to the news text (`partials/photo-captions.html`). A paragraph counts as a caption when it follows the source’s *Avaa kuvien katselu* ("Open image viewer") button label and carries a photo credit (*Kuva:*, *Grafiikka:*, ...) in the Finnish page; checked against the `<figcaption>`s in Yle's original HTML, that marks every credited caption and never the article's own text (about 2% of captions have no credit and stay plain). English pages follow the Finnish page's decision, photo by photo. The viewer label is omitted from the rendered article.

**Previous / next day** links sit above and below every day's article, so the archive can be read in order either way (`partials/day-nav.html`). Days are ordered by their `YYYY/MM/DD` directory; English pages step between English pages, skipping days that exist only in Finnish. Repeat and lost-day pages are steps like any other. Press J or ← for the previous day and K or → for the next.

**Compare [C / R]** (Finnish **Rinnakkain [C / R]**) appears next to the language links when the edition is available in both Finnish and English. It opens a standalone comparison page that aligns the articles by content block, with Finnish on the left. The build generates these pages from the same corrected articles as the individual editions. HTMX 4 enhances day, language and comparison links by swapping the reading area. Press C or R to compare, S for Finnish, or E for English. The links also work with JavaScript disabled.

**Aa** adjusts the article font, size and line spacing. On narrow screens each English translation follows its Finnish passage. Choose Alongside or Below to override the automatic layout. The browser remembers these preferences across days and languages.

The `content` submodule carries the raw Yle HTML scrape as a nested submodule (`content/selkouutiset-scrape/`). `hugo.toml` excludes it with `ignoreFiles`, so only the cleaned pages are published.

### 🔎 Search

Press <kbd>/</kbd> on any page, or its **Search the archive** button. Finnish pages search the Finnish texts and English pages the English ones, whatever form a word is in. [Pagefind](https://pagefind.app/) makes the index after Hugo has built the site, so `hugo server` has no search: build the site to try it (below). Each edition is found once, on its own day, not on the days that repeat it.

### 📡 RSS

The feed holds the 50 newest editions, newest first: [in Finnish](https://finnish.andrew-quinn.me/selkouutiset-archive/index.xml) or [in English](https://finnish.andrew-quinn.me/selkouutiset-archive/en/index.xml). Days that only repeat an earlier edition are left out.

### 📍 Where the site lives

At <https://finnish.andrew-quinn.me/selkouutiset-archive/>, beside the [Finnish tools page](https://finnish.andrew-quinn.me/). GitHub Pages gives a domain to one repository, and that one is [finnish.andrew-quinn.me](https://github.com/hiAndrewQuinn/finnish.andrew-quinn.me), so a deploy takes three steps ([`hugo.yaml`](.github/workflows/hugo.yaml)):

1. build the site and put it in this repository's [`site` release](https://github.com/hiAndrewQuinn/selkouutiset-archive/releases/tag/site), as `site.tar.gz`;
2. push an empty commit to finnish.andrew-quinn.me's `archive-updated` branch, whose workflow then publishes the tools page and that file together. The key for it is the secret `FINNISH_SITE_DEPLOY_KEY`, a deploy key that can write to finnish.andrew-quinn.me and nothing else;
3. publish redirects at the old address, `hiandrewquinn.github.io/selkouutiset-archive/`: every page there sends its reader to the same page here ([`scripts/make-redirects.sh`](scripts/make-redirects.sh)).

The same build, on your own machine:

```bash
scripts/build-site.sh /tmp/site/selkouutiset-archive
python3 -m http.server -d /tmp/site   # http://localhost:8000/selkouutiset-archive/
```

### 🔄 How the live site is kept current

[`scripts/update.sh`](scripts/update.sh) runs periodically: it moves the `content` submodule to the newest cleaned commit and pushes, and GitHub Actions then builds and deploys the site (above). It takes a lock, checks free space, syncs with GitHub before it works and again before it pushes ([`lib/git-sync.sh`](lib/git-sync.sh), shared with selkouutiset-scrape-cleaned), and runs every network call under a timeout.

### 🎴 Anki Flashcard Generation

The archive now includes built-in Anki flashcard generation! Create bilingual flashcards directly from any article to enhance your Finnish language learning.

**Three granularity levels:**
- **[sentence]** - One flashcard per sentence (best for beginners)
- **[paragraph]** - One flashcard per paragraph (best for intermediate learners)
- **[section]** - One flashcard per section (best for advanced learners)

Simply click on any of these links when viewing an article, and a downloadable text file will be generated that you can import into Anki.

📖 **[Read the complete Anki usage guide](ANKI_USAGE.md)** for detailed instructions on how to use this feature.
