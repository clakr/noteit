import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { ProjectId } from "../project/project.id.ts";
import { Session } from "../session.middleware.ts";
import { TaskId } from "../task/task.id.ts";
import { UserId } from "../user/user.id.ts";
import { Provenance } from "./provenance.ts";

/**
 * What a write was aimed at: a space, the project in it when there is one
 * (a write to the people directory has none), and the task in that project.
 */
export const WriteTarget = Schema.Struct({
  spaceId: UserId,
  projectId: Schema.NullOr(ProjectId),
  taskId: Schema.NullOr(TaskId),
});
export type WriteTarget = typeof WriteTarget.Type;

const RejectedWriteFields = {
  /** The rejected command's id, when its sender chose one. */
  commandId: Schema.NullOr(Schema.String),
  command: Schema.NonEmptyString,
  target: WriteTarget,
  /** The rejection exactly as its sender received it. */
  rejection: Schema.JsonObject,
};

export class WriteRejected extends Domain.Event("WriteRejected", {
  ...RejectedWriteFields,
  actor: Actor,
  ...Provenance,
}) {}

/**
 * Record a write that was rejected, in the space of the actor who sent it.
 * A rejected command records nothing itself, so the Api's middleware sends
 * this for it. Never served to agents.
 */
export class RecordRejectedWrite extends Domain.Command("RecordRejectedWrite", {
  middleware: [Session],
  input: { spaceId: UserId, ...RejectedWriteFields, ...Provenance },
  events: [WriteRejected],
  rejects: [],
}) {}
