const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const script = fs.readFileSync(process.argv[2], "utf8");

function press(key, { event = {}, target = {}, dialog = false, missing = "", current = "", comparing = false } = {}) {
  const clicks = [];
  const toasts = [];
  let prevented = false;
  let keydown;

  vm.runInNewContext(script, {
    CustomEvent: class {
      constructor(type, options) {
        this.type = type;
        this.detail = options.detail;
      }
    },
    window: { getSelection: () => ({ isCollapsed: true }) },
    document: {
      dispatchEvent(event) {
        assert.equal(event.type, "archive:shortcut");
        toasts.push(event.detail.key);
      },
      addEventListener(type, handler) {
        assert.equal(type, "keydown");
        keydown = handler;
      },
      getElementById(id) {
        assert.equal(id, "bilingual-article");
        return comparing;
      },
      querySelector(selector) {
        if (selector === "dialog[open]") return dialog;
        const shortcut = /^:is\(\.day-nav, \.reading-languages\) a\[aria-keyshortcuts="([JKRSE])"\]$/.exec(selector)?.[1];
        assert.ok(shortcut, selector);
        return shortcut === missing ? null : {
          click: () => clicks.push(shortcut),
          getAttribute: () => shortcut === current ? "page" : null,
        };
      },
    },
  });
  keydown({ key, composedPath: () => [target], preventDefault: () => { prevented = true; }, ...event });
  return { clicks, toasts, prevented };
}

assert.deepEqual(press("j"), { clicks: ["J"], toasts: ["J"], prevented: true });
assert.deepEqual(press("K"), { clicks: ["K"], toasts: ["K"], prevented: true });

for (const key of ["R", "S", "E"]) {
  assert.deepEqual(press(key.toLowerCase()), { clicks: [key], toasts: [key], prevented: true });
}
assert.deepEqual(press("s", { current: "S" }), { clicks: [], toasts: ["S"], prevented: true });
assert.deepEqual(press("r", { missing: "R", comparing: true }), { clicks: [], toasts: ["R"], prevented: true });

assert.deepEqual(press("c"), { clicks: ["R"], toasts: ["C"], prevented: true });
assert.deepEqual(press("ArrowLeft"), { clicks: ["J"], toasts: ["J"], prevented: true });
assert.deepEqual(press("ArrowRight"), { clicks: ["K"], toasts: ["K"], prevented: true });

const ignored = { clicks: [], toasts: [], prevented: false };
for (const flag of ["ctrlKey", "metaKey", "altKey", "defaultPrevented", "isComposing", "repeat"]) {
  assert.deepEqual(press("k", { event: { [flag]: true } }), ignored, flag);
}
assert.deepEqual(press("j", { target: { isContentEditable: true } }), ignored);
assert.deepEqual(press("j", { target: { closest: () => ({}) } }), ignored);
assert.deepEqual(press("k", { dialog: true }), ignored);
assert.deepEqual(press("j", { missing: "J" }), ignored);
assert.deepEqual(press("e", { missing: "E" }), ignored);
assert.deepEqual(press("r", { missing: "R" }), ignored);
assert.deepEqual(press("/"), ignored);
assert.deepEqual(press("c", { missing: "R" }), ignored);
assert.deepEqual(press("ArrowLeft", { event: { shiftKey: true } }), ignored);
assert.deepEqual(press("ArrowRight", { target: { closest: () => ({}) } }), ignored);
console.log("Reading navigation shortcut checks passed");
