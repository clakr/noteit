import { defineConfig } from "vitest/config";
import { markdownText } from "./vitest-markdown.ts";

export default defineConfig({
  plugins: [markdownText()],
});
