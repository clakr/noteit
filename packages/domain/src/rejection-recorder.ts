import * as Domain from "@alchemy.run/domain";
import { Consistency } from "@alchemy.run/domain/Command";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { OptionalProvenance, provenanceOf, withHarnessSession } from "./activity/provenance.ts";
import { RecordRejectedWrite } from "./activity/record-rejected-write.command.ts";
import { RejectedWrites } from "./activity/rejected-writes.aggregate.ts";
import { rejectedWriteLog, TaskActivity } from "./activity/task-activity.view.ts";
import { AgentApi } from "./agent-api.api.ts";
import { CurrentActor } from "./current-actor.context.ts";
import { ProjectId } from "./project/project.id.ts";
import { RejectionRecorder } from "./rejection-recorder.middleware.ts";
import { TaskId } from "./task/task.id.ts";
import { UserId } from "./user/user.id.ts";

const WritePayload = Schema.Struct({
  commandId: Schema.optional(Schema.String),
  consistency: Schema.optional(Consistency),
  input: Schema.Struct({
    spaceId: UserId,
    projectId: Schema.optionalKey(ProjectId),
    taskId: Schema.optionalKey(TaskId),
    ...OptionalProvenance,
  }),
});

const NotARejection = Schema.Union([Domain.CommandIdReused, Domain.ConsistencyTimeout]);

const encodeRejection = (rejection: unknown) =>
  Schema.encodeUnknownEffect(Schema.toCodecJson(AgentApi.rejections))(rejection).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(Schema.JsonObject)),
  );

export const RejectionRecorderLive = Layer.effect(
  RejectionRecorder,
  Effect.gen(function* () {
    const rejectedWrites = yield* RejectedWrites;
    const activity = yield* TaskActivity;
    return (effect, { rpc, payload }) =>
      effect.pipe(
        Effect.tapError((error) =>
          Schema.is(NotARejection)(error)
            ? Effect.void
            : Effect.gen(function* () {
                const { commandId, consistency, input } =
                  yield* Schema.decodeUnknownEffect(WritePayload)(payload);
                const rejection = yield* encodeRejection(error);
                const actor = yield* CurrentActor;
                const target = {
                  spaceId: input.spaceId,
                  projectId: input.projectId ?? null,
                  taskId: input.taskId ?? null,
                };
                const receipt = yield* rejectedWrites.send(
                  new RecordRejectedWrite({
                    spaceId: actor.userId,
                    commandId: commandId ?? null,
                    command: rpc._tag,
                    target,
                    rejection,
                    ...provenanceOf(yield* withHarnessSession(input)),
                  }),
                );
                const log = rejectedWriteLog(actor.userId, target);
                if (consistency === "strong" && log !== undefined) {
                  yield* activity
                    .get(log, { atLeast: receipt })
                    .pipe(Effect.catchTag("ConsistencyTimeout", () => Effect.void));
                }
              }).pipe(
                Effect.catchCause((cause) =>
                  Effect.logWarning("Could not record a rejected write", cause),
                ),
              ),
        ),
      );
  }),
);
