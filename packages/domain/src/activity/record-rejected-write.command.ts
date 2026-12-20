import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { ProjectId } from "../project/project.id.ts";
import { Session } from "../session.middleware.ts";
import { TaskId } from "../task/task.id.ts";
import { UserId } from "../user/user.id.ts";
import { OptionalProvenance, RecordedProvenance } from "./provenance.ts";

export const WriteTarget = Schema.Struct({
  spaceId: UserId,
  projectId: Schema.NullOr(ProjectId),
  taskId: Schema.NullOr(TaskId),
});
export type WriteTarget = typeof WriteTarget.Type;

const RejectedWriteFields = {
  commandId: Schema.NullOr(Schema.String),
  command: Schema.NonEmptyString,
  target: WriteTarget,
  rejection: Schema.JsonObject,
};

export class WriteRejected extends Domain.Event("WriteRejected", {
  ...RejectedWriteFields,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class RecordRejectedWrite extends Domain.Command("RecordRejectedWrite", {
  middleware: [Session],
  input: { spaceId: UserId, ...RejectedWriteFields, ...OptionalProvenance },
  events: [WriteRejected],
  rejects: [],
}) {}
