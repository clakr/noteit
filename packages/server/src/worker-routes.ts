import { AttachmentPathPrefix } from "@noteit/domain/note/attachment-path";
import { BrowserSignInPath, BrowserSignOutPath } from "./auth/browser-sign-in.ts";
import { LocalUploadPath } from "./local-uploads.ts";

export const WebAppDirectory = "packages/web/dist";

export const WorkerFirstRoutes = [
  "/mcp",
  "/mcp/*",
  "/.well-known/*",
  "/authorize",
  "/callback",
  "/token",
  "/register",
  BrowserSignInPath,
  BrowserSignOutPath,
  `${LocalUploadPath}/*`,
  `${AttachmentPathPrefix}*`,
];
