import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { markdownText } from "../domain/vitest-markdown.ts";

export default defineConfig({
  plugins: [markdownText()],
  resolve: {
    alias: {
      "cloudflare:workers": fileURLToPath(
        new URL("../server/test/cloudflare-workers.stub.ts", import.meta.url).href,
      ),
    },
  },
  test: {
    server: { deps: { inline: ["@cloudflare/workers-oauth-provider"] } },
  },
});
