(() => {
  const button = document.querySelector(".compare-toggle");
  const article = document.querySelector("article.prose");
  const comparison = document.querySelector("#bilingual-article");
  const status = document.querySelector(".compare-status");
  const otherLanguage = button.dataset.translationLang;

  function blockType(block) {
    if (/^H[1-6]$/.test(block.tagName)) return "heading";
    if (block.classList.contains("photo-caption")) return "caption";
    if (block.matches("img, figure, picture") || block.querySelector("img")) return "photo";
    return block.matches("ol, ul") ? "list" : block.tagName;
  }

  // Translations normally preserve block order. When one side has an extra
  // block, leave a gap so later headings and images can line up again.
  function align(finnish, english) {
    const left = finnish.map(blockType);
    const right = english.map(blockType);
    const scores = Array.from({ length: left.length + 1 }, () => new Uint32Array(right.length + 1));
    const weight = (type) => type === "heading" || type === "photo" ? 3 : 1;

    for (let i = left.length - 1; i >= 0; i--) {
      for (let j = right.length - 1; j >= 0; j--) {
        const match = left[i] === right[j] ? weight(left[i]) + scores[i + 1][j + 1] : 0;
        scores[i][j] = Math.max(match, scores[i + 1][j], scores[i][j + 1]);
      }
    }

    const rows = [];
    let i = 0;
    let j = 0;
    while (i < left.length || j < right.length) {
      if (i < left.length && j < right.length && left[i] === right[j] &&
          scores[i][j] === weight(left[i]) + scores[i + 1][j + 1]) {
        rows.push([finnish[i++], english[j++]]);
      } else if (i < left.length && (j === right.length || scores[i + 1][j] >= scores[i][j + 1])) {
        rows.push([finnish[i++], null]);
      } else {
        rows.push([null, english[j++]]);
      }
    }
    return rows;
  }

  function cell(block, language, url) {
    const element = document.createElement("div");
    element.className = "compare-cell";
    element.lang = language;
    if (!block) return element;

    const copy = document.importNode(block, true);
    for (const node of [copy, ...copy.querySelectorAll("[id], [href], [src]")]) {
      node.removeAttribute("id");
      for (const attr of ["href", "src"]) {
        const value = node.getAttribute(attr);
        if (value) node.setAttribute(attr, new URL(value, url).href);
      }
    }
    element.append(copy);
    return element;
  }

  function render(translation, translationUrl) {
    const currentIsFinnish = otherLanguage === "en";
    const finnish = currentIsFinnish ? article : translation;
    const english = currentIsFinnish ? translation : article;
    const finnishUrl = currentIsFinnish ? location.href : translationUrl;
    const englishUrl = currentIsFinnish ? translationUrl : location.href;
    const header = document.createElement("div");
    header.className = "compare-row compare-header";

    for (const [language, label] of [["fi", "Suomi"], ["en", "English"]]) {
      const title = document.createElement("strong");
      title.lang = language;
      title.textContent = label;
      header.append(title);
    }

    const rows = document.createDocumentFragment();
    for (const [fi, en] of align([...finnish.children], [...english.children])) {
      const row = document.createElement("div");
      row.className = "compare-row";
      row.append(cell(fi, "fi", finnishUrl), cell(en, "en", englishUrl));
      rows.append(row);
    }
    comparison.append(header, rows);
  }

  function show(active) {
    comparison.hidden = !active;
    article.hidden = active;
    button.setAttribute("aria-pressed", String(active));
  }

  button.hidden = false;
  button.addEventListener("click", async () => {
    if (!comparison.hidden) {
      show(false);
      return;
    }
    if (!comparison.childElementCount) {
      button.disabled = true;
      status.textContent = button.dataset.loading;
      try {
        const response = await fetch(button.dataset.translation, { mode: "same-origin" });
        if (!response.ok) throw new Error(`Translation returned ${response.status}`);
        const doc = new DOMParser().parseFromString(await response.text(), "text/html");
        const translation = doc.querySelector("article.prose");
        if (!translation || doc.documentElement.lang !== otherLanguage) {
          throw new Error("Missing translation article");
        }
        render(translation, response.url);
      } catch {
        status.textContent = button.dataset.error;
        return;
      } finally {
        button.disabled = false;
      }
    }
    status.textContent = "";
    show(true);
  });
})();
