import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { UserId } from "../user/user.id.ts";
import { CurrentActor } from "../current-actor.context.ts";
import { provenanceOf } from "./provenance.ts";
import { RecordRejectedWrite, WriteRejected } from "./record-rejected-write.command.ts";

export class RejectedWrites extends Domain.Aggregate("RejectedWrites", {
  id: UserId,
  state: Schema.Struct({}),
  initial: {},
  commands: [RecordRejectedWrite],
  keyOf: (cmd) => cmd.spaceId,
  decide: {
    RecordRejectedWrite: Effect.fn(function* (_, cmd) {
      return [
        new WriteRejected({
          commandId: cmd.commandId,
          command: cmd.command,
          target: cmd.target,
          rejection: cmd.rejection,
          actor: yield* CurrentActor,
          ...provenanceOf(cmd),
        }),
      ];
    }),
  },
  evolve: {
    WriteRejected: (state) => state,
  },
}) {}
