export const toolDescription = (what: string, input: Record<string, unknown>): string =>
  `${what} Arguments go under "input": ${JSON.stringify({ input })}.` +
  ("spaceId" in input ? " spaceId is your userId, from WhoAmI." : "");
