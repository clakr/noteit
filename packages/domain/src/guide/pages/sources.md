# Sources

A source is where writes come from: one WhatsApp chat, one meeting, one harness session or one thing the owner relayed. It lives in your space, not in one project, because one chat can feed several projects. It has a `sourceId` you choose, a `name`, a `kind`, and links to your projects (`projectIds`) and people (`personIds`).

`kind` is one of these, and each needs its own fields:

| Kind | One source is… | Fields |
|---|---|---|
| `whatsapp` | one group or chat | none |
| `meeting` | one meeting | `date`, the day of the meeting, `YYYY-MM-DD` |
| `session` | one harness session, when the owner told you what to do | `harness`, `sessionId` |
| `agent` | one harness session, when you decided on your own | `harness`, `sessionId` |
| `relayed` | one thing the owner relayed from outside noteit, such as a phone call | `date`, the day the owner relayed it, `YYYY-MM-DD` |

Send it as `{ "_tag": "<kind>", ...fields }`, such as `{ "_tag": "meeting", "date": "2027-06-01" }`.

- Before creating a source, call `ListSources` and reuse the source if it is there. Otherwise `CreateSource`, with optional starting `projectIds` and `personIds`.
- You create your own `session` and `agent` sources, one of each per harness session, with your harness and session id. Create one before your first write in that session that cites it.
- Each relayed thing, such as one phone call the owner tells you about, is its own `relayed` source.
- `LinkSourceToProject`, `UnlinkSourceFromProject`, `LinkSourceToPerson` and `UnlinkSourceFromPerson` change its links. Linking one already linked changes nothing. A person must be in your directory: create them with `"consistency": "strong"` first.
- `ChangeSourceKind` reclassifies a source, with all of the new kind's fields. The change is logged, and `GetSource` lists every kind the source has had in `kindHistory`. Every write that cites the source shows its new kind.

```sh
noteit api list-sources --space-id <your userId>
noteit api create-source --json '{"input":{"spaceId":"<your userId>","sourceId":"<new id>","name":"<harness name> session <session id>","kind":{"_tag":"session","harness":"<harness name>","sessionId":"<session id>"},"projectIds":["<project id>"]}}'
noteit api change-source-kind --json '{"input":{"spaceId":"<your userId>","sourceId":"<source id>","kind":{"_tag":"meeting","date":"2027-06-01"},"reason":"<why>","source":{"sourceId":"<your session source id>"}}}'
noteit api get-source --space-id <your userId> --source-id <source id>
```

## Reads and the intake loop

A read is one pass over a `whatsapp` source for one project, `{ from, to }`, both ISO-8601 UTC date-times such as `2027-06-01T09:00:00Z`. `to` is the time of the last message you actually saw, never the time you read, so a read never claims more than you saw. Only `whatsapp` sources take reads; the other kinds happen once, so there is nothing to resume.

Reads and cursors are per source and per project. A project's **cursor** on a source is the furthest point it has read with no gaps: after reads of 12/15–12/20 and 12/22–12/25 it stays at 12/20 until a read covers 12/20–12/22. Two projects that read the same chat each keep their own reads, and a project never sees another project's.

To do intake on a chat for a project:

1. Call `GetProjectReads` for the project, and take the `cursor` of the chat's source. It is `null` before the project's first read of that source: ask the owner where to start.
2. Read the chat from the cursor, and make the project's tasks from what you find. Each task cites the chat with the range of the messages it came from: `"source": { "sourceId": "<chat id>", "from": "<first message>", "to": "<last message>" }`.
3. Log the read with `LogRead`: `from` is the cursor, `to` the last message you saw. Log it even when you found nothing for the project, with `to` as far as you read: an empty read still moves the cursor, and shows the chat was checked. The read itself cites your `session` or `agent` source.

A read done for one task alone, such as a search for one detail, is logged with that task's `forTaskId`. It shows in `GetProjectReads` with the rest but doesn't move the cursor, so intake still starts there. `TaskContext` lists a task's reads. If the task is open, the read also starts it as `StartTask` would, unless it or an ancestor it would start is blocked.

```sh
noteit api get-project-reads --space-id <your userId> --project-id <project id>
noteit api create-task --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<new id>","title":"Send the client the quote","source":{"sourceId":"<chat id>","from":"2027-06-02T10:15:00Z","to":"2027-06-02T10:40:00Z"}}}'
noteit api log-read --json '{"input":{"spaceId":"<your userId>","sourceId":"<chat id>","projectId":"<project id>","from":"2027-06-01T09:00:00Z","to":"2027-06-03T17:45:00Z","source":{"sourceId":"<your agent source id>"}}}'
```

## Calls

### Commands

- `CreateSource` (`sourceId`, `name`, `kind`): add a source.
- `LinkSourceToProject` (`sourceId`): link it to a project.
- `UnlinkSourceFromProject` (`sourceId`): unlink it.
- `LinkSourceToPerson` (`sourceId`, `personId`): link it to a person.
- `UnlinkSourceFromPerson` (`sourceId`, `personId`): unlink them.
- `ChangeSourceKind` (`sourceId`, `kind`): reclassify it. Sending the kind it already has changes nothing.
- `LogRead` (`sourceId`, `from`, `to`): log a read of a chat.

### Queries

- `ListSources`: your sources.
- `GetSource` (`sourceId`): one source and its kinds.
- `GetProjectReads`: reads and cursors.
