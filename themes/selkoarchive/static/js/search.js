// Press / to search the archive. The same search as on andrew-quinn.me: Pagefind,
// whose index is made after Hugo has built the site (scripts/build-site.sh).
// Nothing is fetched until the first search. Finnish pages search the Finnish
// texts and English pages the English ones: Pagefind goes by <html lang>.
(() => {
  "use strict";
  const PAGEFIND = new URL("../pagefind/", document.currentScript.src).href;
  const finnish = /^fi\b/i.test(document.documentElement.lang);
  const PLACEHOLDER = finnish ? "Search the Finnish texts" : "Search the English texts";

  let dialog = null;
  let loading = null; // the promise of a ready search box

  function build() {
    dialog = document.createElement("dialog");
    dialog.id = "search-dialog";
    dialog.setAttribute("aria-label", "Search the archive");
    dialog.setAttribute("closedby", "any"); // a click outside closes it, where supported
    dialog.setAttribute("data-tsk", "off"); // not text for the dictionary to underline
    const close = document.createElement("button");
    close.type = "button";
    close.className = "search-close";
    close.setAttribute("aria-label", "Close search");
    close.textContent = "✕";
    close.addEventListener("click", () => dialog.close());
    const box = document.createElement("div");
    box.id = "search";
    const note = document.createElement("p");
    note.className = "search-note";
    note.setAttribute("role", "status");
    dialog.append(close, box, note);
    // Browsers without closedby (Safari): the dialog itself is only hit outside its content.
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      const inside = event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
      if (!inside) dialog.close();
    });
    document.body.append(dialog);
  }

  const say = (text) => { dialog.querySelector(".search-note").textContent = text; };

  const loaded = (element) => new Promise((resolve, reject) => {
    element.addEventListener("load", resolve, { once: true });
    element.addEventListener("error", () => { element.remove(); reject(new Error(`could not load ${element.src || element.href}`)); }, { once: true });
  });

  async function load() {
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = `${PAGEFIND}pagefind-ui.css`;
    const script = document.createElement("script");
    script.src = `${PAGEFIND}pagefind-ui.js`;
    const both = Promise.all([loaded(style), loaded(script)]);
    document.querySelector("link[data-search-css]").before(style); // our rules win
    document.head.append(script);
    await both;
    new window.PagefindUI({
      element: "#search",
      bundlePath: PAGEFIND,
      showSubResults: true,
      showImages: false,
      excerptLength: 30,
      resetStyles: false,
      translations: {
        placeholder: PLACEHOLDER,
        clear_search: "Clear",
        load_more: "Load more results",
        search_label: "Search the archive",
        zero_results: "No results for [SEARCH_TERM]",
        many_results: "[COUNT] results for [SEARCH_TERM]",
        one_result: "[COUNT] result for [SEARCH_TERM]",
        alt_search: "No results for [SEARCH_TERM]. Showing results for [DIFFERENT_TERM] instead.",
        search_suggestion: "No results for [SEARCH_TERM]. Try one of the following searches:",
        searching: "Searching for [SEARCH_TERM]...",
      },
    });
  }

  const input = () => dialog.querySelector(".pagefind-ui__search-input");

  async function open() {
    if (!dialog) build();
    if (dialog.open) return;
    dialog.showModal();
    if (!loading) {
      say("Loading search…");
      loading = load();
    }
    try {
      await loading;
      say("");
      input()?.focus();
      input()?.select(); // the last search is still there: typing replaces it
    } catch (error) {
      console.error("[search]", error);
      loading = null; // the next try starts afresh
      say("Search could not be loaded. Check your connection, then close this and try again.");
    }
  }

  const typing = (element) => element.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(element.tagName);

  document.addEventListener("keydown", (event) => {
    const slash = event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !typing(event.target);
    const ctrlK = event.ctrlKey && event.key === "k";
    if (!slash && !ctrlK) return;
    if (dialog?.open) return;
    event.preventDefault();
    open();
    document.dispatchEvent(new CustomEvent("archive:shortcut", {
      detail: { key: ctrlK ? "Ctrl+K" : "/", action: "search" },
    }));
  });
  document.addEventListener("click", (event) => {
    if (event.target.closest?.(".search-trigger")) open();
  });
})();
