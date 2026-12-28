# References on tasks (2026-12-27)

[#117](https://github.com/clakr/noteit/issues/117), PR #137, merged as `clakr/noteit@9000f0e`, deployed to prod on 2026-12-28 from `clakr/noteit@c54398c`. Domain only.

## Built
- **Two logged commands:** `AddReference` records `ReferenceAdded`, and `RemoveReference` records `ReferenceRemoved`. Both cite a source like every other write, and both land in the task's activity log.
- **The record:** a reference sits on its task as `{ referenceId, title, url, body, files, late, removed }`. `referenceId` is a client-chosen UUID, its own branded id like `NoteId`. `TaskContext` returns the task's references in `references`.
- **Rejections:** `ReferenceHasNoContent` for a title with none of `url`, `files` and `body`; `ReferenceAlreadyExists` for an id the task already has, removed ones included; `NoSuchReference`, which lists the task's references, like `NoSuchAttachment`.
- **Files:** a reference's `files` take the same `{ attachmentId, fileName }` as a note's `attachments`, and go through the same checks: the `UploadCheck` middleware (which now reads `files` as well as `attachments`), `NoSuchUpload`, `UploadTooLarge`, `UnsupportedFileType` and `AttachmentAlreadyExists`. An attachment id is unique across the project's notes and references, both ways, and `UploadUrl` checks both. The `AttachmentFiling` policy moves a reference's files out of `pending/` on `ReferenceAdded` and removes them from both keys on `ReferenceRemoved` ([ADR 0006](../adr/0006-attachments-uploaded-to-r2-through-presigned-urls.md)).
- **Guide:** a new `references` topic: when work uses data from a website or a file, add a reference; the body may copy the material's exact words ([ADR 0013](../adr/0013-references-keep-copies-sources-dont.md)); to fix one, remove it and add it again. The `notes`, `catch-up` and `rejections` pages and `UploadUrl`'s description mention references.

## Decided
- No edit command: a reference is fixed by removing it and adding it again.
- References can be added to and removed from completed tasks; both writes are flagged `late`, with `lateOn` as for late notes.
- No project-wide list of references.
- `url` is a non-empty string, not validated as a URL: the repo has no URL pattern (`avatarUrl` in `packages/domain/src/user/profile.ts` is a plain string).
- Stored task state decodes without `references` as an empty list, so existing projects need no migration ([data plan](data-wipe-2026-12-19.md)).

## Judgement calls
- **A removed reference keeps everything but its files:** it stays with `removed: true`, its title, `url` and `body`, and each file marked `deleted: true`, the way a deleted attachment keeps its record. Its id and its files' ids can't be used again.
- **`ReferenceRemoved` carries the removed files' `attachmentIds`,** so the policy can delete them without reading state. A reference without files removes nothing from storage.
- **The web app's activity log** got two plain lines, "Reference added" and "Reference removed", with a bookmark marker, because a web test requires every task event to decode there. Showing references themselves is left to #136.

## Review
- `AttachmentFiling` matches its events with `Match.valueTags`, so tsc fails if an event in `on` has no handler.
- `GLOSSARY.md` (Late note, Attachment, Upload URL), `docs/design.md` and [ADR 0006](../adr/0006-attachments-uploaded-to-r2-through-presigned-urls.md) cover reference files and late reference writes.
- Left as they are:
  - the field name `files`, which matches the glossary's wording for a reference;
  - attachment code staying in `note/`;
  - removing an already-removed reference recording nothing, as `DeleteAttachment` does for a deleted attachment.

## Follow-ups
- [#135](https://github.com/clakr/noteit/issues/135): upload reference files from the CLI.
- [#136](https://github.com/clakr/noteit/issues/136): show references on the task page.
