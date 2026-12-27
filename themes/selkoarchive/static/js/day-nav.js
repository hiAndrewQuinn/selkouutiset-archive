document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || event.repeat ||
      event.ctrlKey || event.metaKey || event.altKey) return;

  const key = event.key.toUpperCase();
  if (key !== "J" && key !== "K") return;

  const target = event.composedPath()[0];
  if (target?.isContentEditable ||
      target?.closest?.("input, textarea, select, [role='textbox']") ||
      document.querySelector("dialog[open]")) return;

  const link = document.querySelector(`.day-nav a[aria-keyshortcuts="${key}"]`);
  if (!link) return;

  event.preventDefault();
  document.dispatchEvent(new CustomEvent("archive:shortcut", {
    detail: { key, action: key === "J" ? "previous" : "next" },
  }));
  link.click();
});
