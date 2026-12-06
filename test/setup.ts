import "@testing-library/jest-dom/vitest";

// Node 26 defines `localStorage` and `sessionStorage` as inert accessors unless
// `--localstorage-file` is set. Vitest copies jsdom's window onto the global,
// but only for keys the global does not already define, so both the bare names
// and `window.*` resolve to Node's inert accessor. Take the genuine Storage
// instances from the environment's jsdom window and install them on the global.
// The node-environment suites have no jsdom window and keep Node's globals.
const dom = (
  globalThis as {
    jsdom?: { window: { localStorage: Storage; sessionStorage: Storage } };
  }
).jsdom;

if (dom) {
  for (const name of ["localStorage", "sessionStorage"] as const) {
    Object.defineProperty(globalThis, name, {
      value: dom.window[name],
      configurable: true,
      writable: true,
    });
  }
}
