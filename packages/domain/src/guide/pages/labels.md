# Labels

A label is a named mark a project defines and puts on its tasks, for what sections, people, priority and relations don't cover, such as who can pick a task up. Each project has its own; they aren't shared between projects. `ProjectOutline` lists a project's labels in full, each with a `description` that says when to use it: read it before you add one.

## Labels on tasks

- Send a label's name as `label`, in upper or lower case. An unknown name is rejected (`UnknownLabel`) with the project's labels listed. Using a name never creates a label.
- `CreateTask` takes `labels`, a list of names, with at most one from each group. A subtask takes none from its parent. Afterwards, add and remove labels one at a time.
- Adding a label the task already has, or removing one it doesn't have, changes nothing.
- A completed task must be reopened before you add a label. Removing one works without that, as a late note (`late: true`).
- `ReadyTasks` takes a `label` to list only the ready tasks that have it: read topic `relations`.
- The activity log keeps a label's id and its name at the time, as `LabelAdded` and `LabelRemoved`. Labels sent with `CreateTask` are logged right after `TaskCreated`.

**Ask before giving permission.** Some labels give permission, such as `ready-for-agent`, which lets an agent start the task. Add one only when the user says so, never on your own judgement. When the scope of a task that has one changes, check with the user that it still holds.

## Groups

A group is a name shared by labels of which a task can have only one, such as triage roles. There is no call to create one: send the same `group`, in upper or lower case, on each of its labels. Retired labels still count as part of their group.

- `AddLabel` replaces the label the task has from the same group. It answers `{ "replaced": … }`: the name of the label it replaced, or `null`. The one `LabelAdded` in the log names it too, in `replaced`.
- `CreateTask` with two labels from one group is rejected (`LabelsShareGroup`).
- Changing a label's group is rejected when a task would have two labels from it, completed tasks included (`LabelGroupConflict`, listing `taskIds`).

## Defining labels

- A `name` is unique in its project, ignoring case. A retired label keeps its name.
- A `name` or `group` has at most 50 characters and a `description` at most 100, with no spaces at either end.
- `colour` is `grey` (the default), `red`, `orange`, `yellow`, `green`, `blue`, `purple` or `pink`.
- `EditLabel` changes only the fields you send; `"group": null` takes the label out of its group. A new name shows on every task that has the label.
- Labels are retired, not deleted. A retired label can't be added to more tasks, but tasks that have it keep it. `RestoreLabel` brings it back.

```sh
noteit api create-label --space-id <your userId> --project-id <project id> --label-id <new id> --name ready-for-agent --description "An agent can start it without asking" --colour green --group Triage --source '{"sourceId":"<source id>"}'
noteit api add-label --space-id <your userId> --project-id <project id> --task-id <task id> --label ready-for-agent --source '{"sourceId":"<source id>"}'
```

## Calls

- `CreateLabel` (`labelId`, `name`, `description`): define a label.
- `EditLabel` (`labelId`): change its name, description, colour or group.
- `RetireLabel` (`labelId`): stop it being added to tasks.
- `RestoreLabel` (`labelId`): bring a retired one back.
- `AddLabel` (`taskId`, `label`): add a label to a task.
- `RemoveLabel` (`taskId`, `label`): remove one.
