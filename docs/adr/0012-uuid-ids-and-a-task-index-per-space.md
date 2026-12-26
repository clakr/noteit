# UUID ids, and a task index per space written at CreateTask

Client-chosen ids used to be any non-empty string, and an id only had to be unique where its "already exists" check ran: a task id within its project, and a project id within its space. So a task couldn't be found from its id alone, which agent calls by task id alone ([#104](https://github.com/clakr/noteit/issues/104)) and one-level web URLs ([#105](https://github.com/clakr/noteit/issues/105)) need ([#103](https://github.com/clakr/noteit/issues/103)).

Now every client-chosen id is a UUID: `projectId`, `sectionId`, `taskId`, `personId`, `sourceId`, `noteId` and `attachmentId`. The seven id schemas share one UUID schema built on Effect's `Schema.isUUID()`, which accepts versions 1 to 8 with the RFC variant, and the nil and max UUIDs, in either case. That makes ids unique across the app by construction, so no registry object is needed. The ids stored before this decision all pass the check.

A call with any other id fails while its input is decoded, with "Send a UUID" and the path of the field. That is not a typed rejection: decoding runs before any middleware, so the rejection recorder never sees it and the activity log doesn't record it. The CLI decodes the input on the client before sending it (`@alchemy.run/domain/src/Cli.ts:349`, failing as "Invalid input for …" at `:408`). MCP decodes the tool's arguments as a parameters failure (`effect/src/ai/Toolkit.ts:434-436`, `:274`). The RPC server decodes the payload and refuses it before middleware or handler (`effect/src/rpc/RpcServer.ts:1062-1075`). The check sits in the schema so that agents see it in each call's input schema (`format: "uuid"`) before they call.

Each space has one task index, an aggregate keyed by the space's id like the people directory, so the key rule of [ADR 0004](0004-per-user-spaces-and-open-signup.md) holds. It maps each task id to its project. `CreateTask` is a `Domain.Decision` across the task's project and its space's index, as `relatesTo` is across two projects ([ADR 0005](0005-relates-to-recorded-on-both-projects.md)): it records `TaskCreated` on the project and `TaskIndexed` on the index, and both commit or neither does. A task never changes project, so an entry never changes, and a task id the index already holds is rejected with `TaskAlreadyExists`, even from another project of the space.

A domain lookup finds a task's space and project from its task id by reading the signed-in user's own index, as of its latest commit, so a write right after the create finds it. Another user's task answers exactly like a task that doesn't exist. Projects aren't looked up: they stay keyed by space and project id.

## Considered Options

- **One object per task id**, holding its space and project: its key wouldn't start with the space's id, which breaks the key rule of ADR 0004, and any guessed id would reach an object.
- **A lookup on the read side**, as a view over every project's `TaskCreated`: no change to `CreateTask`, but the read side can trail a write, so a write right after the create might not find its task.
- **A project lookup too**, finding a project's space from its id: not needed until projects are shared, and left to that work.
- **A typed rejection for ids that aren't UUIDs**, from a middleware or each `decide`: it would be logged and listed with the other rejections, but the id schemas would stay plain strings, and the check would have to find every id in every input, including nested ones.

## Consequences

- Creating a task commits across two Durable Objects with a two-phase commit, so it is slower than a write to one project, and creates in one space wait on that space's index for the moment it takes.
- Tasks created before the index have no entry. `IndexProjectTasks` records a project's tasks in its space's index and leaves entries already there; it is temporary, until prod's tasks are indexed.
- An id that isn't a UUID shows in the guide's "Ids and retries", not in its rejections table.
- Reads take ids alone ([#104](https://github.com/clakr/noteit/issues/104)): a task read finds its project in the actor's task index, and project and space reads use the actor's space. Writes keep `spaceId` and `projectId`, `blocks` and `relatesTo` refs included, because an aggregate's `keyOf` is pure (`@alchemy.run/domain/src/Kernel.ts:1764`): it can't read the index to find the project a write goes to.
