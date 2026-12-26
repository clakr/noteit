# Guide pages, UUID ids, reads by id, one-level URLs and slugs (2026-12-26)

Four tickets shipped in one deploy on 2026-12-26:
- [#102](https://github.com/clakr/noteit/issues/102): PR #107, merged as `clakr/noteit@fc30b9d`.
- [#103](https://github.com/clakr/noteit/issues/103): PR #108, merged as `clakr/noteit@a87ac95`.
- [#104](https://github.com/clakr/noteit/issues/104): PR #109, merged as `clakr/noteit@50c48bd`.
- [#105](https://github.com/clakr/noteit/issues/105): PR #110, merged as `clakr/noteit@0d5a88c`.

This page records what the owner settled and what came up along the way.

## #102: guide pages as Markdown
- **Source of truth:** guide pages are `.md` files in `packages/domain/src/guide/pages/`.
- **Generated file:** `pnpm run guide:build` writes the committed `guide-pages.generated.ts`, and a test fails if the two drift.
- **Size limits:** the index is capped at 10,000 characters and each page at 12,000.

## #103: UUID ids and a task index
- **One id schema:** the seven id kinds share a `Uuid` schema. A bad id fails decoding with "Send a UUID".
- **Task index:** each space has one `TaskIndex` aggregate. `CreateTask` is the `CreatingTask` decision, which writes to both the project and the index. A taskId already used in the space is rejected with `TaskAlreadyExists` ([ADR 0012](../adr/0012-uuid-ids-and-a-task-index-per-space.md)).
- **Accepted gap:** no test catches a missing `layerWebCrypto` in the Worker.

## #104: reads by id alone
- **Narrowed:** writes keep `spaceId` and `projectId`. Alchemy Domain picks a command's aggregate with a pure `keyOf(command)`, which can't read the task index or the signed-in user. ADR 0012's Consequences record this, and the narrowing is explained on the issue.
- **Task reads:** `TaskNotes`, `TaskContext` and `TaskActivityLog` take `taskId` alone. Another user's task answers `NoSuchTask`, the same as a missing one.
- **Project reads** take only `projectId`. **Space reads** use the actor's own space. No read raises `NoAccess` any more.
- **Accepted break:** old fields are ignored over MCP and `--json`. `ListProjects`, `ListPeople` and `ListSources` now take no input, so sending them `spaceId` fails, and old CLI flags such as `--space-id` fail on reads.
- **Attachment route:** it returns 404 unless the path's space and project are the task's own. The project check came from review: without it, a path naming another project in the same space could serve that project's file.
- **Tests:** a guide test checks that every write takes `spaceId` and no read does. The contract test builds its list of reads from the Api.

## #105: one-level web URLs
- **New URLs:** projects open at `/projects/<id>` and tasks at `/tasks/<id>`. Old `/spaces/...` URLs show the not-found page, with no redirects.
- **Task page:** the breadcrumb and attachment links take the project from `TaskContext`, and the space from the signed-in user.
- **Web cache:** query keys hold ids only. Signing out reloads the page, so no cache is shared between users.
- **Copy menu:** added before merging, at the owner's request. The Copy task button became a menu:
  - "For an agent" copies the text with the project and task ids.
  - "In Markdown" copies `[title](<origin>/tasks/<id>)`, escaping `\`, `[` and `]` in the title.
- **ADR 0004:** its Consequences now say commands need `spaceId` and reads use the signed-in user's space.

## Deploy
- **Plan:** `pnpm run plan` showed two updates and no replacements, and the deploy succeeded.
- **Backfill:** right after the deploy, `IndexProjectTasks` ran on prod's one project, citing a new session source. It ran twice, which is harmless because tasks already indexed are skipped. An older task then read by `taskId` alone.
- **Checks:** all assets were served with the right type, and `/tasks/<id>` loaded.
- **Removed:** PR #112 (`clakr/noteit@f75a589`) removed `IndexProjectTasks`, its guide mentions and its test, and ADR 0012 now records the backfill as done. Its deploy was one update; assets were fine and `TaskContext` still read the older task by id.

## #106: slugs in URLs (second deploy)
[#106](https://github.com/clakr/noteit/issues/106) shipped later the same day as PR #111, merged as `clakr/noteit@59da5ab`.
- **URLs:** `/projects/<id>/<slug>` and `/tasks/<id>/<slug>`, one route each through TanStack's optional `{-$slug}` param. The slug is only for show; pages load by id.
- **Slug rule** (owner's choices, in `packages/web/src/slug.ts`): lowercase ASCII with accents stripped, plus a small table for letters Unicode doesn't decompose (ß→ss, ø→o, æ→ae, œ→oe, ł→l, đ→d, þ→th). Each run of other characters becomes one dash, and dashes are trimmed from the ends. At most 60 characters, cut at a dash. A title that leaves nothing, such as an all-Japanese one, keeps the bare `/tasks/<id>`.
- **Stale slugs:** a stale or missing slug, including after a rename while the page is open, is replaced with no new history entry (`useReplaceStaleSlug`).
- **Links:** every app link goes through `projectLink` and `taskLink`, built with `linkOptions`.
- **Copy menu:** unchanged. The Markdown link stays `/tasks/<id>`, without a slug.
- **Review:** the owner declined doing the redirect in a route loader, because the page would wait for data instead of showing the skeleton.
- **Deploy:** the plan showed one update. Assets were served correctly, and `/tasks/<id>`, a stale slug and `/projects/<id>` all loaded.

## No writing dates in task text
PR [#122](https://github.com/clakr/noteit/pull/122), merged as `clakr/noteit@59f54ff`, came out of grilling item 8. It had no issue.
- **Rule:** agents never write the date they wrote or edited a text into a note, a task's title or description, or an outcome, such as "Update 2027-06-01:". For an update, they add a note. Dates about other things, such as a deadline or a meeting day, still belong in the text. The rule is in `tasks.md`, `notes.md` and `docs/design.md`.
- **Guide only:** a check can't tell a writing date from a date about something else, so nothing rejects these. `TaskContext` gets no `createdAt`, because the Created entry in the activity log already holds that time. Existing prod text was left as it is.
- **Deploy:** the plan showed one update. Assets were served correctly, and the prod guide serves the new wording.

## #113: siblings in TaskContext
[#113](https://github.com/clakr/noteit/issues/113) shipped as PR #124, merged as `clakr/noteit@dc8a183`. It came out of grilling item 1.
- **Field:** `TaskContext` returns `siblings`: the other subtasks of the task's parent, as `TaskSummary` items in creation order. A top-level task gets `[]`, so the list is never the whole section.
- **Docs:** the tool description, the catch-up guide page and `docs/design.md` mention it. Showing siblings on the task page is #64.
- **Review:** the owner left the three Standards judgement calls (test helper parameters, a repeated filter check, creation order missing from the tool description) as they were.
- **Deploy:** the plan showed one update, and assets were served correctly.
