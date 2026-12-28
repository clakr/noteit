export const toolDescription = (
  what: string,
  input: Record<string, unknown>,
  options: { readonly takesMarkdown?: boolean } = {},
): string =>
  what +
  (options.takesMarkdown === true ? " Read topic `writing` for readable Markdown." : "") +
  ` Arguments go under "input": ${JSON.stringify({ input })}.` +
  ("spaceId" in input ? " spaceId is your userId, from WhoAmI." : "");
