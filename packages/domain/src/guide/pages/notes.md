# Notes, attachments and FYIs

- A note is Markdown on a task, kept apart from its description and from the activity log. Write one with `AddNote`; `EditNote` replaces its body and the log keeps the previous one. Read a task's notes with `TaskNotes`.
- Notes carry their own timestamps: each has `addedAt` (when it was added) and `editedAt` (when its body was last edited, or `null`), as ISO-8601 UTC date-times, in `TaskNotes` and `TaskContext`. So a body needs no date of its own writing: read topic `writing`.
- For a small change to a note or a task's description, find and replace instead of sending all the text back: `ReplaceInNote` or `ReplaceInDescription`, with `find` (the exact text to change, copied from the current text) and `replace` (its new text, taken as it is; empty removes it). One replacement per call. `find` matches case and must appear exactly once (`NoMatch` if it's missing, `ManyMatches` if it repeats), unless you set `replaceAll: true` to replace every match. The log keeps the previous text, as with `EditNote` and `EditTask`; a replacement that leaves the text as it was changes nothing.
- When a note is out of date, write the current one with `AddNote`, then mark the old one with `ReplaceNote`: `noteId` is the old note and `replacedBy` the new one, on the same task. The old note keeps its body and its place, and shows `replacedBy` in `TaskNotes`, `TaskContext` and `OpenFyis`; a current note has `replacedBy: null`. Replacing it again with the same note changes nothing. A note that is already replaced can't be pointed at another note, and `replacedBy` must be a current note: replace the newest note in the chain instead.
- With the CLI, attach local files with `noteit attach`, and prefer it to the steps below: it does all three in one command, and the presigned URL stays out of your transcript. Give `--space-id`, `--project-id`, `--task-id`, one `--file <path>` per file and `--source-id` (with `--from` and `--to` for a range of chat messages). Then either `--note-id <note id>` to attach the files to an existing note (`AttachFiles`), or `--body "<Markdown>"` to write a new note with them (`AddNote`), with `--new-note-id <new id>` to choose its id (a UUID otherwise). It finds each file's type from its contents and its size on disk, and checks every file before uploading any: a file that is too large or not an image or a PDF fails as `UploadTooLarge` or `UnsupportedFileType` on stderr, like the server's rejection, and nothing is uploaded. On success it prints the write's reply as JSON, with `noteId` and each file's `{ attachmentId, fileName, contentType, size }`.
- To attach a file (an image or a PDF, at most 25 MB) over MCP, or without `noteit attach`:
  1. Call `UploadUrl` with a new `attachmentId`, the file's `contentType` (`image/png`, `image/jpeg`, `image/gif`, `image/webp` or `application/pdf`) and its `size` in bytes.
  2. PUT the file's bytes to the `url` it answers, with exactly the `headers` it gives, before `expiresAt` (15 minutes). With curl: `curl -X PUT -H "content-type: image/png" --data-binary @shot.png "<url>"`. curl sets `content-length` itself; the file must be exactly `size` bytes.
  3. Attach it under the same `attachmentId`: in `attachments` of `AddNote`, or with `AttachFiles` on an existing note. A reference takes uploaded files the same way, in `files` of `AddReference` (read topic `references`). Several files can go on one note. An expired URL can't be used: ask for a new one. Attach soon after uploading: an upload not attached within a day is deleted, and so is one an attach refuses for its size or type.
- `DeleteAttachment` removes the file. The note keeps the attachment, with `deleted: true`. Its `attachmentId` can't be used again.
- An FYI is a note for one or more people in your directory (`AddFyi`, with `to`), open until you resolve it with `ResolveFyi` once they've been told. Say how in `reason`, such as `"Told them on a call"`. `OpenFyis` lists a person's open FYIs across your projects: use it before you talk to them.
- A completed task still takes notes, note edits (`EditNote`, `ReplaceInNote`), note replacements (`ReplaceNote`), attachments, FYI resolutions, incoming relations, revisit dates (`SetRevisit`), references and their removal (`AddReference`, `RemoveReference`), label removals (`RemoveLabel`), wait clears (`ClearWaitingOn`) and to ask clears (`ClearToAsk`). Each is a **late note**: its event has `late: true`, as does its entry in that task's activity log, and a note written after completion shows `late: true` in `TaskNotes` and `OpenFyis`.

```sh
noteit attach --space-id <your userId> --project-id <project id> --task-id <task id> --file shot.png --file quote.pdf --body "Hero copy updated on the live site" --source-id <source id>
noteit attach --space-id <your userId> --project-id <project id> --task-id <task id> --file shot.png --note-id <note id> --source-id <source id>
noteit api upload-url --project-id <project id> --attachment-id <new id> --content-type image/png --size 48213
curl -X PUT -H "content-type: image/png" --data-binary @shot.png "<url from upload-url>"
noteit api add-note --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<task id>","noteId":"<new id>","body":"Hero copy updated on the live site","attachments":[{"attachmentId":"<same id>","fileName":"shot.png"}],"source":{"sourceId":"<source id>"}}}'
noteit api add-fyi --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<task id>","noteId":"<new id>","body":"The hero copy is final","to":["<person id>"],"source":{"sourceId":"<source id>"}}}'
noteit api resolve-fyi --space-id <your userId> --project-id <project id> --task-id <task id> --note-id <note id> --reason "Told them on a call" --source '{"sourceId":"<source id>"}'
```

## Calls

### Commands

- `AddNote` (`taskId`, `noteId`, `body`): write a note.
- `EditNote` (`taskId`, `noteId`, `body`): replace its body.
- `ReplaceInNote` (`taskId`, `noteId`, `find`, `replace`): find and replace in it. A note can't be left empty.
- `ReplaceInDescription` (`taskId`, `find`, `replace`): the same in a description.
- `ReplaceNote` (`taskId`, `noteId`, `replacedBy`): mark it replaced.
- `AttachFiles` (`taskId`, `noteId`, `attachments`): attach uploads to it.
- `DeleteAttachment` (`taskId`, `noteId`, `attachmentId`): delete a file.
- `AddFyi` (`taskId`, `noteId`, `body`, `to`): write an FYI.
- `ResolveFyi` (`taskId`, `noteId`): resolve it.

### Queries

- `UploadUrl` (`attachmentId`, `contentType`, `size`): a URL to upload a file. It answers `{ attachmentId, url, method, headers, expiresAt }`.
- `TaskNotes` (`taskId`): a task's notes.
- `OpenFyis` (`personId`): a person's open FYIs. It answers `{ personId, name, fyis }`, each `{ projectId, taskId, taskTitle, taskStatus, noteId, body, to, late, replacedBy }`.
