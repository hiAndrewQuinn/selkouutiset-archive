// Build real comparison URLs from the already-rendered articles. Both the
// normal browser navigation and an HTMX swap consume these same HTML pages.
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { defaultTreeAdapter as tree, parse, parseFragment, serialize, serializeOuter } from "parse5";

const site = resolve(process.argv[2]);
const englishRoot = join(site, "en");
const filePattern = /^\d{4}\/\d{2}\/\d{2}\/index\.html$/;
const htmlNamespace = "http://www.w3.org/1999/xhtml";

function attr(node, name) {
  return node?.attrs?.find((item) => item.name === name)?.value;
}

function setAttr(node, name, value) {
  const item = node.attrs.find((attribute) => attribute.name === name);
  if (item) item.value = value;
  else node.attrs.push({ name, value });
}

function hasClass(node, name) {
  return (attr(node, "class") ?? "").split(/\s+/).includes(name);
}

function* descendants(node) {
  for (const child of node.childNodes ?? []) {
    yield child;
    yield* descendants(child);
  }
}

function element(tag, attributes = {}) {
  return tree.createElement(tag, htmlNamespace,
    Object.entries(attributes).map(([name, value]) => ({ name, value })));
}

function blockType(block) {
  if (/^h[1-6]$/.test(block.tagName)) return "heading";
  if (hasClass(block, "photo-caption")) return "caption";
  if (["img", "figure", "picture"].includes(block.tagName) ||
      [...descendants(block)].some((node) => node.tagName === "img")) return "photo";
  return ["ol", "ul"].includes(block.tagName) ? "list" : block.tagName;
}

function* align(finnish, english) {
  const left = finnish.map(blockType);
  const right = english.map(blockType);
  const scores = Array.from({ length: left.length + 1 }, () => new Uint32Array(right.length + 1));
  const weight = (type) => type === "heading" || type === "photo" ? 3 : 1;

  // Allow gaps when a translation inserted or omitted a block. Headings
  // and photos are stronger anchors than ordinary paragraphs.
  for (let i = left.length - 1; i >= 0; i--) {
    for (let j = right.length - 1; j >= 0; j--) {
      const match = left[i] === right[j] ? weight(left[i]) + scores[i + 1][j + 1] : 0;
      scores[i][j] = Math.max(match, scores[i + 1][j], scores[i][j + 1]);
    }
  }

  let i = 0;
  let j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i] === right[j] &&
        scores[i][j] === weight(left[i]) + scores[i + 1][j + 1]) {
      yield [finnish[i++], english[j++]];
    } else if (i < left.length && (j === right.length || scores[i + 1][j] >= scores[i][j + 1])) {
      yield [finnish[i++], null];
    } else {
      yield [null, english[j++]];
    }
  }
}

function cell(block, language, articleUrl) {
  const cell = element("div", { class: "compare-cell", lang: language });
  if (!block) return cell;

  const copy = parseFragment(serializeOuter(block)).childNodes[0];
  for (const node of [copy, ...descendants(copy)]) {
    if (!node.attrs) continue;
    // Keep fragment references on the individual article and avoid duplicate
    // IDs when the original article is retained for Anki.
    node.attrs = node.attrs.filter(({ name }) => name !== "id");
    for (const property of ["src", "href"]) {
      const value = attr(node, property);
      if (value) setAttr(node, property, new URL(value, articleUrl).href);
    }
  }
  tree.appendChild(cell, copy);
  return cell;
}

// Only collapse standalone images. Keep mixed text and translated captions intact.
function photoKey(cell) {
  const block = cell.childNodes[0];
  const image = block?.tagName === "p" && block.childNodes.length === 1
    ? block.childNodes[0] : block;
  if (image?.tagName !== "img" || !attr(image, "src")) return;
  const url = new URL(attr(image, "src"));
  // Translations sometimes round the aspect ratio in Yle transformation URLs.
  const asset = url.hostname === "images.cdn.yle.fi" && url.pathname.match(/\/v\d+\/(.+)$/);
  return asset ? "yle:" + asset[1] : url.href;
}

const files = (await readdir(englishRoot, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name === "index.html")
  .map((entry) => relative(englishRoot, join(entry.parentPath, entry.name)).split(sep).join("/"))
  .filter((file) => filePattern.test(file))
  .sort();
const days = new Set(files.map((file) => dirname(file)));

for (const file of files) {
  const [fiHtml, enHtml] = await Promise.all([
    readFile(join(site, file), "utf8"),
    readFile(join(englishRoot, file), "utf8"),
  ]);
  const doc = parse(fiHtml);
  const fiNodes = [...descendants(doc)];
  const enNodes = [...descendants(parse(enHtml))];
  const main = fiNodes.find((node) => attr(node, "id") === "reading-page");
  const original = fiNodes.find((node) => node.tagName === "article" && hasClass(node, "prose"));
  const translation = enNodes.find((node) => node.tagName === "article" && hasClass(node, "prose"));
  const toggle = fiNodes.find((node) => hasClass(node, "compare-toggle"));
  const fiUrl = attr(main, "data-page-url");
  const enUrl = attr(enNodes.find((node) => attr(node, "id") === "reading-page"), "data-page-url");
  if (!(main && original && translation && toggle && fiUrl && enUrl)) {
    throw new Error(`Incomplete comparison inputs for ${file}`);
  }

  const compareUrl = new URL("compare/", fiUrl).href;
  setAttr(main, "data-page-url", compareUrl);
  setAttr(toggle, "href", new URL(compareUrl).pathname);
  for (const link of fiNodes.filter((node) => attr(node, "hreflang"))) {
    link.attrs = link.attrs.filter(({ name }) => name !== "aria-current");
  }
  setAttr(toggle, "aria-current", "page");
  setAttr(original, "hidden", "");
  original.attrs = original.attrs.filter(({ name }) => !name.startsWith("data-pagefind-"));
  const head = fiNodes.find((node) => node.tagName === "head");
  tree.appendChild(head, element("meta", { name: "robots", content: "noindex" }));
  const title = fiNodes.find((node) => node.tagName === "title");
  title.childNodes[0].value = `Rinnakkain | ${title.childNodes[0].value}`;
  setAttr(fiNodes.find((node) => attr(node, "rel") === "canonical"), "href", compareUrl);

  for (const link of fiNodes.filter((node) => node.tagName === "a" &&
    (hasClass(node, "day-nav-prev") || hasClass(node, "day-nav-next")))) {
    const href = attr(link, "href");
    const day = href.match(/(\d{4}\/\d{2}\/\d{2})\/$/)?.[1];
    if (days.has(day)) setAttr(link, "href", `${href}compare/`);
  }

  const compare = element("section", { id: "bilingual-article", "aria-label": "Suomi ja englanti rinnakkain" });
  const header = element("div", { class: "compare-row compare-header" });
  for (const [language, label] of [["fi", "Suomi"], ["en", "English"]]) {
    const title = element("strong", { lang: language });
    tree.insertText(title, label);
    tree.appendChild(header, title);
  }
  tree.appendChild(compare, header);
  const blocks = (article) => article.childNodes.filter((block) => block.tagName);
  for (const [fi, en] of align(blocks(original), blocks(translation))) {
    const row = element("div", { class: "compare-row" });
    const left = cell(fi, "fi", fiUrl);
    const right = cell(en, "en", enUrl);
    const first = photoKey(left);
    const second = photoKey(right);
    if ((first || second) && (!fi || first) && (!en || second)) {
      setAttr(row, "class", "compare-row compare-photo");
      if (first) tree.appendChild(row, left);
      if (second && first !== second) tree.appendChild(row, right);
    } else {
      tree.appendChild(row, left);
      tree.appendChild(row, right);
    }
    tree.appendChild(compare, row);
  }
  const lastNav = main.childNodes.findLast((node) => hasClass(node, "day-nav"));
  if (lastNav) tree.insertBefore(main, compare, lastNav);
  else tree.appendChild(main, compare);

  const destination = join(site, dirname(file), "compare");
  await mkdir(destination, { recursive: true });
  await writeFile(join(destination, "index.html"), serialize(doc));
}

console.log(`Built ${files.length} standalone comparison pages.`);
