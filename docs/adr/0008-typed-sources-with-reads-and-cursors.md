# Writes cite typed sources, and intake is tracked by reads and cursors

Agents do intake: they read a chat, a meeting or what the owner tells them, and turn it into tasks. A write used to say where it came from in a free-text `source` string, and an agent kept its place in a chat with an intake cursor in Agent state, a key/value store per project. Neither could be queried, checked or trusted: a string can't say which chat it means, and a cursor value says nothing about what was actually read. So where a write came from is now a **source**, an entity with a **kind**, and intake on a source is logged as **reads**, from which each project gets a **cursor**. This was settled in [#35](https://github.com/clakr/noteit/issues/35).

## Sources

- **A source is an entity in the space**, with an id the client chooses, a name and a kind. It links to projects and people. It belongs to the space, not to one project, because one chat can feed several projects. The agent picks the source a write cites by its `sourceId`.
- **Kinds are a fixed union.** Each kind decides what one source is, its fields, and whether it has reads:

  | Kind | One source is… | Reads? |
  |---|---|---|
  | `whatsapp` | one group or chat | yes |
  | `meeting` | one meeting | no |
  | `session` | one harness session, when the owner told the agent what to do | no |
  | `agent` | one harness session, when the agent decided on its own | no |
  | `relayed` | one thing the owner relayed from outside noteit, such as a phone call | no |

  Adding a kind needs a PR and a deploy. That's deliberate: each kind is a concrete rule with its own schema, not a convention an agent can stretch. Email kinds (Gmail, Outlook) come later, once there's a use case, and will probably work like `whatsapp`.
- **A meeting is one source, and has no reads.** It happens once, so there is nothing to resume.
- **An agent makes its own `session` and `agent` sources**, one of each per harness session, with the harness and session id, before its first write that cites them.
- **Each relayed thing is its own `relayed` source**, such as one phone call the owner reports.
- **`ChangeSourceKind` reclassifies a source**, for example from `relayed` to `phone_call` once that kind exists. It is a logged command: the history is kept, and every write that cites the source shows the new kind. Stored events are never rewritten, and there are no migration scripts.

## Reads and cursors

- **A read is `{ from, to }` in timestamps.** `to` is the last message the agent actually saw, not the time of the intake, so a read never claims more than was seen.
- **Every read is logged, including a read that finds nothing.** An empty read still moves the cursor, and shows the chat was checked.
- **Reads and cursors are per source and per project.** If two projects do intake on the same chat, each reads it separately, and neither project's view shows the other's reads. A chat often mixes several projects' work, and one project reading it says nothing about whether another project's messages were picked out.
- **The cursor is the furthest point read with no gaps.** After a read of 12/15–12/20, the next intake resumes at 12/20. A later read that leaves a gap doesn't move the cursor past it.
- **Only kinds with reads take them**, which today means `whatsapp`.
- **A read can be for one task** ([#87](https://github.com/clakr/noteit/issues/87)). It is logged with the task's id and shown with the project's reads, but doesn't move the cursor, since it didn't look for every kind of task.

## Provenance

- **Every write cites a typed source by id.** Free-text `source` is removed. Once [#46](https://github.com/clakr/noteit/issues/46) deploys, a write without a source is rejected, and so is one citing a missing source or another user's.
- **Old writes still decode.** A stored write with a string `source` decodes as a `relayed` source that keeps the text. Older writes with no source decode as they are.
- **A task cites only its own messages**: the narrow range it came from, not the whole read.
- **Reads don't list their tasks.** Each task points back to its source through its citation, so the link lives in one place.
- **The session reference stays.** `session` (`{ harness, sessionId }`) records who made the write; the source records where it came from. They often differ: a session can act on a WhatsApp message.
- **Nothing is quoted in noteit.** To find context, or keywords to search for, an agent re-reads the cited range in the chat itself when asked. The chat stays the one copy of the messages.

## Considered Options

- **Keep free-text `source`**: no new entity, but nothing can be checked, grouped or reclassified, and the same chat ends up described many ways.
- **Kinds as an open string**: adding one would need no deploy, but each agent would invent its own, and a kind couldn't have its own fields or decide whether it has reads.
- **Keep Agent state for intake cursors**: a cursor value with no log can't show what was read or where the gaps are. Reads replace it, and Agent state is dropped from the design.
- **One cursor per source, shared by projects**: simpler, but one project's intake would hide messages another project hasn't looked at yet.
- **Quote the messages a task came from**: easier to read later, but it copies private chats into noteit. A cited range is enough to find them again.
- **Rewrite stored events when a kind changes**: keeps old events tidy, but breaks the append-only log. `ChangeSourceKind` is logged instead.

## Consequences

- Before its first write in a harness session, an agent creates its `session` or `agent` source, and every write after that needs a `sourceId`.
- An intake loop is: get the project's cursor for the source, read the chat from it, log the read (even when empty), and cite the messages' range on each task made from it.
