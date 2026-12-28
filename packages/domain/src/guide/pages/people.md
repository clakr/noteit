# People and waiting

- Before adding a person, call `FindPeople` with part of their name, and reuse the person if they are there. Otherwise `CreatePerson`.
- `SetRequestedBy` and `AddWaitingOn` only take people from your own directory. A person you have just created may not be known for a moment: send `CreatePerson` with `"consistency": "strong"` next to `input` (`--consistency strong`) before you refer to them.
- `on` names what a task waits on: `{ "_tag": "Person", "personId": "<person id>" }` or `{ "_tag": "Text", "text": "<what it waits on>" }`. With the CLI, pass it as JSON: `--on '{"_tag":"Text","text":"Legal sign-off"}'`.
- `followUpOn` is an optional day, `YYYY-MM-DD`, to chase the wait. It is shown in `WaitingByPerson` and `ProjectOutline`; nothing reminds anyone.
- Waiting never moves a task: a waiting subtask stays under its parent. Clear the wait with `ClearWaitingOn` when it is over, sending `on` exactly as `ProjectOutline` lists it.
- Completing a task clears its waits, and reopening it doesn't bring them back. A wait still on a completed task can be cleared with `ClearWaitingOn`, flagged as a late note.

```sh
noteit api add-waiting-on --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<task id>","on":{"_tag":"Person","personId":"<person id>"},"followUpOn":"2027-06-01","source":{"sourceId":"<source id>"}}}'
```

## Calls

### Commands

- `CreatePerson` (`personId`, `name`): add a person.
- `SetRequestedBy` (`taskId`, `requestedBy`): who a task is for.
- `AddWaitingOn` (`taskId`, `on`): mark a task as waiting.
- `ClearWaitingOn` (`taskId`, `on`): remove a wait.

### Queries

- `ListPeople`: your people. It answers `{ people }`, each `{ personId, name }`.
- `FindPeople` (`name`): people by name. It answers `{ people }` the same way.
- `WaitingByPerson`: waiting tasks by person. It answers `{ people }`, each `{ personId, name, tasks }`; each task is `{ projectId, taskId, title, status, parentId, followUpOn }`.
