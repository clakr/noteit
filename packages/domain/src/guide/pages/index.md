# Using noteit

This is the index of noteit's guide for agents, as the `Guide` call answers it over MCP, the CLI and HTTP. Each topic below has its own page.

noteit holds a user's projects, people and sources. A project has sections (for categorising, never for status) and tasks. A task can have a parent task, at any depth, and sits in at most one section of its project; a subtask's section is independent of its parent's. People (such as clients and collaborators) live in the user's people directory, apart from projects, and tasks refer to them by id. Sources, where writes come from (such as one WhatsApp chat or one meeting), also belong to the user's space. The words used here are defined in noteit's `GLOSSARY.md`.

## Arguments nest under `input`

Every call takes its arguments inside an `input` object, never at the top level.

- **MCP:** call the tool with `{ "input": { ... } }`. Tools are named `AgentApi_<Call>_send` for commands and `AgentApi_<Call>_ask` for queries, such as `AgentApi_CreateTask_send` and `AgentApi_ListProjects_ask`.
- **CLI:** each call is a kebab-case subcommand of `noteit api`. Give the arguments as flags (`--space-id`, `--task-id`) or as one JSON object, nested under `input` the same way: `--json '{"input":{ ... }}'`. `noteit attach`, which uploads local files and attaches them in one step, takes flags only: read topic `notes`.
- A call with no arguments still needs the empty `input`. With the CLI, `who-am-i` only works as `noteit api who-am-i --json '{"input":{}}'`.

```sh
noteit login --url <server url>                 # once per machine; opens the browser
noteit api guide --json '{"input":{}}' | jq -r .guide
noteit api guide --topic sources | jq -r .guide
noteit api who-am-i --json '{"input":{}}'
noteit api create-task --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<new id>","title":"Write the homepage copy","source":{"sourceId":"<source id>"}}}'
noteit api create-task --space-id <your userId> --project-id <project id> --task-id <new id> --title "Write the homepage copy" --source '{"sourceId":"<source id>"}'
```

The CLI prints the reply as JSON on stdout. A rejection is printed as JSON on stderr, and the command exits with code 1.

## Start here

1. Call `WhoAmI`. Its `userId` is your space's id: pass it as `spaceId` to every other call. You can only use your own space. Its `profile`, when there is one, has the user's display name, to address them by: `{ name, handle, email, avatarUrl }`, copied from your login provider each time you sign in. `handle` is the user's username there. `email` is their public email there, `null` when they keep it private. `avatarUrl` is `null` when the login provider gave no image. A user who hasn't signed in since profiles were added has none, and one who hasn't signed in since handles and emails were added has a profile without them.
2. Create the source for this harness session with `CreateSource`, unless `ListSources` already has it: kind `session` when the owner tells you what to do, `agent` when you act on your own. Every write cites a source: see "Say why: reason, source and session".
3. Call `ListProjects` to find the project a request belongs to, or `CreateProject` to start one.
4. Call `ProjectOutline` to see the project's sections and tasks, with their ids.
5. Before working on a task, call `TaskContext` on it to catch up in one read: read topic `catch-up`.

## Ids and retries

You choose the id of everything you create: `projectId`, `sectionId`, `taskId`, `personId`, `sourceId`, `noteId`, `attachmentId`. Use a fresh unique value, such as a UUID. To find ids later, call `ProjectOutline`, `ListPeople` and `FindPeople` for people, or `ListSources` for sources.

To retry a create safely, resend the same `commandId` (the `--command-id` flag, or `commandId` next to `input` over MCP) and the same id. The retry is then the same write, never a duplicate. A new `commandId` with an id that already exists is rejected (`ProjectAlreadyExists`, `SectionAlreadyExists`, `TaskAlreadyExists`, `PersonAlreadyExists`, `SourceAlreadyExists`, `NoteAlreadyExists`).

## Say why: reason, source and session

Every write (each call except `Guide`, `WhoAmI` and the queries) takes these fields in `input`, which land in the activity log with the write:

- `source`: required. The source the write came from, as `{ "sourceId": "<source id>" }`. Read topic `sources` for which one to cite.
- `reason`: optional. Why you're making the write, when it isn't obvious from the change itself.
- `session`: optional. Your session reference, `{ "harness": "<harness name>", "sessionId": "<session id>", "parentSessionId": "<parent session id>" }`. It says who made the write; `source` says where it came from. `parentSessionId` is optional: send it when you are a subagent, with the session id of the session that started you.

A write with no `session` gets one filled: from the CLI inside OpenCode (`{ "harness": "opencode", "sessionId": "<OpenCode session id>" }`), else from the `harness` and `sessionId` of a cited `session` or `agent` source. Other kinds fill nothing; `parentSessionId` is never filled. A `session` you send, with `--session`, in `--json` or over MCP, replaces it whole, so a subagent sends its own session with `parentSessionId` instead of adding to it.

`source` is optional only on the six source calls named under "Calls", so you can create your first source. A write without a source is refused, and so is one citing a source that isn't in your space (`NoSuchSource`), even when the write would change nothing. You can cite a source as soon as `CreateSource` answers.

Cite the source the instruction came from:

- A task you made from chat messages cites the chat, with `from` and `to`: the first and last message it came from, as ISO-8601 UTC date-times, such as `{ "sourceId": "<chat id>", "from": "2027-06-02T10:15:00Z", "to": "2027-06-02T10:40:00Z" }`. Cite only the messages the task came from, not the whole read. Send both or neither, and `to` may equal `from` for one message. Only a `whatsapp` source takes `from` and `to`.
- A write from a meeting, or from something the owner relayed, cites that `meeting` or `relayed` source.
- A write the owner asked for in this session cites your `session` source. A write you decided on yourself cites your `agent` source.

```sh
noteit api start-task --space-id <your userId> --project-id <project id> --task-id <task id> \
  --source '{"sourceId":"<your session source id>"}' \
  --reason "Unblocked by the design review" --session '{"harness":"<harness name>","sessionId":"<session id>"}'
```

The activity log, `GetSource` and `GetProjectReads` show each `source` with the source's name and kind now:

- `{ "_tag": "Cited", sourceId, name, kind, from?, to? }` for a cited source. After `ChangeSourceKind`, older writes show the new kind too.
- `{ "_tag": "Missing", sourceId, from?, to? }` for a rejected write that cited a source not in your space.
- `{ "_tag": "Relayed", text }` for a write from before sources, which gave where it came from as free text.

## Topics

Call `Guide` with a `topic` to read its page: `{ "input": { "topic": "sources" } }`, or `noteit api guide --topic sources`.

- `people`: before adding a person, or marking a task as waiting on someone.
- `sources`: before creating a source, before intake from a chat, or before logging a read.
- `relations`: before working with subtasks, blockers, follow-ups or related tasks, or picking what can move.
- `notes`: before writing or changing notes, attaching files, sending FYIs, or changing a description in place.
- `catch-up`: before working on a task, to read what `TaskContext` answers.
- `activity`: before reading a task's activity log.
- `rejections`: after a call is rejected, for what each rejection means and how to fix the call.

## Calls

Send a command as `AgentApi_<Call>_send` and a query as `AgentApi_<Call>_ask`. Every call but `Guide` and `WhoAmI` takes `spaceId`, calls about a project take `projectId`, and writes take `source` (see "Say why"), optional only on `CreateSource`, `LinkSourceToProject`, `UnlinkSourceFromProject`, `LinkSourceToPerson`, `UnlinkSourceFromPerson` and `ChangeSourceKind`. Each line names a call's other required fields.

There is no `RenameTask`, `UpdateTask`, `GetTask` or `ListTasks`: rename or update a task with `EditTask`, get one with `TaskContext`, and list them with `ProjectOutline`.

### Commands

- `CreateProject` (`name`): create a project.
- `RenameProject` (`name`): rename it.
- `CreateSection` (`sectionId`, `name`): add a section.
- `RenameSection` (`sectionId`, `name`): rename it.
- `ReorderSections` (`sectionIds`): reorder the sections.
- `CreateTask` (`taskId`, `title`): create a task or subtask.
- `EditTask` (`taskId`): change its title or description.
- `MoveTask` (`taskId`): change its section or parent.
- `StartTask` (`taskId`): start it.
- `StopTask` (`taskId`, `reason`): stop one started by mistake.
- `CompleteTask` (`taskId`): complete it.
- `ReopenTask` (`taskId`): reopen it.
- `SetRevisit` (`taskId`, `revisitOn`): when to check it again.
- `SetTaskPriority` (`taskId`, `level`): set its priority.

People (read topic `people`):

- `CreatePerson` (`personId`, `name`): add a person.
- `SetRequestedBy` (`taskId`, `requestedBy`): who a task is for.
- `AddWaitingOn` (`taskId`, `on`): mark a task as waiting.
- `ClearWaitingOn` (`taskId`, `on`): remove a wait.

Sources (read topic `sources`):

- `CreateSource` (`sourceId`, `name`, `kind`): add a source.
- `LinkSourceToProject` (`sourceId`): link it to a project.
- `UnlinkSourceFromProject` (`sourceId`): unlink it.
- `LinkSourceToPerson` (`sourceId`, `personId`): link it to a person.
- `UnlinkSourceFromPerson` (`sourceId`, `personId`): unlink them.
- `ChangeSourceKind` (`sourceId`, `kind`): reclassify it.
- `LogRead` (`sourceId`, `from`, `to`): log a read of a chat.

Relations (read topic `relations`):

- `AddBlocker` (`taskId`, `blockerId`): one task blocks another.
- `RemoveBlocker` (`taskId`, `blockerId`): remove it.
- `AddFollowUpOf` (`taskId`, `of`, `kind`): a task follows up another.
- `RemoveFollowUpOf` (`taskId`, `of`): remove it.
- `AddRelatesTo` (`taskId`, `related`): link two tasks for context.
- `RemoveRelatesTo` (`taskId`, `related`): remove it.

Notes (read topic `notes`):

- `AddNote` (`taskId`, `noteId`, `body`): write a note.
- `EditNote` (`taskId`, `noteId`, `body`): replace its body.
- `ReplaceInNote` (`taskId`, `noteId`, `find`, `replace`): find and replace in it.
- `ReplaceInDescription` (`taskId`, `find`, `replace`): the same in a description.
- `ReplaceNote` (`taskId`, `noteId`, `replacedBy`): mark it replaced.
- `AttachFiles` (`taskId`, `noteId`, `attachments`): attach uploads to it.
- `DeleteAttachment` (`taskId`, `noteId`, `attachmentId`): delete a file.
- `AddFyi` (`taskId`, `noteId`, `body`, `to`): write an FYI.
- `ResolveFyi` (`taskId`, `noteId`): resolve it.

### Queries

- `Guide`: this index, or a topic.
- `WhoAmI`: your userId and profile.
- `ListProjects`: your projects.
- `ProjectOutline`: sections and tasks, with ids.
- `RevisitsDue` (`on`): tasks to check again.
- `UntriagedTasks`: tasks with no priority.

People (read topic `people`):

- `ListPeople`: your people.
- `FindPeople` (`name`): people by name.
- `WaitingByPerson`: waiting tasks by person.

Sources (read topic `sources`):

- `ListSources`: your sources.
- `GetSource` (`sourceId`): one source and its kinds.
- `GetProjectReads`: reads and cursors.

Relations (read topic `relations`):

- `ReadyTasks`: tasks that can move now.
- `BlockedTasks`: blocked tasks and blockers.

Notes (read topic `notes`):

- `UploadUrl` (`attachmentId`, `contentType`, `size`): a URL to upload a file.
- `TaskNotes` (`taskId`): a task's notes.
- `OpenFyis` (`personId`): a person's open FYIs.

Catching up (read topic `catch-up` or `activity`):

- `TaskContext` (`taskId`): everything about a task.
- `TaskActivityLog` (`taskId`): a task's log.
