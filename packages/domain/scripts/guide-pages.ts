import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

const pagesDirectory = new URL("../src/guide/pages/", import.meta.url);

export const generatedFile = new URL("../src/guide/guide-pages.generated.ts", import.meta.url);

const keyOf = (name: string) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));

export const readGuidePages = (): Record<string, string> =>
  Object.fromEntries(
    readdirSync(pagesDirectory)
      .filter((file) => file.endsWith(".md"))
      .toSorted()
      .map((file) => [
        file.slice(0, -".md".length),
        readFileSync(new URL(file, pagesDirectory), "utf8"),
      ]),
  );

export const guideVersionOf = (pages: Readonly<Record<string, string>>) => {
  const versioned = Object.entries(pages).filter(([name]) => name !== "changes");
  return createHash("sha256").update(JSON.stringify(versioned)).digest("hex").slice(0, 8);
};

export const renderGuidePages = (pages: Readonly<Record<string, string>>) => {
  const entries = Object.entries(pages).map(
    ([name, text]) => `  ${keyOf(name)}: ${JSON.stringify(text)},`,
  );
  return (
    `export const guideVersion = ${JSON.stringify(guideVersionOf(pages))};\n\n` +
    `export const guidePages = {\n${entries.join("\n")}\n} as const;\n`
  );
};
