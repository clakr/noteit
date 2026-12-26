export const markdownText = () => ({
  name: "markdown-text",
  enforce: "pre" as const,
  transform: (code: string, id: string) =>
    id.endsWith(".md") ? `export default ${JSON.stringify(code)};` : undefined,
});
