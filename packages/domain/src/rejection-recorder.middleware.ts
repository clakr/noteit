import * as Domain from "@alchemy.run/domain";
import { Consistency } from "@alchemy.run/domain/Command";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import * as Schema from "effect/Schema";
import { Provenance, provenanceOf } from "./activity/provenance.ts";
import { RecordRejectedWrite } from "./activity/record-rejected-write.command.ts";
import { RejectedWrites } from "./activity/rejected-writes.aggregate.ts";
import { rejectedWriteLog, TaskActivity } from "./activity/task-activity.view.ts";
import { CurrentActor } from "./current-actor.context.ts";
import { ProjectId } from "./project/project.id.ts";
import { Session } from "./session.middleware.ts";
import { TaskId } from "./task/task.id.ts";
import { UserId } from "./user/user.id.ts";

/**
 * Records each write the model rejects in the activity log of the actor's
 * space. A rejected command records nothing itself, so its rejection is
 * recorded here, around it. Needs the current actor, so it comes after
 * Session. A write sent with strong consistency is answered once its task's
 * log shows the rejection, as an applied one is once the log shows its events.
 * If the rejection can't be recorded, the sender still gets the rejection and
 * the failure goes to the Worker's logs.
 */
export class RejectionRecorder extends RpcMiddleware.Service<
  RejectionRecorder,
  { requires: CurrentActor }
>()("noteit/RejectionRecorder") {}

/** The middleware of every write an agent sends. */
export const WriteMiddleware = [Session, RejectionRecorder] as const;

/** What a write's payload says about where it was aimed and why. */
const WritePayload = Schema.Struct({
  commandId: Schema.optional(Schema.String),
  consistency: Schema.optional(Consistency),
  input: Schema.Struct({
    spaceId: UserId,
    projectId: Schema.optionalKey(ProjectId),
    taskId: Schema.optionalKey(TaskId),
    ...Provenance,
  }),
});

/** Failures of a write that aren't the model refusing it. */
const NotARejection = Schema.Union([Domain.CommandIdReused, Domain.ConsistencyTimeout]);

/**
 * A rejection as its sender receives it on the wire. An RPC's error schema
 * is typed as any schema, but a command's rejections are plain data that
 * need no services to encode.
 */
const encodeRejection = (errors: Schema.Top, rejection: unknown) =>
  Schema.encodeUnknownEffect(Schema.toCodecJson(errors as Schema.Codec<unknown, unknown>))(
    rejection,
  ).pipe(Effect.flatMap(Schema.decodeUnknownEffect(Schema.JsonObject)));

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
                const rejection = yield* encodeRejection(rpc.errorSchema, error);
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
                    ...provenanceOf(input),
                  }),
                );
                const log = rejectedWriteLog(actor.userId, target);
                // The rejection is recorded either way: a slow log never stands in for it.
                if (consistency === "strong" && log !== undefined) {
                  yield* activity
                    .get(log, { atLeast: receipt })
                    .pipe(Effect.catchTag("ConsistencyTimeout", () => Effect.void));
                }
              }).pipe(
                // The sender acts on the rejection, so a failed recording never hides it.
                Effect.catchCause((cause) =>
                  Effect.logWarning("Could not record a rejected write", cause),
                ),
              ),
        ),
      );
  }),
);
