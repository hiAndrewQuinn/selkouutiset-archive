const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const script = fs.readFileSync(process.argv[2], "utf8");

function press(key, { event = {}, target = {}, dialog = false, missing = "" } = {}) {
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
    document: {
      dispatchEvent(event) {
        assert.equal(event.type, "archive:shortcut");
        toasts.push(event.detail.key);
      },
      addEventListener(type, handler) {
        assert.equal(type, "keydown");
        keydown = handler;
      },
      querySelector(selector) {
        if (selector === "dialog[open]") return dialog;
        const shortcut = /^\.day-nav a\[aria-keyshortcuts="([JK])"\]$/.exec(selector)?.[1];
        assert.ok(shortcut, selector);
        return shortcut === missing ? null : { click: () => clicks.push(shortcut) };
      },
    },
  });
  keydown({ key, composedPath: () => [target], preventDefault: () => { prevented = true; }, ...event });
  return { clicks, toasts, prevented };
}

assert.deepEqual(press("j"), { clicks: ["J"], toasts: ["J"], prevented: true });
assert.deepEqual(press("K"), { clicks: ["K"], toasts: ["K"], prevented: true });

const ignored = { clicks: [], toasts: [], prevented: false };
for (const flag of ["ctrlKey", "metaKey", "altKey", "defaultPrevented", "isComposing", "repeat"]) {
  assert.deepEqual(press("k", { event: { [flag]: true } }), ignored, flag);
}
assert.deepEqual(press("j", { target: { isContentEditable: true } }), ignored);
assert.deepEqual(press("j", { target: { closest: () => ({}) } }), ignored);
assert.deepEqual(press("k", { dialog: true }), ignored);
assert.deepEqual(press("j", { missing: "J" }), ignored);
assert.deepEqual(press("/"), ignored);
console.log("Day-navigation shortcut checks passed");
