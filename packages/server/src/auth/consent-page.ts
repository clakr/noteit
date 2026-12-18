import type { ConsentDescription } from "@cloudflare/workers-oauth-provider";
import type { LoginProvider } from "./login-provider.ts";

const escape = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const page = (title: string, body: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<style>
body { font: 16px/1.5 system-ui, sans-serif; max-width: 32rem; margin: 4rem auto; padding: 0 1rem; }
button { font: inherit; padding: 0.5rem 1rem; margin: 0.25rem 0.5rem 0.25rem 0; cursor: pointer; }
.warning { color: #8a4b00; }
</style>
</head>
<body>
${body}
</body>
</html>`;

/** Ask the user whether this client may act for them, then which login provider to sign in with. */
export const consentPage = (options: {
  readonly description: ConsentDescription;
  readonly handle: string;
  readonly providers: ReadonlyArray<LoginProvider>;
}) => {
  const { description, handle, providers } = options;
  const loopback = description.redirectIsLoopback
    ? `<p class="warning">It sends you back to an app on this computer. Only continue if you started this sign-in yourself.</p>`
    : "";
  const buttons = providers
    .map(
      (provider) =>
        `<button type="submit" name="provider" value="${escape(provider.id)}">Continue with ${escape(provider.name)}</button>`,
    )
    .join("\n");
  return page(
    "Sign in to noteit",
    `<h1>Sign in to noteit</h1>
<p><strong>${escape(description.clientName)}</strong> wants to read and change the projects in your noteit space.</p>
<p>After you sign in, you go back to <strong>${escape(description.redirectHost)}</strong>.</p>
${loopback}
<p>New to noteit? Signing in creates your account.</p>
<form method="post" action="/authorize">
<input type="hidden" name="handle" value="${escape(handle)}">
${buttons}
<button type="submit" name="provider" value="">Deny</button>
</form>`,
  );
};

export const errorPage = (message: string) =>
  page("Sign-in failed", `<h1>Sign-in failed</h1>\n<p>${escape(message)}</p>`);
