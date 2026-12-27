// jsdom has no ResizeObserver; the connection diagrams measure their nodes with one.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
