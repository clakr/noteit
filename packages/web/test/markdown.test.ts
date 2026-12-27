import { describe, expect, it } from "vitest";
import { renderMarkdown } from "../src/markdown.ts";

const rendered = (markdown: string) => {
  const container = document.createElement("div");
  container.innerHTML = renderMarkdown(markdown);
  return container;
};

describe("renderMarkdown", () => {
  it("renders a GFM table", () => {
    const table = rendered("| Page | Done |\n|---|---|\n| Home | yes |").querySelector("table");
    expect([...(table?.querySelectorAll("th") ?? [])].map((cell) => cell.textContent)).toEqual([
      "Page",
      "Done",
    ]);
    expect([...(table?.querySelectorAll("td") ?? [])].map((cell) => cell.textContent)).toEqual([
      "Home",
      "yes",
    ]);
  });

  it("renders task-list items as read-only checkboxes", () => {
    const boxes = [...rendered("- [ ] Draft\n- [x] Review").querySelectorAll("input")];
    expect(boxes.map((box) => [box.type, box.checked, box.disabled])).toEqual([
      ["checkbox", false, true],
      ["checkbox", true, true],
    ]);
  });

  it("renders strikethrough", () => {
    expect(rendered("~~dropped~~").querySelector("del")?.textContent).toBe("dropped");
  });

  it("turns bare URLs into links", () => {
    expect(
      [...rendered("See https://example.com and www.example.com").querySelectorAll("a")].map(
        (link) => link.getAttribute("href"),
      ),
    ).toEqual(["https://example.com", "http://www.example.com"]);
  });

  it("shows raw HTML as text instead of running it", () => {
    const container = rendered(
      '<script>alert("block")</script>\n\nInline <img src="x" onerror="alert(1)"> and <b>bold</b>',
    );
    expect(container.querySelector("script, img, b")).toBeNull();
    expect(container.textContent).toContain('<script>alert("block")</script>');
    expect(container.textContent).toContain('<img src="x" onerror="alert(1)"> and <b>bold</b>');
  });

  it("drops javascript: links but keeps their text", () => {
    const container = rendered(
      "[plain](javascript:alert(1)) [mixed](JaVaScRiPt:alert(1)) [encoded](&#106;avascript:alert(1))",
    );
    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector("p")?.textContent).toBe("plain mixed encoded");
  });

  it("opens links in a new tab without handing over the opener", () => {
    const links = [
      ...rendered("[docs](https://example.com/docs) and https://example.com").querySelectorAll("a"),
    ];
    expect(links.map((link) => [link.target, link.rel])).toEqual([
      ["_blank", "noopener noreferrer"],
      ["_blank", "noopener noreferrer"],
    ]);
  });

  it("keeps a leading --- block as content", () => {
    expect(rendered("---\nscope: home page\n---\n\nSketch it.").textContent).toContain(
      "scope: home page",
    );
  });

  it("renders no footnotes", () => {
    const container = rendered("a[^1]\n\n[^1]: b");
    expect(container.querySelector('section, sup, [id], a[href^="#"]')).toBeNull();
  });

  it("drops links to other schemes but keeps their text", () => {
    const container = rendered(
      "[vb](vbscript:msgbox(1)) [page](data:text/html,<b>x</b>) [file](file:///etc/passwd)",
    );
    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector("p")?.textContent).toBe("vb page file");
  });

  it("keeps web, mail and relative links", () => {
    const links = [
      ...rendered(
        "[web](http://example.com) [mail](mailto:team@example.com) [path](/tasks/abc) [anchor](#scope) [query](?view=all) [up](../notes)",
      ).querySelectorAll("a"),
    ];
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "http://example.com",
      "mailto:team@example.com",
      "/tasks/abc",
      "#scope",
      "?view=all",
      "../notes",
    ]);
  });

  it("drops an image from another scheme but keeps its alt text", () => {
    const container = rendered(
      "![home sketch](javascript:alert(1)) ![menu](data:image/png;base64,AAAA)",
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("p")?.textContent).toBe("home sketch menu");
  });

  it("keeps web images", () => {
    const image = rendered("![home sketch](https://example.com/home.png)").querySelector("img");
    expect([image?.getAttribute("src"), image?.getAttribute("alt")]).toEqual([
      "https://example.com/home.png",
      "home sketch",
    ]);
  });
});
