import type { GuideTopic } from "./guide-topic.ts";

export const GuideIndex = `# Using noteit

This is the index of noteit's guide for agents, as the \`Guide\` call answers it over MCP, the CLI and HTTP. Each topic below has its own page.

noteit holds a user's projects, people and sources. A project has sections (for categorising, never for status) and tasks. A task can have a parent task, at any depth, and sits in at most one section of its project; a subtask's section is independent of its parent's. People (such as clients and collaborators) live in the user's people directory, apart from projects, and tasks refer to them by id. Sources, where writes come from (such as one WhatsApp chat or one meeting), also belong to the user's space. The words used here are defined in noteit's \`GLOSSARY.md\`.

## Arguments nest under \`input\`

Every call takes its arguments inside an \`input\` object, never at the top level.

- **MCP:** call the tool with \`{ "input": { ... } }\`. Tools are named \`AgentApi_<Call>_send\` for commands and \`AgentApi_<Call>_ask\` for queries, such as \`AgentApi_CreateTask_send\` and \`AgentApi_ListProjects_ask\`.
- **CLI:** each call is a kebab-case subcommand of \`noteit api\`. Give the arguments as flags (\`--space-id\`, \`--task-id\`) or as one JSON object, nested under \`input\` the same way: \`--json '{"input":{ ... }}'\`. \`noteit attach\`, which uploads local files and attaches them in one step, takes flags only: read topic \`notes\`.
- A call with no arguments still needs the empty \`input\`. With the CLI, \`who-am-i\` only works as \`noteit api who-am-i --json '{"input":{}}'\`.

\`\`\`sh
noteit login --url <server url>                 # once per machine; opens the browser
noteit api guide --json '{"input":{}}' | jq -r .guide
noteit api guide --topic sources | jq -r .guide
noteit api who-am-i --json '{"input":{}}'
noteit api create-task --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<new id>","title":"Write the homepage copy","source":{"sourceId":"<source id>"}}}'
noteit api create-task --space-id <your userId> --project-id <project id> --task-id <new id> --title "Write the homepage copy" --source '{"sourceId":"<source id>"}'
\`\`\`

The CLI prints the reply as JSON on stdout. A rejection is printed as JSON on stderr, and the command exits with code 1.

## Start here

1. Call \`WhoAmI\`. Its \`userId\` is your space's id: pass it as \`spaceId\` to every other call. You can only use your own space. Its \`profile\`, when there is one, has the user's display name, to address them by: \`{ name, handle, email, avatarUrl }\`, copied from your login provider each time you sign in. \`handle\` is the user's username there. \`email\` is their public email there, \`null\` when they keep it private. \`avatarUrl\` is \`null\` when the login provider gave no image. A user who hasn't signed in since profiles were added has none, and one who hasn't signed in since handles and emails were added has a profile without them.
2. Create the source for this harness session with \`CreateSource\`, unless \`ListSources\` already has it: kind \`session\` when the owner tells you what to do, \`agent\` when you act on your own. Every write cites a source: see "Say why: reason, source and session".
3. Call \`ListProjects\` to find the project a request belongs to, or \`CreateProject\` to start one.
4. Call \`ProjectOutline\` to see the project's sections and tasks, with their ids.
5. Before working on a task, call \`TaskContext\` on it to catch up in one read: read topic \`catch-up\`.

## Ids and retries

You choose the id of everything you create: \`projectId\`, \`sectionId\`, \`taskId\`, \`personId\`, \`sourceId\`, \`noteId\`, \`attachmentId\`. Use a fresh unique value, such as a UUID. To find ids later, call \`ProjectOutline\`, \`ListPeople\` and \`FindPeople\` for people, or \`ListSources\` for sources.

To retry a create safely, resend the same \`commandId\` (the \`--command-id\` flag, or \`commandId\` next to \`input\` over MCP) and the same id. The retry is then the same write, never a duplicate. A new \`commandId\` with an id that already exists is rejected (\`ProjectAlreadyExists\`, \`SectionAlreadyExists\`, \`TaskAlreadyExists\`, \`PersonAlreadyExists\`, \`SourceAlreadyExists\`, \`NoteAlreadyExists\`).

## Say why: reason, source and session

Every write (each call except \`Guide\`, \`WhoAmI\` and the queries) takes these fields in \`input\`, which land in the activity log with the write:

- \`source\`: required. The source the write came from, as \`{ "sourceId": "<source id>" }\`. Read topic \`sources\` for which one to cite.
- \`reason\`: optional. Why you're making the write, when it isn't obvious from the change itself.
- \`session\`: optional. Your session reference, \`{ "harness": "<harness name>", "sessionId": "<session id>", "parentSessionId": "<parent session id>" }\`. It says who made the write; \`source\` says where it came from. \`parentSessionId\` is optional: send it when you are a subagent, with the session id of the session that started you.

A write with no \`session\` gets one filled: from the CLI inside OpenCode (\`{ "harness": "opencode", "sessionId": "<OpenCode session id>" }\`), else from the \`harness\` and \`sessionId\` of a cited \`session\` or \`agent\` source. Other kinds fill nothing; \`parentSessionId\` is never filled. A \`session\` you send, with \`--session\`, in \`--json\` or over MCP, replaces it whole, so a subagent sends its own session with \`parentSessionId\` instead of adding to it.

\`source\` is optional only on the six source calls named under "Calls", so you can create your first source. A write without a source is refused, and so is one citing a source that isn't in your space (\`NoSuchSource\`), even when the write would change nothing. You can cite a source as soon as \`CreateSource\` answers.

Cite the source the instruction came from:

- A task you made from chat messages cites the chat, with \`from\` and \`to\`: the first and last message it came from, as ISO-8601 UTC date-times, such as \`{ "sourceId": "<chat id>", "from": "2027-06-02T10:15:00Z", "to": "2027-06-02T10:40:00Z" }\`. Cite only the messages the task came from, not the whole read. Send both or neither, and \`to\` may equal \`from\` for one message. Only a \`whatsapp\` source takes \`from\` and \`to\`.
- A write from a meeting, or from something the owner relayed, cites that \`meeting\` or \`relayed\` source.
- A write the owner asked for in this session cites your \`session\` source. A write you decided on yourself cites your \`agent\` source.

\`\`\`sh
noteit api start-task --space-id <your userId> --project-id <project id> --task-id <task id> \\
  --source '{"sourceId":"<your session source id>"}' \\
  --reason "Unblocked by the design review" --session '{"harness":"<harness name>","sessionId":"<session id>"}'
\`\`\`

The activity log, \`GetSource\` and \`GetProjectReads\` show each \`source\` with the source's name and kind now:

- \`{ "_tag": "Cited", sourceId, name, kind, from?, to? }\` for a cited source. After \`ChangeSourceKind\`, older writes show the new kind too.
- \`{ "_tag": "Missing", sourceId, from?, to? }\` for a rejected write that cited a source not in your space.
- \`{ "_tag": "Relayed", text }\` for a write from before sources, which gave where it came from as free text.

## Topics

Call \`Guide\` with a \`topic\` to read its page: \`{ "input": { "topic": "sources" } }\`, or \`noteit api guide --topic sources\`.

- \`people\`: before adding a person, or marking a task as waiting on someone.
- \`sources\`: before creating a source, before intake from a chat, or before logging a read.
- \`relations\`: before working with subtasks, blockers, follow-ups or related tasks, or picking what can move.
- \`notes\`: before writing or changing notes, attaching files, sending FYIs, or changing a description in place.
- \`catch-up\`: before working on a task, to read what \`TaskContext\` answers.
- \`activity\`: before reading a task's activity log.
- \`rejections\`: after a call is rejected, for what each rejection means and how to fix the call.

## Calls

Send a command as \`AgentApi_<Call>_send\` and a query as \`AgentApi_<Call>_ask\`. Every call but \`Guide\` and \`WhoAmI\` takes \`spaceId\`, calls about a project take \`projectId\`, and writes take \`source\` (see "Say why"), optional only on \`CreateSource\`, \`LinkSourceToProject\`, \`UnlinkSourceFromProject\`, \`LinkSourceToPerson\`, \`UnlinkSourceFromPerson\` and \`ChangeSourceKind\`. Each line names a call's other required fields.

There is no \`RenameTask\`, \`UpdateTask\`, \`GetTask\` or \`ListTasks\`: rename or update a task with \`EditTask\`, get one with \`TaskContext\`, and list them with \`ProjectOutline\`.

### Commands

- \`CreateProject\` (\`name\`): create a project.
- \`RenameProject\` (\`name\`): rename it.
- \`CreateSection\` (\`sectionId\`, \`name\`): add a section.
- \`RenameSection\` (\`sectionId\`, \`name\`): rename it.
- \`ReorderSections\` (\`sectionIds\`): reorder the sections.
- \`CreateTask\` (\`taskId\`, \`title\`): create a task or subtask.
- \`EditTask\` (\`taskId\`): change its title or description.
- \`MoveTask\` (\`taskId\`): change its section or parent.
- \`StartTask\` (\`taskId\`): start it.
- \`StopTask\` (\`taskId\`, \`reason\`): stop one started by mistake.
- \`CompleteTask\` (\`taskId\`): complete it.
- \`ReopenTask\` (\`taskId\`): reopen it.
- \`SetRevisit\` (\`taskId\`, \`revisitOn\`): when to check it again.
- \`SetTaskPriority\` (\`taskId\`, \`level\`): set its priority.

People (read topic \`people\`):

- \`CreatePerson\` (\`personId\`, \`name\`): add a person.
- \`SetRequestedBy\` (\`taskId\`, \`requestedBy\`): who a task is for.
- \`AddWaitingOn\` (\`taskId\`, \`on\`): mark a task as waiting.
- \`ClearWaitingOn\` (\`taskId\`, \`on\`): remove a wait.

Sources (read topic \`sources\`):

- \`CreateSource\` (\`sourceId\`, \`name\`, \`kind\`): add a source.
- \`LinkSourceToProject\` (\`sourceId\`): link it to a project.
- \`UnlinkSourceFromProject\` (\`sourceId\`): unlink it.
- \`LinkSourceToPerson\` (\`sourceId\`, \`personId\`): link it to a person.
- \`UnlinkSourceFromPerson\` (\`sourceId\`, \`personId\`): unlink them.
- \`ChangeSourceKind\` (\`sourceId\`, \`kind\`): reclassify it.
- \`LogRead\` (\`sourceId\`, \`from\`, \`to\`): log a read of a chat.

Relations (read topic \`relations\`):

- \`AddBlocker\` (\`taskId\`, \`blockerId\`): one task blocks another.
- \`RemoveBlocker\` (\`taskId\`, \`blockerId\`): remove it.
- \`AddFollowUpOf\` (\`taskId\`, \`of\`, \`kind\`): a task follows up another.
- \`RemoveFollowUpOf\` (\`taskId\`, \`of\`): remove it.
- \`AddRelatesTo\` (\`taskId\`, \`related\`): link two tasks for context.
- \`RemoveRelatesTo\` (\`taskId\`, \`related\`): remove it.

Notes (read topic \`notes\`):

- \`AddNote\` (\`taskId\`, \`noteId\`, \`body\`): write a note.
- \`EditNote\` (\`taskId\`, \`noteId\`, \`body\`): replace its body.
- \`ReplaceInNote\` (\`taskId\`, \`noteId\`, \`find\`, \`replace\`): find and replace in it.
- \`ReplaceInDescription\` (\`taskId\`, \`find\`, \`replace\`): the same in a description.
- \`ReplaceNote\` (\`taskId\`, \`noteId\`, \`replacedBy\`): mark it replaced.
- \`AttachFiles\` (\`taskId\`, \`noteId\`, \`attachments\`): attach uploads to it.
- \`DeleteAttachment\` (\`taskId\`, \`noteId\`, \`attachmentId\`): delete a file.
- \`AddFyi\` (\`taskId\`, \`noteId\`, \`body\`, \`to\`): write an FYI.
- \`ResolveFyi\` (\`taskId\`, \`noteId\`): resolve it.

### Queries

- \`Guide\`: this index, or a topic.
- \`WhoAmI\`: your userId and profile.
- \`ListProjects\`: your projects.
- \`ProjectOutline\`: sections and tasks, with ids.
- \`RevisitsDue\` (\`on\`): tasks to check again.
- \`UntriagedTasks\`: tasks with no priority.

People (read topic \`people\`):

- \`ListPeople\`: your people.
- \`FindPeople\` (\`name\`): people by name.
- \`WaitingByPerson\`: waiting tasks by person.

Sources (read topic \`sources\`):

- \`ListSources\`: your sources.
- \`GetSource\` (\`sourceId\`): one source and its kinds.
- \`GetProjectReads\`: reads and cursors.

Relations (read topic \`relations\`):

- \`ReadyTasks\`: tasks that can move now.
- \`BlockedTasks\`: blocked tasks and blockers.

Notes (read topic \`notes\`):

- \`UploadUrl\` (\`attachmentId\`, \`contentType\`, \`size\`): a URL to upload a file.
- \`TaskNotes\` (\`taskId\`): a task's notes.
- \`OpenFyis\` (\`personId\`): a person's open FYIs.

Catching up (read topic \`catch-up\` or \`activity\`):

- \`TaskContext\` (\`taskId\`): everything about a task.
- \`TaskActivityLog\` (\`taskId\`): a task's log.
`;

export const GuidePages: { readonly [T in GuideTopic]: string } = {
  people: `# People and waiting

- Before adding a person, call \`FindPeople\` with part of their name, and reuse the person if they are there. Otherwise \`CreatePerson\`.
- \`SetRequestedBy\` and \`AddWaitingOn\` only take people from your own directory. A person you have just created may not be known for a moment: send \`CreatePerson\` with \`"consistency": "strong"\` next to \`input\` (\`--consistency strong\`) before you refer to them.
- \`on\` names what a task waits on: \`{ "_tag": "Person", "personId": "<person id>" }\` or \`{ "_tag": "Text", "text": "<what it waits on>" }\`. With the CLI, pass it as JSON: \`--on '{"_tag":"Text","text":"Legal sign-off"}'\`.
- \`followUpOn\` is an optional day, \`YYYY-MM-DD\`, to chase the wait. It is shown in \`WaitingByPerson\` and \`ProjectOutline\`; nothing reminds anyone.
- Waiting never moves a task: a waiting subtask stays under its parent. Clear the wait with \`ClearWaitingOn\` when it is over, sending \`on\` exactly as \`ProjectOutline\` lists it.

\`\`\`sh
noteit api add-waiting-on --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<task id>","on":{"_tag":"Person","personId":"<person id>"},"followUpOn":"2027-06-01","source":{"sourceId":"<source id>"}}}'
\`\`\`

## Calls

- \`ListPeople\` answers \`{ people }\`, each \`{ personId, name }\`; \`FindPeople\` answers \`{ people }\` the same way.
- \`WaitingByPerson\` answers \`{ people }\`, each \`{ personId, name, tasks }\`; each task is \`{ projectId, taskId, title, status, parentId, followUpOn }\`.
`,
  sources: `# Sources

A source is where writes come from: one WhatsApp chat, one meeting, one harness session or one thing the owner relayed. It lives in your space, not in one project, because one chat can feed several projects. It has a \`sourceId\` you choose, a \`name\`, a \`kind\`, and links to your projects (\`projectIds\`) and people (\`personIds\`).

\`kind\` is one of these, and each needs its own fields:

| Kind | One source is… | Fields |
|---|---|---|
| \`whatsapp\` | one group or chat | none |
| \`meeting\` | one meeting | \`date\`, the day of the meeting, \`YYYY-MM-DD\` |
| \`session\` | one harness session, when the owner told you what to do | \`harness\`, \`sessionId\` |
| \`agent\` | one harness session, when you decided on your own | \`harness\`, \`sessionId\` |
| \`relayed\` | one thing the owner relayed from outside noteit, such as a phone call | \`date\`, the day the owner relayed it, \`YYYY-MM-DD\` |

Send it as \`{ "_tag": "<kind>", ...fields }\`, such as \`{ "_tag": "meeting", "date": "2027-06-01" }\`.

- Before creating a source, call \`ListSources\` and reuse the source if it is there. Otherwise \`CreateSource\`, with optional starting \`projectIds\` and \`personIds\`.
- You create your own \`session\` and \`agent\` sources, one of each per harness session, with your harness and session id. Create one before your first write in that session that cites it.
- Each relayed thing, such as one phone call the owner tells you about, is its own \`relayed\` source.
- \`LinkSourceToProject\`, \`UnlinkSourceFromProject\`, \`LinkSourceToPerson\` and \`UnlinkSourceFromPerson\` change its links. Linking one already linked changes nothing. A person must be in your directory: create them with \`"consistency": "strong"\` first.
- \`ChangeSourceKind\` reclassifies a source, with all of the new kind's fields. The change is logged, and \`GetSource\` lists every kind the source has had in \`kindHistory\`. Every write that cites the source shows its new kind.

\`\`\`sh
noteit api list-sources --space-id <your userId>
noteit api create-source --json '{"input":{"spaceId":"<your userId>","sourceId":"<new id>","name":"<harness name> session <session id>","kind":{"_tag":"session","harness":"<harness name>","sessionId":"<session id>"},"projectIds":["<project id>"]}}'
noteit api change-source-kind --json '{"input":{"spaceId":"<your userId>","sourceId":"<source id>","kind":{"_tag":"meeting","date":"2027-06-01"},"reason":"<why>","source":{"sourceId":"<your session source id>"}}}'
noteit api get-source --space-id <your userId> --source-id <source id>
\`\`\`

## Reads and the intake loop

A read is one pass over a \`whatsapp\` source for one project, \`{ from, to }\`, both ISO-8601 UTC date-times such as \`2027-06-01T09:00:00Z\`. \`to\` is the time of the last message you actually saw, never the time you read, so a read never claims more than you saw. Only \`whatsapp\` sources take reads; the other kinds happen once, so there is nothing to resume.

Reads and cursors are per source and per project. A project's **cursor** on a source is the furthest point it has read with no gaps: after reads of 12/15–12/20 and 12/22–12/25 it stays at 12/20 until a read covers 12/20–12/22. Two projects that read the same chat each keep their own reads, and a project never sees another project's.

To do intake on a chat for a project:

1. Call \`GetProjectReads\` for the project, and take the \`cursor\` of the chat's source. It is \`null\` before the project's first read of that source: ask the owner where to start.
2. Read the chat from the cursor, and make the project's tasks from what you find. Each task cites the chat with the range of the messages it came from: \`"source": { "sourceId": "<chat id>", "from": "<first message>", "to": "<last message>" }\`.
3. Log the read with \`LogRead\`: \`from\` is the cursor, \`to\` the last message you saw. Log it even when you found nothing for the project, with \`to\` as far as you read: an empty read still moves the cursor, and shows the chat was checked. The read itself cites your \`session\` or \`agent\` source.

A read done for one task alone, such as a search for one detail, is logged with that task's \`forTaskId\`. It shows in \`GetProjectReads\` with the rest but doesn't move the cursor, so intake still starts there. \`TaskContext\` lists a task's reads. If the task is open, the read also starts it as \`StartTask\` would, unless it or an ancestor it would start is blocked.

\`\`\`sh
noteit api get-project-reads --space-id <your userId> --project-id <project id>
noteit api create-task --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<new id>","title":"Send the client the quote","source":{"sourceId":"<chat id>","from":"2027-06-02T10:15:00Z","to":"2027-06-02T10:40:00Z"}}}'
noteit api log-read --json '{"input":{"spaceId":"<your userId>","sourceId":"<chat id>","projectId":"<project id>","from":"2027-06-01T09:00:00Z","to":"2027-06-03T17:45:00Z","source":{"sourceId":"<your agent source id>"}}}'
\`\`\`

## Calls

- \`ChangeSourceKind\`: sending the kind it already has changes nothing.
`,
  relations: `# Relations and what can move

- \`AddBlocker\` records that \`blockerId\` blocks \`taskId\`, both in the same project. While a blocker is open (not completed), \`StartTask\` and \`CompleteTask\` on the blocked task are rejected with \`TaskIsBlocked\`, which lists its \`openBlockers\`. Completing the blocker unblocks it; nothing else needs doing.
- To go past open blockers anyway, send the start or completion with \`"force": true\` and a \`reason\`. Without a reason it is rejected (\`ForceNeedsReason\`). The logged event lists the blockers it overrode in \`overrodeBlockers\`. Only force when the user says the blocker doesn't matter.
- A \`blocks\` that would make a cycle is rejected (\`BlocksCycle\`, with the \`cycle\`).
- \`AddFollowUpOf\` records that \`taskId\` exists because of another task in the same project (\`of\`), with a \`kind\`: \`split\`, \`side effect\` or \`replaces\`.
- \`AddRelatesTo\` links two tasks for context only, even across projects. Name the other task as \`related: { "projectId": ..., "taskId": ... }\`. Both tasks list the link, and either side can remove it.
- \`blocks\` and \`followUpOf\` can't cross projects (\`TaskNotInProject\`): use \`relatesTo\` for a task in another project.
- Add and remove a relation from the task it belongs to (the blocked task, the follow-up, either side of \`relatesTo\`); that task must not be completed, but the task at the other end may be. Adding one that reaches a completed task is a late note (\`late: true\`).
- \`ReadyTasks\` lists what can move now: open tasks (not in progress) with no open blocker and nothing they wait on. Use it to pick work. \`BlockedTasks\` lists what is stuck, with each task's open blockers.

\`\`\`sh
noteit api add-blocker --space-id <your userId> --project-id <project id> --task-id <blocked task id> --blocker-id <blocking task id> --source '{"sourceId":"<source id>"}'
noteit api complete-task --space-id <your userId> --project-id <project id> --task-id <task id> --force --reason "<why it can't wait>" --source '{"sourceId":"<source id>"}'
noteit api add-relates-to --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<task id>","related":{"projectId":"<other project id>","taskId":"<other task id>"},"source":{"sourceId":"<source id>"}}}'
noteit api ready-tasks --space-id <your userId> --project-id <project id>
\`\`\`

## Subtasks and their parents

A parent's status follows its subtasks:

- \`CompleteTask\` is rejected while the task has a subtask, at any depth, that isn't completed (\`TaskHasOpenSubtasks\`, listing \`openSubtasks\`). Complete those first. To go past them, send \`"force": true\` and a \`reason\`; the event lists them in \`overrodeOpenSubtasks\`. One \`force\` covers open blockers and open subtasks; a \`TaskIsBlocked\` on completion lists both.
- \`StartTask\` on a subtask also starts every open ancestor, up to the top. Ancestors already in progress stay as they are. If an ancestor it would start has an open blocker, the start needs \`force\` and a \`reason\`, as starting that ancestor would; that ancestor's event lists \`overrodeBlockers\`. Stopping a subtask leaves its ancestors in progress.
- A write that leaves a task that isn't completed under a completed ancestor reopens that ancestor: \`ReopenTask\` or \`StartTask\` on a subtask, \`CreateTask\` with a \`parentId\`, and \`MoveTask\`.
- Each automatic start or reopen is its own \`TaskStarted\` or \`TaskReopened\` in that ancestor's activity log, with \`viaSubtaskId\` naming the task your write was about, and your actor, \`reason\`, \`source\` and \`session\`.

## Calls

- \`AddBlocker\`: adding one already there changes nothing.
- \`ReadyTasks\` answers \`{ tasks }\`, each \`{ taskId, title, priority, sectionId, parentId }\`, in creation order.
- \`BlockedTasks\` answers \`{ tasks }\`, each \`{ taskId, title, status, sectionId, parentId, openBlockers }\`; each blocker is \`{ taskId, title, status }\`.
`,
  notes: `# Notes, attachments and FYIs

- A note is Markdown on a task, kept apart from its description and from the activity log. Write one with \`AddNote\`; \`EditNote\` replaces its body and the log keeps the previous one. Read a task's notes with \`TaskNotes\`.
- Notes carry their own timestamps: each has \`addedAt\` (when it was added) and \`editedAt\` (when its body was last edited, or \`null\`), as ISO-8601 UTC date-times, in \`TaskNotes\` and \`TaskContext\`. Don't open a note with today's date or restate when it was written. Dates about other things, such as a deadline or a meeting day, still belong in the body.
- For a small change to a note or a task's description, find and replace instead of sending all the text back: \`ReplaceInNote\` or \`ReplaceInDescription\`, with \`find\` (the exact text to change, copied from the current text) and \`replace\` (its new text, taken as it is; empty removes it). One replacement per call. \`find\` matches case and must appear exactly once (\`NoMatch\` if it's missing, \`ManyMatches\` if it repeats), unless you set \`replaceAll: true\` to replace every match. The log keeps the previous text, as with \`EditNote\` and \`EditTask\`; a replacement that leaves the text as it was changes nothing.
- When a note is out of date, write the current one with \`AddNote\`, then mark the old one with \`ReplaceNote\`: \`noteId\` is the old note and \`replacedBy\` the new one, on the same task. The old note keeps its body and its place, and shows \`replacedBy\` in \`TaskNotes\`, \`TaskContext\` and \`OpenFyis\`; a current note has \`replacedBy: null\`. Replacing it again with the same note changes nothing. A note that is already replaced can't be pointed at another note, and \`replacedBy\` must be a current note: replace the newest note in the chain instead.
- With the CLI, attach local files with \`noteit attach\`, and prefer it to the steps below: it does all three in one command, and the presigned URL stays out of your transcript. Give \`--space-id\`, \`--project-id\`, \`--task-id\`, one \`--file <path>\` per file and \`--source-id\` (with \`--from\` and \`--to\` for a range of chat messages). Then either \`--note-id <note id>\` to attach the files to an existing note (\`AttachFiles\`), or \`--body "<Markdown>"\` to write a new note with them (\`AddNote\`), with \`--new-note-id <new id>\` to choose its id (a UUID otherwise). It finds each file's type from its contents and its size on disk, and checks every file before uploading any: a file that is too large or not an image or a PDF fails as \`UploadTooLarge\` or \`UnsupportedFileType\` on stderr, like the server's rejection, and nothing is uploaded. On success it prints the write's reply as JSON, with \`noteId\` and each file's \`{ attachmentId, fileName, contentType, size }\`.
- To attach a file (an image or a PDF, at most 25 MB) over MCP, or without \`noteit attach\`:
  1. Call \`UploadUrl\` with a new \`attachmentId\`, the file's \`contentType\` (\`image/png\`, \`image/jpeg\`, \`image/gif\`, \`image/webp\` or \`application/pdf\`) and its \`size\` in bytes.
  2. PUT the file's bytes to the \`url\` it answers, with exactly the \`headers\` it gives, before \`expiresAt\` (15 minutes). With curl: \`curl -X PUT -H "content-type: image/png" --data-binary @shot.png "<url>"\`. curl sets \`content-length\` itself; the file must be exactly \`size\` bytes.
  3. Attach it under the same \`attachmentId\`: in \`attachments\` of \`AddNote\`, or with \`AttachFiles\` on an existing note. Several files can go on one note. An expired URL can't be used: ask for a new one. Attach soon after uploading: an upload not attached within a day is deleted, and so is one an attach refuses for its size or type.
- \`DeleteAttachment\` removes the file. The note keeps the attachment, with \`deleted: true\`. Its \`attachmentId\` can't be used again.
- An FYI is a note for one or more people in your directory (\`AddFyi\`, with \`to\`), open until you resolve it with \`ResolveFyi\` once they've been told. Say how in \`reason\`, such as \`"Told them on a call"\`. \`OpenFyis\` lists a person's open FYIs across your projects: use it before you talk to them.
- A completed task still takes notes, note edits (\`EditNote\`, \`ReplaceInNote\`), note replacements (\`ReplaceNote\`), attachments, FYI resolutions, incoming relations and revisit dates (\`SetRevisit\`). Each is a **late note**: its event has \`late: true\`, as does its entry in that task's activity log, and a note written after completion shows \`late: true\` in \`TaskNotes\` and \`OpenFyis\`.

\`\`\`sh
noteit attach --space-id <your userId> --project-id <project id> --task-id <task id> --file shot.png --file quote.pdf --body "Hero copy updated on the live site" --source-id <source id>
noteit attach --space-id <your userId> --project-id <project id> --task-id <task id> --file shot.png --note-id <note id> --source-id <source id>
noteit api upload-url --space-id <your userId> --project-id <project id> --attachment-id <new id> --content-type image/png --size 48213
curl -X PUT -H "content-type: image/png" --data-binary @shot.png "<url from upload-url>"
noteit api add-note --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<task id>","noteId":"<new id>","body":"Hero copy updated on the live site","attachments":[{"attachmentId":"<same id>","fileName":"shot.png"}],"source":{"sourceId":"<source id>"}}}'
noteit api add-fyi --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<task id>","noteId":"<new id>","body":"The hero copy is final","to":["<person id>"],"source":{"sourceId":"<source id>"}}}'
noteit api resolve-fyi --space-id <your userId> --project-id <project id> --task-id <task id> --note-id <note id> --reason "Told them on a call" --source '{"sourceId":"<source id>"}'
\`\`\`

## Calls

- \`UploadUrl\` answers \`{ attachmentId, url, method, headers, expiresAt }\`.
- \`ReplaceInNote\`: a note can't be left empty.
- \`OpenFyis\` answers \`{ personId, name, fyis }\`, each \`{ projectId, taskId, taskTitle, taskStatus, noteId, body, to, late, replacedBy }\`.
`,
  "catch-up": `# Catch up on a task

\`TaskContext\` gives everything about one task in a single read. Call it before you start working on a task, and again after a break.

\`\`\`sh
noteit api task-context --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<task id>"}}'
\`\`\`

It answers \`{ project, task, ancestors, subtree, relations, notes, openFyis, reads, activity }\`:

- \`project\` is \`{ projectId, name }\`.
- \`task\` is \`{ taskId, title, description, status, priority, sectionId, parentId, requestedBy, blocked, completion }\`. \`blocked\` is \`true\` while any task blocking it is still open.
- \`completion\` says how the task ended, in step with \`status\`: \`{ at, outcome, revisitOn }\` while it is \`completed\`, else \`null\`. \`at\` is when it was completed; \`outcome\` is the Markdown sent with \`CompleteTask\`, or \`null\` if none was. \`at\` is \`null\` only for tasks completed before completions were kept. \`revisitOn\` is the day, \`YYYY-MM-DD\`, to check the task again, or \`null\`: send it with \`CompleteTask\`, or set or clear it later with \`SetRevisit\`. \`RevisitsDue\` lists the tasks due; nothing reminds anyone. Reopening clears the whole completion; earlier completions stay in the activity log. An outcome can't be edited: to add to it, write a late note.
- \`ancestors\` run from the top-level task down to its parent; \`subtree\` lists every subtask at any depth, flat, with \`parentId\`, in creation order. Each is \`{ taskId, title, status, priority, sectionId, parentId }\`.
- \`relations\` is \`{ blockedBy, blocks, followUpOf, followedUpBy, relatesTo, waitingOn }\`. Each related task comes with its \`title\` and \`status\`, so you can tell an open blocker from a completed one; follow-ups also have their \`kind\`, and \`relatesTo\` entries their \`projectId\`. \`waitingOn\` lists \`{ on, followUpOn }\`.
- \`notes\` are all its notes, as \`TaskNotes\` gives them, each with \`addedAt\` and \`editedAt\`; \`openFyis\` are the ones that are FYIs still open.
- \`reads\` are the reads logged for this task, each \`{ sourceId, from, to, at }\`, ordered by \`from\`.
- \`activity\` is the first page of \`TaskActivityLog\` (50 entries, oldest first) as \`{ entries, cursor }\`. If \`cursor\` isn't \`null\`, pass it as \`after\` to \`TaskActivityLog\` for the rest.
`,
  activity: `# Activity log

Every write is recorded with its actor (you, as your agent client) in an append-only activity log, rejected writes included. Read a task's log with \`TaskActivityLog\` before working on the task. It is separate from the task's description and doesn't hold notes.

- It answers \`{ entries, cursor }\`, oldest first. Each entry is \`{ at, commandId, actor, reason?, source?, session?, outcome }\`, with \`source\` as "Say why: reason, source and session" on the index shows it. \`outcome\` is \`{ "_tag": "Applied", event }\` with the event the write recorded (such as \`{ "_tag": "TaskStarted", "taskId": ... }\`), or \`{ "_tag": "Rejected", command, rejection }\` with the call that was refused and the rejection it got.
- A late note's \`Applied\` outcome also has \`late: true\` in the log of the completed task it reached. For a \`blocks\` or \`followUpOf\` added with a completed task at the other end, that is the other task's log.
- A \`blocks\` or \`followUpOf\` change shows in the logs of both its tasks. Its \`Applied\` outcome then also has \`link: { relation, taskId }\`, saying how this task relates to the other one: \`blocked by\` or \`blocks\`, \`follow-up of\` or \`followed up by\`. A \`relatesTo\` change shows in both logs as its own event, naming the other task in \`related\`. A rejected write is logged only on the task it was sent for.
- Pages hold 50 entries. Pass \`take\` (at most 200) next to \`input\` for another size. If \`cursor\` isn't \`null\`, pass it as \`after\` for the next page: \`{ "input": { ... }, "after": "<cursor>" }\`, or \`--after <cursor>\` with the CLI.
- The log can trail a write by a moment. To read your own write at once, send the write with \`"consistency": "strong"\` next to \`input\` (\`--consistency strong\`); its reply then waits until the log has it, whether the write went through or was rejected.
- A write you make in another user's space is refused, and is logged in your own space, not in theirs.
`,
  rejections: `# Rejections

A rejected call changes nothing (it is only recorded in the activity log) and answers with a typed rejection: a \`_tag\` plus the fields you need to fix the call. Fix it and send it again. \`CommandIdReused\` and \`ConsistencyTimeout\` aren't recorded in the log, and after \`ConsistencyTimeout\` the write has gone through.

| Rejection | What to do |
|---|---|
| \`NoAccess\` | \`spaceId\` isn't yours. Use your \`userId\` from \`WhoAmI\`. |
| \`NoSuchProject\` | Check \`projectId\` with \`ListProjects\`, or create the project. |
| \`NoSuchSection\` | Use a section of the same project, or create it. |
| \`NoSuchTask\` | Check \`projectId\` and \`taskId\`. |
| \`NoSuchParentTask\` | The parent must be a task in the same project. Pick another, or leave \`parentId\` out. |
| \`ProjectAlreadyExists\`, \`SectionAlreadyExists\`, \`TaskAlreadyExists\` | Pick another id, or resend the original \`commandId\` if this was a retry. |
| \`SectionOrderMismatch\` | List every section exactly once. Its \`sectionIds\` holds the current order. |
| \`TaskUnderItself\` | A task can't be moved under itself or one of its subtasks. |
| \`TaskIsCompleted\` | Reopen the task with \`ReopenTask\` first. |
| \`TaskNotOpen\` | Only an open task can be started; this one is already in progress. |
| \`TaskNotInProgress\` | Only an in-progress task can be stopped. |
| \`TaskNotCompleted\` | Only a completed task can be reopened or given a revisit date. |
| \`LevelNotInScale\` | Use one of the levels in its \`scale\`. |
| \`NoSuchPerson\` | The person isn't in your people directory. Find them with \`FindPeople\`, or create them with \`CreatePerson\` (strong consistency) first. |
| \`PersonAlreadyExists\` | Pick another \`personId\`, or resend the original \`commandId\` if this was a retry. |
| \`NoSuchSource\` | Check \`sourceId\`, or the \`sourceId\` in \`source\`, with \`ListSources\`, or create the source with \`CreateSource\`. A write can only cite a source in your own space. |
| \`SourceAlreadyExists\` | Reuse that source, pick another \`sourceId\`, or resend the original \`commandId\` if this was a retry. |
| \`SourceNotLinkedToProject\`, \`SourceNotLinkedToPerson\` | The source isn't linked to that. The rejection lists what it is linked to (\`projectIds\` or \`personIds\`). A read can only be logged for a project the source is linked to: link it first with \`LinkSourceToProject\`. |
| \`SourceKindHasNoReads\` | Only \`whatsapp\` sources take reads. Its \`kind\` is the source's kind now: a source of another kind happens once, so there is nothing to resume and no read to log. |
| \`ReadEndsBeforeItStarts\` | \`to\` is before \`from\`, in a read or in the range of a \`source\`. Send the start as \`from\` and the last message as \`to\`; they may be equal. |
| \`SourceKindHasNoMessages\` | Only a \`whatsapp\` source takes \`from\` and \`to\` in \`source\`. Its \`kind\` is the cited source's kind: cite it by \`sourceId\` alone. |
| \`NotWaitingOn\` | The task isn't waiting on that. Its \`waitingOn\` lists what it is waiting on; send one of those as \`on\`. |
| \`TaskIsBlocked\` | Complete the tasks in \`openBlockers\` (and \`openSubtasks\`, if listed) first, or, if the user says it can't wait, send it again with \`force: true\` and a \`reason\`. |
| \`TaskHasOpenSubtasks\` | Complete the tasks in \`openSubtasks\` first, or, if the user says it can't wait, send it again with \`force: true\` and a \`reason\`. |
| \`ForceNeedsReason\` | A forced write needs a \`reason\`. Send it again with one. |
| \`TaskNotInProject\` | \`blocks\` and \`followUpOf\` only link tasks in the same project. Check the id, or use \`AddRelatesTo\` for a task in another project. |
| \`RelatedToItself\` | Name two different tasks. |
| \`BlocksCycle\` | The blocker already waits on this task through \`blocks\`; \`cycle\` lists the chain. Remove one of its blocks first, or leave this one out. |
| \`NotBlockedBy\`, \`NotFollowUpOf\`, \`NotRelatedTo\` | The task doesn't have that relation. The rejection lists the ones it has: send one of those. |
| \`NoSuchNote\`, \`NoteAlreadyExists\` | Check \`noteId\` with \`TaskNotes\`, or pick another id for a new note (resend the original \`commandId\` if this was a retry). |
| \`NotAnFyi\` | Only an FYI can be resolved; this is a plain note. |
| \`NoteReplacesItself\` | A note can't replace itself. Send the newer note as \`replacedBy\`, writing it with \`AddNote\` first. |
| \`NoteAlreadyReplaced\` | The note is already replaced by the note in \`replacedBy\`. To point to a newer note, replace that one instead. |
| \`ReplacementIsReplaced\` | The note sent as \`replacedBy\` (\`noteId\` here) is itself replaced by the note in \`replacedBy\`. Point at the current note: send that one as \`replacedBy\`. |
| \`NoMatch\` | \`find\` isn't in the text; it must match exactly, case included. Re-read the text (\`TaskContext\` or \`TaskNotes\`) and copy \`find\` from it exactly. |
| \`ManyMatches\` | \`find\` appears \`matches\` times. Make \`find\` longer, with text around it, so it matches once, or set \`replaceAll: true\` to replace every match. |
| \`NoteWouldBeEmpty\` | The replacement would leave the note empty. Keep some text, or write the current note with \`AddNote\` and mark this one with \`ReplaceNote\`. |
| \`NoSuchUpload\` | Nothing was uploaded under that \`attachmentId\`. Ask for a URL with \`UploadUrl\`, PUT the file before it expires, then attach it. |
| \`UploadTooLarge\` | The file is over 25 MB (\`maxSize\`, in bytes). Shrink or split it. |
| \`UnsupportedFileType\` | Only the types in \`allowedTypes\` can be attached. Convert the file, such as a screenshot to PNG. |
| \`AttachmentAlreadyExists\` | That \`attachmentId\` is already used in the project, or was deleted. Upload the file again under a new id. |
| \`NoSuchAttachment\` | The note has no such attachment; \`attachments\` lists the ones it has. |
| \`NoSuchCursor\` | Pass a \`cursor\` from an earlier page of the same log as \`after\`, or leave \`after\` out. |
| \`CommandIdReused\` | This \`commandId\` was already used for a different call. A retry must resend the same input; for a new write, use a new \`commandId\`. |
| \`ConsistencyTimeout\` | The write went through, but a view took over 10 seconds to catch up. Don't send it with a new \`commandId\`: resend it with the same \`commandId\` to get its receipt, or read the view again shortly. |
| \`Unauthorized\` | Not signed in. With the CLI, run \`noteit login --url <server url>\`. |
`,
};
