document.documentElement.classList.add("reading-tools-ready");

document.addEventListener("htmx:after:swap", () => {
  const page = document.querySelector("#reading-page");
  document.documentElement.lang = page.lang;
  document.querySelector("[data-archive-rss]").href = page.dataset.rssUrl;
  const feed = document.querySelector('link[rel="alternate"][type="application/rss+xml"]');
  if (feed) feed.href = page.dataset.rssUrl;
  document.querySelector('link[rel="canonical"]').href = page.dataset.pageUrl;
});
