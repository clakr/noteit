# relatesTo is recorded on both projects by a decision

`relatesTo` links two tasks with no direction, and it is the only relation that can cross projects ([ADR 0001](0001-one-aggregate-per-project.md)). Each project is its own aggregate, so a link between two projects touches two consistency boundaries. Adding or removing one is a `Domain.Decision`: it reads both projects (one, when both tasks are in the same project), checks that both tasks exist and that the actor may use the space, and records a `RelatesToAdded` or `RelatesToRemoved` on each task, naming the other one. Both events commit, or neither does. So each task lists the other in its own project's state, the link can be read and removed from either side, and a link to a task that doesn't exist can't be made.

`blocks` and `followUpOf` stay inside one project and are decided by the Project aggregate alone. They are stored only on the task they belong to (`blockedBy` on the blocked task, `followUpOf` on the follow-up), because each has a direction and only that task's rules or queries need it. Their events still show in both tasks' activity logs: the log indexes each one under both task ids, with a `link` saying which way it points from each side, so no second event or decision is needed.

## Considered Options

- **Store the link only on the task it was sent for**, with the related task given as a project and task id: one aggregate, no decision. But the other task wouldn't know about the link, so a query about it would have to read every project in the space, and the related task's existence couldn't be checked without reading the other project outside the write.
- **Check the related task against the read side in the Api's middleware**, as people are ([ADR 0001](0001-one-aggregate-per-project.md)): checks existence, but the link would still be one-sided, and the check could trail the other project.

## Consequences

- The model has its first decisions. On Cloudflare a decision commits across the Durable Objects it reads with a two-phase commit, so linking two projects is slower than a write to one, and each project is held for the moment it takes.
- A `relatesTo` command names its related task with both ids (`related: { projectId, taskId }`), and every relation event names the task whose log it belongs in as `taskId`, so both tasks' activity logs show the link.
