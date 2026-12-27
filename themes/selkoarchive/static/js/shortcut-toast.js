(() => {
  const toast = document.querySelector("#shortcut-toast");
  const keycap = toast.querySelector("kbd");
  const message = toast.querySelector("span");
  const labels = {
    previous: ["Edellinen päivä", "Previous day"],
    next: ["Seuraava päivä", "Next day"],
    comparison: ["Rinnakkain", "Side by side"],
    finnish: ["Suomi", "Suomi"],
    english: ["English", "English"],
    search: ["Haku", "Search"],
    dictionaryOn: ["Sanakirja päälle", "Turn dictionary on"],
    dictionaryOff: ["Sanakirja pois päältä", "Turn dictionary off"],
  };
  let hideTimer;
  let clearTimer;

  function show(key, action) {
    const language = document.documentElement.lang === "fi" ? 0 : 1;
    const host = document.querySelector("dialog[open]") || document.body;
    if (toast.parentElement !== host) host.append(toast);
    clearTimeout(hideTimer);
    clearTimeout(clearTimer);
    keycap.textContent = key;
    message.textContent = labels[action][language];
    toast.classList.add("is-visible");
    hideTimer = setTimeout(() => {
      toast.classList.remove("is-visible");
      clearTimer = setTimeout(() => {
        keycap.textContent = "";
        message.textContent = "";
      }, 150);
    }, 850);
  }

  document.addEventListener("archive:shortcut", ({ detail }) => show(detail.key, detail.action));
  document.addEventListener("taskusanakirja:shortcut", ({ detail }) => {
    show("T", detail.enabled ? "dictionaryOn" : "dictionaryOff");
  });
})();
