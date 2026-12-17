# No Todoist integration

noteit has no Todoist code: no import, sync, webhook or bridge. Moving off Todoist is temporary and is driven by agents. The `delegate-tasks` skill creates the matching noteit task when work starts and completes the task in both apps. Todoist is archived to R2 before the account is deleted. Integration code in the server would be thrown away once the move is done.

## Considered Options

- **A one-time import**: rejected. The owner wanted Todoist to stay the source of truth for old tasks until they are worked through.
- **Two-way sync**: rejected. It would bring Todoist's limitations back into the model.
- **A label-triggered webhook**: rejected. It's permanent infrastructure for a temporary need.
