# CLI: add a reference with files (2026-12-27)

[#118](https://github.com/clakr/noteit/issues/118), PR #138, merged as `clakr/noteit@50a41f0`; the server calls it uses were deployed to prod on 2026-12-28 from `clakr/noteit@c54398c`. CLI only.

## Built
- **`noteit reference`** adds a reference with local files in one step, like `noteit attach` does for notes ([#117](references-2026-12-27.md)). It reads each file's type from its contents and its size on disk, checks every file against the upload rules before uploading any, asks `UploadUrl` for each and PUTs it, then calls `AddReference` with `files: [{ attachmentId, fileName }]`. It never prints the upload URL.
- **Flags:** `--space-id`, `--project-id`, `--task-id`, `--title`, optional `--url` and `--body`, `--file` (at least one, repeatable, must exist), optional `--reference-id` (a random UUID otherwise), `--source-id`, and optional `--from` and `--to`.
- **Output:** `AddReference`'s encoded result, plus `referenceId` and `files`, each `{ attachmentId, fileName, contentType, size }`, the shape of `noteit attach`'s `attachments`.
- **One shared module:** `packages/cli/src/upload-files.ts` holds the rejection, file check, upload and output steps, and the shared flags, for `noteit attach` and `noteit reference`. `noteit attach` behaves as before.
- **Guide and design:** the `references` page and `docs/design.md`'s Files paragraph mention `noteit reference`.

## Judgement calls
- **Shared flags too:** the source flags (`--source-id`, `--from`, `--to`), `--file` and the random-UUID default moved into the shared module along with the steps, so the two commands can't drift apart.
- **Id order:** a generated `referenceId` is drawn before the files' attachment ids.
- **Tests share a harness:** the in-memory storage, fake R2 and API setup moved out of `attach-command.test.ts` into `packages/cli/test/upload-harness.ts`, used by both commands' tests.

## Review
- The command's handler uses `Effect.fn("reference")`, like `attach`. `url` and `body` are spread with named keys, so tsc checks them against `AddReference`.
- `GLOSSARY.md`'s Upload URL names both commands.
- Left as they are: one module for the shared steps and flags, until a third command needs them; each command keeping its own flow, since their writes differ; pairing files with ids after the decode.

## Follow-ups
- [#136](https://github.com/clakr/noteit/issues/136): show references on the task page.
