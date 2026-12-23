# Rules only reject

A rule never changes data itself. A write that would break a rule is rejected with a message saying what to fix, and the writer (agent or UI) sends the fix in the same write. The owner wanted every change to be explicit and traceable to an actor, not a side effect of a rule. The UI may pre-fill a suggested fix, but the server never applies one.

## Considered Options

- **Auto-fix** (e.g. adding the client sets priority to high): convenient, but changes happen that no actor asked for, which makes the activity log harder to read.
- **Per-rule choice between reject and auto-fix**: more flexible, but brings auto-fix back.

## Consequences

A rule can't be activated while any open task breaks it. Reopening a task that breaks a rule is rejected unless the reopen includes the fix.

A parent's status following its subtasks isn't a rule: see [ADR 0011](0011-parent-status-follows-subtasks.md).
