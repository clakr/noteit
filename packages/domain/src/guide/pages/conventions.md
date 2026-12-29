# Conventions

How the user wants work tracked in noteit, in every space. Follow these from your first write.

- **Lead with the tasks.** When you propose changes to the user, list the tasks you would create, change or complete first, then the detail.
- **Mark questions to ask.** For a question you still need to ask a person, note it on its task as a to ask with `AddToAsk`. Read topic `people`.
- **File uncertain work anyway.** A task that depends on something uncertain is still filed. If it doesn't happen, complete it with `resolution: notPlanned`. Read topic `tasks`.
- **Check the parent.** After completing a subtask, check whether its parent can close: `CompleteTask` answers `parentReady`. Read topic `tasks`.
- **Always give an outcome.** Send an `outcome` with every `CompleteTask`, saying what came of the task. Read topic `tasks`.
- **Keep subtask titles to the subtask.** Don't repeat the parent's subject: the title is read under its parent's.
- **File a task where it can't make a completion cycle.** A parent can't complete before its subtasks, so a subtask must not wait, through `blocks`, on its parent, any task above it, or anything that waits on one of them. A write that would do this is rejected with `CompletionCycle`, or with `BlocksCycle` if the loop has only blockers. Read topic `tasks`.
- **Say who decided.** When a decision wasn't made by the person asked, name in the outcome who made it. Read topic `tasks`.
- **Add a reference for what the work used.** When work uses a website or a file, add it to the task with `AddReference`. Read topic `references`.
