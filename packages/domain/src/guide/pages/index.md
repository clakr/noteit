# Using noteit

The index of noteit's guide, as `Guide` answers it over MCP, the CLI and HTTP.

Every reply over MCP starts with `guideVersion`, this guide's version. Remember the one you last read. If a reply shows a different one, read topic `changes` before your next write. If you don't have one, read the guide. In scripts, always return `guideVersion`.

noteit holds a user's projects, people and sources. A project has sections (for categorising, never for status), labels and tasks. A task can have a parent task, at any depth, and sits in at most one section of its project; a subtask's section is independent of its parent's. People, such as clients, live in the user's people directory, apart from projects; tasks refer to them by id. Sources, where writes come from (such as a WhatsApp chat or a meeting), also belong to the user's space. Terms are defined in noteit's `GLOSSARY.md`.

## Arguments nest under `input`

Every call takes its arguments in an `input` object, never at the top level.

- **MCP:** call the tool with `{ "input": { ... } }`. Tools are named `AgentApi_<Call>_send` for commands and `AgentApi_<Call>_ask` for queries, such as `AgentApi_CreateTask_send`.
- **CLI:** each call is a kebab-case subcommand of `noteit api`. Give arguments as flags (`--space-id`, `--task-id`) or one JSON object, also under `input`: `--json '{"input":{ ... }}'`. `noteit attach`, which uploads and attaches local files in one step, takes flags only: read topic `notes`.
- A call with no arguments still needs the empty `input`, such as `noteit api who-am-i --json '{"input":{}}'`.

```sh
noteit login --url <server url>  # once per machine; opens the browser
noteit api guide --json '{"input":{}}' | jq -r .guide
noteit api guide --topic sources | jq -r .guide
noteit api create-task --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<new id>","title":"Homepage copy","source":{"sourceId":"<source id>"}}}'
noteit api create-task --space-id <your userId> --project-id <project id> --task-id <new id> --title "Homepage copy" --source '{"sourceId":"<source id>"}'
```

The CLI prints the reply as JSON on stdout, or a rejection as JSON on stderr with exit code 1.

## Start here

1. Call `WhoAmI`. Its `userId` is your space's id: pass it as `spaceId` to every write. You can only use your own space. Its `profile`, when there is one, has the user's display name, to address them by: `{ name, handle, email, avatarUrl }`, copied from your login provider at each sign-in. `handle` is their username there, `email` their public email, `null` when private; `avatarUrl` is `null` with no image. A user who last signed in before profiles existed has none; one before handles and emails, a profile without them.
2. Create this harness session's source with `CreateSource`, unless `ListSources` has it: kind `session` when the user tells you what to do, `agent` when you act on your own. Every write cites a source: see "Say why".
3. Call `ListProjects` to find a request's project, or `CreateProject` to start one.
4. Call `ProjectOutline` to see its sections, labels and tasks, with their ids. Send `leaveOutCompleted: true` unless you need completed tasks.
5. Before working on a task, call `TaskContext` on it to catch up in one read: read topic `catch-up`.

## Ids and retries

You choose the id of everything you create: `projectId`, `sectionId`, `labelId`, `taskId`, `personId`, `sourceId`, `noteId`, `attachmentId`. Each must be a UUID, such as a fresh UUID v4, in upper or lower case. Except on a task read, any other id fails with "Send a UUID" and changes nothing. To find ids later, call `ProjectOutline`, `ListPeople`, `FindPeople` or `ListSources`.

A read uses your own space. A task read (`TaskContext`, `TaskNotes`, `TaskActivityLog`) takes `taskId` alone, in full or as a short task id: its first 8 characters, such as `1a2b3c4d`, in either case. If several tasks match, `ManyTasksMatch` lists their full ids: send one. Sending `spaceId` to a read with no input, such as `ListProjects`, fails.

To retry a create safely, resend the same id and `commandId` (`--command-id`, or `commandId` next to `input` over MCP). That is the same write, never a duplicate. A new `commandId` with an id that already exists is rejected (`ProjectAlreadyExists`, `SectionAlreadyExists`, `LabelAlreadyExists`, `TaskAlreadyExists`, `PersonAlreadyExists`, `SourceAlreadyExists`, `NoteAlreadyExists`).

## Say why: reason, source and session

Every write (every call but a query) takes these fields in `input`, which land in the activity log:

- `source`: required. Where the write came from, as `{ "sourceId": "<source id>" }`. Read topic `sources` for which one to cite.
- `reason`: optional. Why you're making the write, when it isn't obvious from the change.
- `session`: optional. Your session reference, `{ "harness": "<harness name>", "sessionId": "<session id>", "parentSessionId": "<parent session id>" }`. It says who made the write; `source` says where it came from. `parentSessionId` is optional: as a subagent, send the id of the session that started you.

A write with no `session` gets one filled: from the CLI inside OpenCode (`{ "harness": "opencode", "sessionId": "<OpenCode session id>" }`), else from the `harness` and `sessionId` of a cited `session` or `agent` source. Other kinds fill nothing; `parentSessionId` is never filled. A `session` you send, with `--session`, in `--json` or over MCP, replaces it whole, so a subagent sends its whole session, with `parentSessionId`.

`source` is optional only on the six source calls under "Topics", so you can create your first source. A write with no source, or with one not in your space (`NoSuchSource`), is refused, even when it would change nothing. You can cite a source as soon as `CreateSource` answers.

Cite the source the instruction came from:

- A task you made from chat messages cites the chat, with `from` and `to`: the first and last message it came from, as ISO-8601 UTC date-times, such as `{ "sourceId": "<chat id>", "from": "2027-06-02T10:15:00Z", "to": "2027-06-02T10:40:00Z" }`. Cite only the messages it came from, not the whole read. Send both or neither; for one message they may be equal. Only a `whatsapp` source takes them.
- A write from a meeting or something the user relayed cites that `meeting` or `relayed` source.
- A write the user asked for in this session cites your `session` source; one you decided on yourself, your `agent` source.

```sh
noteit api start-task --space-id <your userId> --project-id <project id> --task-id <task id> \
  --source '{"sourceId":"<your session source id>"}' \
  --reason "Unblocked by the design review" --session '{"harness":"<harness name>","sessionId":"<session id>"}'
```

The activity log, `GetSource` and `GetProjectReads` show each `source` with its name and kind now:

- `{ "_tag": "Cited", sourceId, name, kind, from?, to? }` for a cited source. After `ChangeSourceKind`, older writes show the new kind too.
- `{ "_tag": "Missing", sourceId, from?, to? }` for a rejected write citing a source not in your space.
- `{ "_tag": "Relayed", text }` for a write from before sources, with its origin as free text.

## Topics

Call `Guide` with a `topic` to read its page: `{ "input": { "topic": "sources" } }`.

Every write takes `spaceId` and no read does, project reads and writes about a project take `projectId`, and writes take `source` (see "Say why"), optional only on `CreateSource`, `LinkSourceToProject`, `UnlinkSourceFromProject`, `LinkSourceToPerson`, `UnlinkSourceFromPerson` and `ChangeSourceKind`. Each topic's page lists its calls with their other required fields.

- `projects`: before creating or renaming a project or section, or finding a project and its tasks. Calls: `CreateProject`, `RenameProject`, `CreateSection`, `RenameSection`, `ReorderSections`, `ListProjects`, `ProjectOutline`.
- `tasks`: before creating or changing a task, its status, priority or revisit date, or working with subtasks. Calls: `CreateTask`, `EditTask`, `MoveTask`, `StartTask`, `StopTask`, `CompleteTask`, `ReopenTask`, `SetRevisit`, `SetTaskPriority`, `RevisitsDue`, `UntriagedTasks`.
- `labels`: before labelling a task or defining labels. Calls: `CreateLabel`, `EditLabel`, `RetireLabel`, `RestoreLabel`, `AddLabel`, `RemoveLabel`.
- `people`: before adding a person, or noting a wait on them or a question to ask them. Calls: `CreatePerson`, `SetRequestedBy`, `AddWaitingOn`, `ClearWaitingOn`, `AddToAsk`, `ClearToAsk`, `ListPeople`, `FindPeople`, `WaitingByPerson`.
- `sources`: before creating a source, intake from a chat, or logging a read. Calls: `CreateSource`, `LinkSourceToProject`, `UnlinkSourceFromProject`, `LinkSourceToPerson`, `UnlinkSourceFromPerson`, `ChangeSourceKind`, `LogRead`, `ListSources`, `GetSource`, `GetProjectReads`.
- `relations`: before working with blockers, follow-ups or related tasks, or picking what can move. Calls: `AddBlocker`, `RemoveBlocker`, `AddFollowUpOf`, `RemoveFollowUpOf`, `AddRelatesTo`, `RemoveRelatesTo`, `ReadyTasks`, `BlockedTasks`.
- `notes`: before writing or changing notes, attaching files, sending FYIs, or changing a description in place. Calls: `AddNote`, `EditNote`, `ReplaceInNote`, `ReplaceInDescription`, `ReplaceNote`, `AttachFiles`, `DeleteAttachment`, `AddFyi`, `ResolveFyi`, `UploadUrl`, `TaskNotes`, `OpenFyis`.
- `references`: before recording material a task's work used, such as a website or a file. Calls: `AddReference`, `RemoveReference`.
- `catch-up`: before working on a task, to read what `TaskContext` answers. Calls: `TaskContext`.
- `activity`: before reading a task's activity log, or what happened on a day. Calls: `TaskActivityLog`, `Day`, `ActiveDays`.
- `writing`: before your first write that carries Markdown, for how to keep it readable.
- `conventions`: before your first write.
- `rejections`: after a call is rejected, for what it means and how to fix it.
- `changes`: when a reply shows a different `guideVersion`, for what changed.
