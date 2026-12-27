import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Diagram, PlainNode } from "../src/components/connection-diagram.tsx";

const observed = new Set<Element>();
class RecordingObserver {
  observe(element: Element) {
    observed.add(element);
  }
  unobserve(element: Element) {
    observed.delete(element);
  }
  disconnect() {
    observed.clear();
  }
}

afterEach(() => {
  cleanup();
  observed.clear();
  vi.unstubAllGlobals();
});

describe("Diagram", () => {
  it("refuses a node rendered outside a diagram", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<PlainNode id="quote" lead={null} text="A quote" />)).toThrow(
      "Node rendered outside a Diagram",
    );
  });

  it("observes a node that remounts under the same id, and stops observing the old one", () => {
    vi.stubGlobal("ResizeObserver", RecordingObserver);
    const diagram = (version: string) => (
      <Diagram edges={[]} labelledBy="label">
        <PlainNode key={version} id="quote" lead={null} text={`Quote ${version}`} />
      </Diagram>
    );
    const { container, rerender } = render(diagram("one"));
    const node = () => container.querySelector("[role=group] > .min-w-0");
    const first = node();
    expect(first?.textContent).toBe("Quote one");
    expect(first !== null && observed.has(first)).toBe(true);
    rerender(diagram("two"));
    const second = node();
    expect(second?.textContent).toBe("Quote two");
    expect(second !== null && observed.has(second)).toBe(true);
    expect(first !== null && observed.has(first)).toBe(false);
  });
});
