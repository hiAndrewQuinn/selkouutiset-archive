const readingShortcuts = new Map([
  ["J", "previous"],
  ["K", "next"],
  ["R", "comparison"],
  ["S", "finnish"],
  ["E", "english"],
]);

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || event.repeat ||
      event.ctrlKey || event.metaKey || event.altKey) return;

  const key = event.key.toUpperCase();
  const action = readingShortcuts.get(key);
  if (!action) return;

  const target = event.composedPath()[0];
  if (target?.isContentEditable ||
      target?.closest?.("input, textarea, select, [role='textbox']") ||
      document.querySelector("dialog[open]")) return;

  const link = document.querySelector(`:is(.day-nav, .reading-languages) a[aria-keyshortcuts="${key}"]`);
  if (!link && !(key === "R" && document.getElementById("bilingual-article"))) return;

  event.preventDefault();
  document.dispatchEvent(new CustomEvent("archive:shortcut", {
    detail: { key, action },
  }));
  if (link && link.getAttribute("aria-current") !== "page") link.click();
});
