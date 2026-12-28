const readingShortcuts = new Map([
  ["J", "previous"],
  ["K", "next"],
  ["R", "comparison"],
  ["S", "finnish"],
  ["E", "english"],
]);

const readingAliases = new Map([
  ["C", "R"],
  ["ArrowLeft", "J"],
  ["ArrowRight", "K"],
]);

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || event.repeat ||
      event.ctrlKey || event.metaKey || event.altKey) return;

  const pressed = event.key.length === 1 ? event.key.toUpperCase() : event.key;
  const key = readingAliases.get(pressed) ?? pressed;
  const action = readingShortcuts.get(key);
  if (!action) return;

  const target = event.composedPath()[0];
  if (pressed.startsWith("Arrow") && (event.shiftKey || !window.getSelection()?.isCollapsed ||
      target?.closest?.("audio, video, [role='slider'], [role='tablist'], [role='menu']"))) return;
  if (target?.isContentEditable ||
      target?.closest?.("input, textarea, select, [role='textbox']") ||
      document.querySelector("dialog[open]")) return;

  const link = document.querySelector(`:is(.day-nav, .reading-languages) a[aria-keyshortcuts="${key}"]`);
  if (!link && !(key === "R" && document.getElementById("bilingual-article"))) return;

  event.preventDefault();
  document.dispatchEvent(new CustomEvent("archive:shortcut", {
    detail: { key: pressed === "C" ? pressed : key, action },
  }));
  if (link && link.getAttribute("aria-current") !== "page") link.click();
});
