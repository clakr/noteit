import { defineHastPlugin, defineMdastPlugin, markdownToHtml } from "satteri";

// Satteri re-emits raw HTML verbatim unless it is turned into text.
const rawHtmlAsText = defineMdastPlugin({
  name: "raw-html-as-text",
  html(node, ctx) {
    ctx.replaceNode(node, { type: "text", value: node.value });
  },
});

const runsScript = (href: unknown): boolean =>
  typeof href === "string" && URL.parse(href)?.protocol === "javascript:";

const safeLinks = defineHastPlugin({
  name: "safe-links",
  element: {
    filter: ["a"],
    visit(node, ctx) {
      if (runsScript(node.properties.href)) {
        ctx.replaceNode(node, node.children);
        return;
      }
      ctx.setProperty(node, "target", "_blank");
      ctx.setProperty(node, "rel", ["noopener", "noreferrer"]);
    },
  },
});

export const renderMarkdown = (markdown: string): string =>
  markdownToHtml(markdown, {
    features: { frontmatter: false },
    mdastPlugins: [rawHtmlAsText],
    hastPlugins: [safeLinks],
  }).html;
