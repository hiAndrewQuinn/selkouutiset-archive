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
