# Projects and sections

`ProjectOutline` answers every task in the project, completed ones too, unless you send `leaveOutCompleted: true`. Send it unless you need completed tasks: the reply is shorter without them.

- `completedLeftOut` in the reply says how many tasks were left out, `0` when none were.
- A task in the reply can still name one that was left out, such as a completed blocker in `blockedBy`. When tasks were left out, a task id from the same project that isn't in `tasks` is a completed task.
- `createdAt` on each task says when it was created, as an ISO-8601 UTC date-time. Tasks already come oldest first, so use it to tell the user how old a task is, not to sort. It can be `null` for a moment after the task is created.
- `labels` lists the project's labels, each `{ id, name, description, colour, group, retired }`, retired ones too. Each task's `labels` holds only names. Read topic `labels`.
- You need completed tasks to check whether work was already done before creating a task, or to find a completed task to reopen or follow up.

```sh
noteit api project-outline --project-id <project id> --leave-out-completed
```

## Calls

### Commands

- `CreateProject` (`name`): create a project.
- `RenameProject` (`name`): rename it.
- `CreateSection` (`sectionId`, `name`): add a section.
- `RenameSection` (`sectionId`, `name`): rename it.
- `ReorderSections` (`sectionIds`): reorder the sections.

### Queries

- `ListProjects`: your projects.
- `ProjectOutline`: sections, labels and tasks, with ids.
