# Projects and sections

`ProjectOutline` answers every task in the project, completed ones too, unless you send `leaveOutCompleted: true`. Send it unless you need completed tasks: the reply is shorter without them.

- `completedLeftOut` in the reply says how many tasks were left out, `0` when none were.
- A task in the reply can still name one that was left out, such as a completed blocker in `blockedBy`. When tasks were left out, an id from the same project that isn't in `tasks` is a completed task.
- Leave it off when you need completed tasks: to check whether work was already done before creating a task, or to find a completed task to reopen or follow up.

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
- `ProjectOutline`: sections and tasks, with ids.
