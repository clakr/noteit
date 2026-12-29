import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { TaskActivity, taskActivityKey } from "../activity/task-activity.view.ts";
import { Session } from "../session.middleware.ts";
import { taskReader } from "../task/locate-task.ts";
import { ManyTasksMatch } from "../task/many-tasks-match.rejection.ts";
import { NoSuchTask } from "../task/no-such-task.rejection.ts";
import { TaskIdOrShort } from "../task/task.id.ts";
import { toolDescription } from "../tool-description.ts";
import { ShownNote, showNotes } from "./shown-note.ts";

export class TaskNotes extends Domain.Query(
  "TaskNotes",
  {
    input: { taskId: TaskIdOrShort },
    success: Schema.Struct({ notes: Schema.Array(ShownNote) }),
    waitsFor: [TaskActivity],
    middleware: [Session],
    rejects: [NoSuchTask, ManyTasksMatch],
  },
  {
    description: toolDescription(
      "A task's notes, oldest first, each { noteId, body, late, attachments, fyi, replacedBy, addedAt, editedAt }. " +
        "late is true for a note written after the task was completed. Each attachment is { attachmentId, fileName, contentType, size, deleted }. " +
        'fyi is null for a plain note, and { to, status } for an FYI, with status "open" or "resolved". ' +
        "replacedBy is null for a current note, and the id of the note that replaces it once ReplaceNote marked it out of date. " +
        "addedAt is when the note was added and editedAt when its body was last edited (null if never), as ISO-8601 UTC date-times. " +
        "Earlier versions of a note are in TaskActivityLog.",
      "notes",
      { taskId: "<task id>" },
    ),
  },
) {}

export const TaskNotesLive = TaskNotes.toLayer(
  Effect.gen(function* () {
    const logs = yield* TaskActivity;
    const readTask = yield* taskReader;
    return Effect.fn(function* ({ taskId: sent }) {
      const { spaceId, projectId, taskId, task } = yield* readTask(sent);
      const log = yield* logs.get(taskActivityKey(spaceId, projectId, taskId)).pipe(Effect.orDie);
      return { notes: showNotes(task.notes, log) };
    });
  }),
);
