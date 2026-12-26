import { readdirSync, readFileSync } from "node:fs";

const pagesDirectory = new URL("../src/guide/pages/", import.meta.url);

export const generatedFile = new URL("../src/guide/guide-pages.generated.ts", import.meta.url);

const keyOf = (name: string) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));

export const renderGuidePages = () => {
  const pages = readdirSync(pagesDirectory)
    .filter((file) => file.endsWith(".md"))
    .toSorted()
    .map((file) => {
      const text = readFileSync(new URL(file, pagesDirectory), "utf8");
      return `  ${keyOf(file.slice(0, -".md".length))}: ${JSON.stringify(text)},`;
    });
  return `export const guidePages = {\n${pages.join("\n")}\n} as const;\n`;
};
