# noteit

An agent-first task tracker in which each user has their own space. Agents do most of the writing; people mostly read and decide.

## Work

**Project**:
A named area of work that owns its sections, tasks, priority scale, rules and labels.
_Avoid_: Category, workspace

**Section**:
A named grouping of tasks within a project, used for categorising, not for status.
_Avoid_: Column, bucket, list

**Task**:
A unit of work in one project. It may have a parent task and sits in at most one section of its project.
_Avoid_: Todo, item, issue, ticket

**Task index**:
One user's record of which project each of their tasks is in, so a task can be found from its full or short id alone.
_Avoid_: Task registry, task directory

**Short task id**:
The first 8 characters of a task's id, such as `1a2b3c4d`, which people use to refer to it. Reads of one task and the web app's task addresses take it in place of the full id. Several tasks can share one; the read then lists them.
_Avoid_: Task number, id prefix, short code

**Subtask**:
A task that has a parent task. Subtasks nest to any depth, and a subtask's section is independent of its parent's.
_Avoid_: Child item, checklist item

**Sibling task**:
A task with the same parent as another task. Top-level tasks have no siblings.
_Avoid_: Peer task, neighbour

**Description**:
The Markdown body of a task that holds its context.
_Avoid_: Body, details

**Task status**:
Where a task stands: open, in progress or completed.
_Avoid_: State, stage, column

**In progress**:
The status of a task someone has started and not yet stopped or completed. A started task stays in progress, even while its work is parked; stop is for a task started by mistake.
_Avoid_: Doing, active, started

**Start**:
Moving an open task to in progress. Starting a subtask also starts its open ancestors, each as its own start. Starting a task, or an ancestor it starts, with an open blocker needs a forced override, but a start on a read skips a blocked task instead.
_Avoid_: Begin, pick up

**Stop**:
Moving an in-progress task back to open without completing it, with a reason. Its ancestors stay in progress.
_Avoid_: Pause, unstart

**Reopen**:
Returning a completed task to open, which is the only way to edit it again. A write that leaves a task that isn't completed under a completed ancestor reopens that ancestor, as its own reopen.
_Avoid_: Uncomplete, undo

**Outcome**:
Markdown given when completing a task, saying what came of it: what was done, what was decided. It is shown with the task's completion until the task is reopened, and can't be edited afterwards; a late note adds to it.
_Avoid_: Result, summary

**Resolution**:
How a completed task ended: done, the default, when its work was done, or not planned when it was dropped without being done. It is kept with the task's completion until the task is reopened, and each completion in the activity log keeps its own. Not planned follows the same rules as done.
_Avoid_: Cancelled, won't do, closed reason

**Revisit**:
The day to check a completed task again, given as a calendar day when completing it or set later as a late note. Reopening clears it. It is shown in queries; nothing sends a reminder.
_Avoid_: Reminder, recheck, due date

**Open subtask**:
A subtask, at any depth, that isn't completed. A task with one can't be completed without a forced override.
_Avoid_: Pending subtask, unfinished child

**Ready task**:
An open task, not in progress, with no open blocker and nothing it is still waiting on.
_Avoid_: Actionable, unblocked

**Open tasks**:
The Show choice on a project page for every task that isn't completed, in-progress ones included. It is wider than the open status.
_Avoid_: Active tasks, incomplete tasks

**Not started**:
The Show choice on a project page for tasks whose status is open, blocked and waiting ones included. It is wider than ready tasks.
_Avoid_: To do, unstarted, backlog

## Users

**User**:
Someone who signs in to noteit. Each user has their own space, which no other user can see or change.
_Avoid_: Owner, account, member, tenant

**Space**:
Everything one user has: their projects, their people directory, their task index and their activity log. A project lives in the space of the user who created it.
_Avoid_: Workspace, tenant, account

**Login provider**:
A service a user signs in through, such as GitHub. A user is created the first time someone signs in through one.
_Avoid_: Identity provider, IdP, auth provider

**Login identity**:
Who someone is at a login provider. Each login identity belongs to one user.
_Avoid_: Account, login, external id

**Profile**:
A user's display name, handle, public email and avatar, copied from their login provider each time they sign in. The handle is their username at the provider; the email is there only when they made it public there. Nobody edits it in noteit.
_Avoid_: Account details, user info, bio

**Agent client**:
An agent, such as a harness or the CLI, that a user has let act for them. Each one signs in separately, so its writes can be told apart.
_Avoid_: App, integration, token

**Browser sign-in**:
A browser signed in to the web app as a user, named by an `HttpOnly` cookie. It lasts a fixed 30 days, and signing out ends it at once. Its calls name the web app as their client.
_Avoid_: Session, login session

## People

**Person**:
Someone tasks and notes refer to, such as a client or a collaborator. A person belongs to one user, not to one project, and is not a user of the app.
_Avoid_: Contact, user, person label

**People directory**:
One user's people, kept apart from their projects so one person can be involved in several of them. Tasks may only refer to people in their user's own directory.
_Avoid_: Contacts, address book, people list

**Requested by**:
The people a task is for or who asked for it.
_Avoid_: Stakeholder label, owner, client

## Priority

**Priority scale**:
The ordered list of priority levels a project uses. The app has a default scale; a project may replace it with its own.
_Avoid_: Priority set, priority schema

**Priority level**:
One named step on a priority scale, such as `p1` or `high`. Every task has exactly one.
_Avoid_: Rank, importance

**Untriaged**:
The level that every scale's new tasks default to. It means the priority hasn't been decided yet, and it sits outside the scale's deliberate levels.
_Avoid_: Medium, none, unset, default priority

**Reprioritisation**:
Changing a project's priority scale together with a new level for every affected task. Tasks are mapped by position, or chosen one by one where position doesn't fit.
_Avoid_: Migration, rescale

## Relations

**Relation**:
A typed, directed link between a task and another task or a person.
_Avoid_: Link, dependency

**Blocks**:
A relation meaning the blocking task must be completed before the blocked task can be started or completed. Only a forced override with a reason gets past it.
_Avoid_: Depends on, blocked-by label

**Blocker**:
A task that blocks another. It is open while it isn't completed, and only an open blocker stops the blocked task.
_Avoid_: Dependency, prerequisite

**Blocked task**:
A task with at least one open blocker.
_Avoid_: Stuck, on hold

**Waiting on**:
A relation from a task to a person, or to something described in text, that the task cannot move without. It may have a follow-up date. A question not asked yet is a to ask, not a wait.
_Avoid_: Waiting section, on hold, pending

**To ask**:
A link from a task to a person in the directory, for a question still to ask them; the task holds the question. Asking turns it into waiting on them. It isn't requested by, which is who asked us. A task with a to ask can still be ready.
_Avoid_: Pending question, follow-up, waiting on

**Follow-up date**:
The day to chase a waiting-on relation, given as a calendar day. It is shown in queries; nothing sends a reminder.
_Avoid_: Due date, reminder, deadline

**Follow-up of**:
A relation meaning the task exists because of another task in the same project. It carries a kind: split, side effect or replaces.
_Avoid_: Split from, raised after, replaces, parent effort

**Relates to**:
A context-only relation between two tasks with no ordering, which may cross projects.
_Avoid_: See also, linked task

**Completion cycle**:
A loop of blockers and subtasks in which each task has to complete before another, so none can complete without a forced override: a parent can't complete before its subtasks, nor a task before its blockers. A write that would make one is rejected, and completed tasks count.
_Avoid_: Deadlock, circular dependency

**Connections**:
Everything that ties a task to other tasks and people: its parent chain, sibling tasks, subtasks and relations. Requested by is not a connection.
_Avoid_: Family, links, graph

**Forced override**:
Completing or starting a task despite an open blocker, or completing one despite an open subtask, with a mandatory reason. The activity log records the blockers and subtasks it went past.
_Avoid_: Skip, bypass

## Notes

**Note**:
Content written on a task by a person or an agent, optionally with attachments. It is not a record of changes.
_Avoid_: Comment, change log entry

**FYI**:
A note addressed to one or more people that stays open until it is resolved, meaning they have been told.
_Avoid_: For <person>, FYI for <person>, message

**Replaced note**:
A note marked out of date by a newer note on the same task. It keeps its body and its place, and names the note that replaces it.
_Avoid_: Superseded note, outdated note, deleted note

**Late note**:
A note, a change to one (such as an edit or a replacement), an FYI resolution, an incoming relation, a revisit date, a reference added or removed, a label removed, or a wait or to ask cleared, that reached its task after the task was completed. It is allowed, and flagged.
_Avoid_: Post-completion comment

**Attachment**:
A file belonging to a note or a reference, such as a screenshot used as evidence: an image or a PDF. Deleting one removes the file and keeps the record that it existed.
_Avoid_: Upload, file comment

**Upload URL**:
A short-lived presigned URL that lets an agent PUT one file for an attachment straight into storage, before attaching it to a note or a reference. The CLI's `noteit attach` and `noteit reference` ask for one and use it themselves, so the agent never sees it.
_Avoid_: Upload link, signed link

## References

**Reference**:
Material a task's work drew on, such as a brand's website or a file it sent, kept so its data can be traced and reused. It has a title and any of a link, files and a body, which may copy the material's words. It is not a source, which is where a write came from.
_Avoid_: Resource, attachment, citation, source

## Rules

**Rule**:
A declared invariant on a project's open tasks, such as "requested by the client means priority high". A rule only ever rejects writes that break it; it never fixes anything itself.
_Avoid_: Automation, auto-fix, convention

**Violation**:
An open task that breaks a rule. A rule cannot be activated while any violation exists.
_Avoid_: Drift, inconsistency

## History

**Activity log**:
The append-only record of every write to the app, including rejected writes and forced overrides.
_Avoid_: Change log comments, audit comments

**Actor**:
Who made a write: a user, or one of that user's agent clients.
_Avoid_: Author, user

**Reason**:
An optional explanation on a write, given when the why isn't obvious from the change itself.
_Avoid_: Justification, commit message

**Session reference**:
The agent harness and session that made a write, and for a subagent the session that started it (its parent session). It records who made the write, while the write's source records where it came from. When the write sends none, the CLI fills it from the harness, or else it comes from a cited `session` or `agent` source; one the write sends replaces it whole.
_Avoid_: Trace id; "session" for a browser's sign-in (that's a browser sign-in)

**Context**:
Everything relevant to one task, person or project gathered in a single read: the item, its tree, relations, notes and activity.
_Avoid_: Dump, summary

**Day**:
What happened in a space on one calendar day in the user's timezone: the tasks created, the tasks completed and the notes added that day. A task reopened later still counts as completed on its day.
_Avoid_: Journal, timeline, daily log

**Active day**:
A calendar day whose Day has at least one entry.
_Avoid_: Busy day, event day

## Sources

**Source**:
Where writes come from, such as one WhatsApp chat, one meeting or one phone call the user relayed. It belongs to the user's space, has a kind, links to projects and people, and every write cites one.
_Avoid_: Origin, channel, free-text source, quoted comment

**Citation**:
A write's link to the source it came from. A citation of a source with reads can name the range of messages the write came from.
_Avoid_: Quote, free-text source

**Source kind**:
What sort of thing a source is, from a fixed list: `whatsapp`, `meeting`, `session`, `agent` or `relayed`. The kind decides what one source covers and whether it has reads.
_Avoid_: Source type, channel

**Read**:
One intake pass over a source for a project, from one time to the last message the agent actually saw. A read that finds nothing is still a read. A read can be for one task, and then it doesn't move the cursor; a read for an open task starts it.
_Avoid_: Sync, scan, intake run

**Cursor**:
The furthest point a project has read a source with no gaps, where its next read starts.
_Avoid_: Intake cursor, bookmark, agent state

## Agents

**Guide version**:
A short code for the current text of the guide agents read. It changes when any page but `changes` does, so an agent can tell that the guide it read is out of date.
_Avoid_: Version, revision

**Delegation**:
Handing a task to an agent run, which moves through scoped, approved, in progress, needs you and done.
_Avoid_: Assignment, job

**Label**:
A named mark that a project defines and puts on its tasks, for what sections, people, priority and relations don't cover, such as who can pick a task up. It has a description that says when to use it. A task can have several.
_Avoid_: Tag, prefixed label

**Label group**:
A set of a project's labels of which a task can have only one at a time, such as its triage roles. Adding a second replaces the first.
_Avoid_: Scoped label, label category, exclusive label

**Retired label**:
A label that can't be added to more tasks. Tasks that have it keep it, and it can be brought back.
_Avoid_: Deleted label, archived label
