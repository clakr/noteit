# Rejections

A rejected call changes nothing (it is only recorded in the activity log) and answers with a typed rejection: a `_tag` plus the fields you need to fix the call. Fix it and send it again. `CommandIdReused` and `ConsistencyTimeout` aren't recorded in the log, and after `ConsistencyTimeout` the write has gone through. An id in the wrong form fails before any of this, with "Send a UUID", or on a task read with "Send a full task id or its first 8 characters": that is not a rejection, and it isn't recorded in the log.

| Rejection | What to do |
|---|---|
| `NoAccess` | `spaceId` isn't yours. Use your `userId` from `WhoAmI`. |
| `NoSuchProject` | Check `projectId` with `ListProjects`, or create the project. |
| `NoSuchSection` | Use a section of the same project, or create it. |
| `NoSuchTask` | Check `taskId`. On a write, check `projectId` too: the task must be in that project. |
| `ManyTasksMatch` | Several of your tasks match the `taskId` you sent. `tasks` lists each one's full `taskId` and `title`: send the full id of the task you mean. |
| `NoSuchParentTask` | The parent must be a task in the same project. Pick another, or leave `parentId` out. |
| `ProjectAlreadyExists`, `SectionAlreadyExists`, `LabelAlreadyExists`, `TaskAlreadyExists` | Pick another id, or resend the original `commandId` if this was a retry. |
| `SectionOrderMismatch` | List every section exactly once. Its `sectionIds` holds the current order. |
| `NoSuchLabel` | Check `labelId` with `ProjectOutline`, or create the label. |
| `LabelNameTaken` | The label in `takenBy` already has that name, ignoring case. Use that one, bringing it back with `RestoreLabel` if it is `retired`, or pick another name. |
| `UnknownLabel` | No label has that name. `labels` lists the project's labels, each `{ name, description, retired }`: send one of those names. Using a name never creates a label. |
| `LabelIsRetired` | A retired label can't be added to more tasks. Pick another, or bring it back with `RestoreLabel`. |
| `LabelsShareGroup` | A task can have only one label from a group. `labels` lists the ones you sent from `group`: send one of them. |
| `LabelGroupConflict` | The tasks in `taskIds` would have two labels from `group`. Remove one of the two from each with `RemoveLabel`, which works on completed tasks too, or pick another group. |
| `TaskUnderItself` | A task can't be moved under itself or one of its subtasks. |
| `TaskIsCompleted` | Reopen the task with `ReopenTask` first. |
| `TaskNotOpen` | Only an open task can be started; this one is already in progress. |
| `TaskNotInProgress` | Only an in-progress task can be stopped. |
| `TaskNotCompleted` | Only a completed task can be reopened or given a revisit date. |
| `LevelNotInScale` | Use one of the levels in its `scale`. |
| `NoSuchPerson` | The person isn't in your people directory. Find them with `FindPeople`, or create them with `CreatePerson` (strong consistency) first. |
| `PersonAlreadyExists` | Pick another `personId`, or resend the original `commandId` if this was a retry. |
| `NoSuchSource` | Check `sourceId`, or the `sourceId` in `source`, with `ListSources`, or create the source with `CreateSource`. A write can only cite a source in your own space. |
| `SourceAlreadyExists` | Reuse that source, pick another `sourceId`, or resend the original `commandId` if this was a retry. |
| `SourceNotLinkedToProject`, `SourceNotLinkedToPerson` | The source isn't linked to that. The rejection lists what it is linked to (`projectIds` or `personIds`). A read can only be logged for a project the source is linked to: link it first with `LinkSourceToProject`. |
| `SourceKindHasNoReads` | Only `whatsapp` sources take reads. Its `kind` is the source's kind now: a source of another kind happens once, so there is nothing to resume and no read to log. |
| `ReadEndsBeforeItStarts` | `to` is before `from`, in a read or in the range of a `source`. Send the start as `from` and the last message as `to`; they may be equal. |
| `SourceKindHasNoMessages` | Only a `whatsapp` source takes `from` and `to` in `source`. Its `kind` is the cited source's kind: cite it by `sourceId` alone. |
| `NotWaitingOn` | The task isn't waiting on that. Its `waitingOn` lists what it is waiting on; send one of those as `on`. |
| `NotToAsk` | The task has nothing to ask that person. Its `toAsk` lists the people it does; send one of those as `personId`. |
| `TaskIsBlocked` | Complete the tasks in `openBlockers` (and `openSubtasks`, if listed) first, or, if the user says it can't wait, send it again with `force: true` and a `reason`. |
| `TaskHasOpenSubtasks` | Complete the tasks in `openSubtasks` first, or, if the user says it can't wait, send it again with `force: true` and a `reason`. |
| `ForceNeedsReason` | A forced write needs a `reason`. Send it again with one. |
| `TaskNotInProject` | `blocks` and `followUpOf` only link tasks in the same project. Check the id, or use `AddRelatesTo` for a task in another project. |
| `RelatedToItself` | Name two different tasks. |
| `BlocksCycle` | The blocker already waits on this task through `blocks`; `cycle` lists the chain. Remove one of its blocks first, or leave this one out. |
| `CompletionCycle` | The write would make a loop of blockers and subtasks, where each task has to complete before another. Completed tasks count. `cycle` starts at your `taskId`: each task can't complete before the next, and the last can't before the first. `needs` says whether the next task is its `blocker` or its `subtask`. Leave the write out, remove one of the blocks with `RemoveBlocker`, or use `MoveTask` to move a subtask in the loop to a parent outside it or to the top level. A completed task must be reopened before you change it, so prefer a change to one that isn't completed. |
| `NotBlockedBy`, `NotFollowUpOf`, `NotRelatedTo` | The task doesn't have that relation. The rejection lists the ones it has: send one of those. |
| `NoSuchNote`, `NoteAlreadyExists` | Check `noteId` with `TaskNotes`, or pick another id for a new note (resend the original `commandId` if this was a retry). |
| `NotAnFyi` | Only an FYI can be resolved; this is a plain note. |
| `NoteReplacesItself` | A note can't replace itself. Send the newer note as `replacedBy`, writing it with `AddNote` first. |
| `NoteAlreadyReplaced` | The note is already replaced by the note in `replacedBy`. To point to a newer note, replace that one instead. |
| `ReplacementIsReplaced` | The note sent as `replacedBy` (`noteId` here) is itself replaced by the note in `replacedBy`. Point at the current note: send that one as `replacedBy`. |
| `NoMatch` | `find` isn't in the text; it must match exactly, case included. Re-read the text (`TaskContext` or `TaskNotes`) and copy `find` from it exactly. |
| `ManyMatches` | `find` appears `matches` times. Make `find` longer, with text around it, so it matches once, or set `replaceAll: true` to replace every match. |
| `NoteWouldBeEmpty` | The replacement would leave the note empty. Keep some text, or write the current note with `AddNote` and mark this one with `ReplaceNote`. |
| `NoSuchUpload` | Nothing was uploaded under that `attachmentId`. Ask for a URL with `UploadUrl`, PUT the file before it expires, then attach it. |
| `UploadTooLarge` | The file is over 25 MB (`maxSize`, in bytes). Shrink or split it. |
| `UnsupportedFileType` | Only the types in `allowedTypes` can be attached. Convert the file, such as a screenshot to PNG. |
| `AttachmentAlreadyExists` | That `attachmentId` is already used in the project, by a note or a reference, or was deleted. Upload the file again under a new id. |
| `NoSuchAttachment` | The note has no such attachment; `attachments` lists the ones it has. |
| `ReferenceHasNoContent` | Send at least one of `url`, `files` and `body` with the `title`. |
| `NoSuchReference`, `ReferenceAlreadyExists` | Check `referenceId` against `references` in the rejection or `TaskContext`, or pick another id for a new reference (resend the original `commandId` if this was a retry). A removed reference keeps its id. |
| `NoSuchCursor` | Pass a `cursor` from an earlier page of the same log as `after`, or leave `after` out. |
| `CommandIdReused` | This `commandId` was already used for a different call. A retry must resend the same input; for a new write, use a new `commandId`. |
| `ConsistencyTimeout` | The write went through, but a view took over 10 seconds to catch up. Don't send it with a new `commandId`: resend it with the same `commandId` to get its receipt, or read the view again shortly. |
| `Unauthorized` | Not signed in. With the CLI, run `noteit login --url <server url>`. |
