# Conventions

How the owner wants work tracked in noteit, in every space. Follow these from your first write.

- **Lead with the tasks.** When you propose changes to the user, list the tasks you would create, change or complete first, then the detail.
- **Mark questions to ask.** A question you still need to ask a person is a to ask on its task: send `AddToAsk` with that person. Read topic `people`.
- **File uncertain work anyway.** A task that depends on something uncertain is still filed. If it doesn't happen, complete it with `resolution` `notPlanned`. Read topic `tasks`.
- **Check the parent.** After completing a subtask, check whether its parent can close: `CompleteTask` answers `parentReady` once nothing under the parent is left open. Read topic `tasks`.
- **Always give an outcome.** Send an `outcome` with every `CompleteTask`, saying what came of the task. Read topic `tasks`.
