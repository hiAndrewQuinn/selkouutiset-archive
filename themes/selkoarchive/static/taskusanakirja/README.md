# taskusanakirja for your website

Let the readers of your site hover over Finnish words for their meaning, as
if they had the taskusanakirja browser extension. They turn it on with a
switch; nothing loads until they do.

## Add it

1. Copy this folder's files to your site's static files, for example to
   `/taskusanakirja/`:

   | File | What it is |
   |---|---|
   | `embed.js` | the switch and the hover code (~80 KB) |
   | `worker.js` | runs the dictionary off the page's thread |
   | `tsk_embed_bg.wasm` | the dictionary's engine |
   | `taskusanakirja-light.bin.gz` | the dictionary: headwords, meanings and over 20 million inflected forms (~9 MB, fetched once, when a reader turns it on) |

2. Add one tag to every page:

   ```html
   <script src="/taskusanakirja/embed.js" defer></script>
   ```

3. Optionally, say where the switch goes; otherwise it floats at the top
   right of the page:

   ```html
   <span data-taskusanakirja-switch></span>
   ```

Set `data-taskusanakirja-shortcut="T"` on the switch placeholder to give readers
a T key shortcut. It uses the same setting as the switch.

Mark Finnish pages `<html lang="fi">`: short texts are then looked up
without having to pass the language test alone. Mark any part of a page
that should never be looked up with `data-tsk="off"`; hovering there says so.

The files must be served from your own site (the worker has to be
same-origin). Serve the `.gz` as it is; if your server unpacks it on the
way (`Content-Encoding: gzip`), that works too.

## What readers get

- Underlined Finnish words; hover one for its meanings, its base form and
  what form it is. Click the box's header to keep it open.
- "known?" marks a word as known and stops underlining it, on this site,
  in this browser (localStorage).
- The switch remembers its setting.
- The switch and the boxes take your page's look: light on a light
  background, dark on a dark one, judged from what is behind them. A theme
  toggle of your own that sets a class, `data-theme` or a style on
  `<html>` or `<body>` is followed at once.

This is the light dictionary. Each box says where the rest is: the
taskusanakirja browser extension, with example sentences, CEFR levels, the
Finnish voice and a review. **A reader who has the extension gets the
extension:** the embed sees it (`data-taskusanakirja-extension` on the
page's root) and steps aside, and the switch says "your extension is on".

## Privacy

Everything runs in the reader's browser. No look-up is sent anywhere, and
the embed sets no cookies.

## Build it

From taskusanakirja-extension: `just embed` → `dist/embed/`.
