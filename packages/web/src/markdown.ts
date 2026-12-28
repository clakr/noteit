import * as Arr from "effect/Array";
import * as Option from "effect/Option";
import { defineHastPlugin, defineMdastPlugin, markdownToHtml, markdownToMdast } from "satteri";

// Satteri re-emits raw HTML verbatim unless it is turned into text.
const rawHtmlAsText = defineMdastPlugin({
  name: "raw-html-as-text",
  html(node, ctx) {
    ctx.replaceNode(node, { type: "text", value: node.value });
  },
});

const allowedSchemes = new Set(["http", "https", "mailto"]);

// Browsers skip leading C0 controls and spaces in a URL and drop tabs and
// newlines anywhere in it before reading the scheme (WHATWG URL).
const schemeOf = (url: string): string | undefined => {
  const start = [...url].findIndex((char) => char > " ");
  const normalised = (start === -1 ? "" : url.slice(start)).replace(/[\t\n\r]/g, "");
  return /^([a-z][a-z\d+.-]*):/i.exec(normalised)?.[1]?.toLowerCase();
};

const isAllowedUrl = (url: unknown): boolean => {
  if (typeof url !== "string") return false;
  const scheme = schemeOf(url);
  return scheme === undefined || allowedSchemes.has(scheme);
};

const allowedUrls = defineHastPlugin({
  name: "allowed-urls",
  element: [
    {
      filter: ["a"],
      visit(node, ctx) {
        if (!isAllowedUrl(node.properties.href)) {
          ctx.replaceNode(node, node.children);
          return;
        }
        ctx.setProperty(node, "target", "_blank");
        ctx.setProperty(node, "rel", ["noopener", "noreferrer"]);
      },
    },
    {
      filter: ["img"],
      visit(node, ctx) {
        if (isAllowedUrl(node.properties.src)) return;
        const alt = node.properties.alt;
        ctx.replaceNode(node, { type: "text", value: typeof alt === "string" ? alt : "" });
      },
    },
  ],
});

export const renderMarkdown = (markdown: string): string =>
  markdownToHtml(markdown, {
    features: { frontmatter: false, gfm: { footnotes: false } },
    mdastPlugins: [rawHtmlAsText],
    hastPlugins: [allowedUrls],
  }).html;

interface TextNode {
  readonly type: string;
  readonly value?: string;
  readonly alt?: string | null | undefined;
  readonly children?: ReadonlyArray<TextNode>;
}

const plainText = (node: TextNode): string =>
  node.type === "image"
    ? (node.alt ?? "")
    : node.children === undefined
      ? (node.value ?? "")
      : node.children.map(plainText).join("");

export const firstLineText = (markdown: string): Option.Option<string> =>
  Arr.findFirst(markdown.split("\n"), (line) => line.trim() !== "").pipe(
    Option.map((line) => plainText(markdownToMdast(line)).trim()),
    Option.filter((text) => text !== ""),
  );
