# References

- A reference records material a task's work drew on, such as a brand's website or a file it was sent, so where its data came from can be traced and the material reused. When work uses data from a website or a file, add a reference to the task with `AddReference`. A reference isn't a source: a source says where a write came from (see "Say why" on the index), a reference what the work used.
- A reference has a `title` and at least one of `url`, `files` and `body`; with none of them it is refused with `ReferenceHasNoContent`. `body` is Markdown and may copy the material's exact words, such as a page's copy or a file's figures: websites change, so the copy is the lasting record. Copy only material that is public or was handed over to work from, never a private chat or meeting.
- `files` are uploaded the way a note's attachments are (read topic `notes`): ask `UploadUrl` for a URL, PUT the file to it, then send `[{ "attachmentId": "<same id>", "fileName": "<name>" }]` as `files`. The same rules apply: images and PDFs of at most 25 MB, and an `attachmentId` used only once in the project, across notes and references.
- With the CLI, add a reference with local files in one step with `noteit reference`, and prefer it to the steps above: it checks every file against those rules before uploading any, uploads them, calls `AddReference`, and keeps the presigned URL out of your transcript. Give `--space-id`, `--project-id`, `--task-id`, `--title`, optionally `--url` and `--body`, one `--file <path>` per file and `--source-id` (with `--from` and `--to` for a range of chat messages), and `--reference-id <new id>` to choose its id (a UUID otherwise). It prints the write's reply as JSON, with `referenceId` and each file's `{ attachmentId, fileName, contentType, size }`. A reference without files goes through `noteit api add-reference`.
- A reference can't be edited. To fix one, remove it with `RemoveReference` and add it again under a new `referenceId`. Removing a reference deletes its files; the task keeps it, with `removed: true` and each file `deleted: true`, and its `referenceId` and attachment ids can't be used again.
- `TaskContext` lists the task's references in `references`, each `{ referenceId, title, url, body, files, late, removed }`, with `null` for a missing `url` or `body`.
- A completed task still takes references and their removal. Each such write is flagged as a late note's is: its event has `late: true`, as does its entry in the task's activity log, and a reference added after completion shows `late: true`.

```sh
noteit api add-reference --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<task id>","referenceId":"<new id>","title":"Brand website: about page","url":"<page url>","body":"<the page'"'"'s words, copied>","source":{"sourceId":"<source id>"}}}'
noteit api remove-reference --space-id <your userId> --project-id <project id> --task-id <task id> --reference-id <reference id> --reason "Copied the wrong page" --source '{"sourceId":"<source id>"}'
```

## Calls

### Commands

- `AddReference` (`taskId`, `referenceId`, `title`): add a reference.
- `RemoveReference` (`taskId`, `referenceId`): remove it and delete its files.
