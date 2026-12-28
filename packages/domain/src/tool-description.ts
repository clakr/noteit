import type { GuideTopic } from "./guide/guide-topic.ts";

export const toolDescription = (
  what: string,
  topic: GuideTopic | null,
  input: Record<string, unknown>,
  options: { readonly takesMarkdown?: boolean } = {},
): string =>
  what +
  (topic === null ? "" : ` Read topic \`${topic}\`.`) +
  (options.takesMarkdown === true ? " Read topic `writing` for readable Markdown." : "") +
  ` Arguments go under "input": ${JSON.stringify({ input })}.` +
  ("spaceId" in input ? " spaceId is your userId, from WhoAmI." : "");
