document.documentElement.classList.add("reading-tools-ready");

document.addEventListener("htmx:after:swap", () => {
  const page = document.querySelector("#reading-page");
  document.documentElement.lang = page.lang;
  document.querySelector("[data-archive-rss]").href = page.dataset.rssUrl;
  for (const link of document.querySelectorAll("[data-archive-home]")) {
    link.href = page.dataset.homeUrl;
  }
  const feed = document.querySelector('link[rel="alternate"][type="application/rss+xml"]');
  if (feed) feed.href = page.dataset.rssUrl;
  document.querySelector('link[rel="canonical"]').href = page.dataset.pageUrl;
});

document.addEventListener("alpine:init", () => {
  Alpine.data("readingProgress", () => {
    let observer;
    let timer;
    return {
      busy: false,
      init() {
        const indicator = this.$el;
        observer = new MutationObserver(() => {
          clearTimeout(timer);
          if (indicator.classList.contains("htmx-request")) {
            timer = setTimeout(() => { this.busy = true; }, 120);
          } else {
            this.busy = false;
          }
        });
        observer.observe(indicator, { attributes: true, attributeFilter: ["class"] });
      },
      destroy() {
        clearTimeout(timer);
        observer.disconnect();
      },
    };
  });
});

// Keep settings outside the reading area that HTMX replaces on each day.
(() => {
  const root = document.documentElement;
  const key = "selkouutiset-reading";
  let preferences = {};
  try {
    preferences = JSON.parse(localStorage.getItem(key)) || {};
  } catch { /* Storage is optional. */ }

  function restore() {
    for (const select of document.querySelectorAll("select[data-reading]")) {
      const field = select.dataset.reading;
      const value = preferences[field];
      select.value = Array.from(select.options).some(option => option.value === value)
        ? value : "default";
      root.dataset[field] = select.value;
    }
  }

  document.addEventListener("change", ({ target }) => {
    if (!target.matches("select[data-reading]")) return;
    preferences = { ...preferences, [target.dataset.reading]: target.value };
    restore();
    try {
      localStorage.setItem(key, JSON.stringify(preferences));
    } catch { /* Keep the choice for this session. */ }
  });
  document.addEventListener("htmx:after:swap", restore);
  window.addEventListener("pageshow", restore);
  restore();
})();
