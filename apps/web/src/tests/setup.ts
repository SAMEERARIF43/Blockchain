import "@testing-library/jest-dom"

// jsdom does not define ResizeObserver or matchMedia; both are used by
// lightweight-charts (ResizeObserver) and recharts (matchMedia). Provide
// no-op stubs so chart components mount in tests.
globalThis.ResizeObserver = class {
  observe = () => {}
  unobserve = () => {}
  disconnect = () => {}
}

globalThis.matchMedia = () => ({
  matches: false,
  media: "",
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})
