import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { UserId } from "../user/user.id.ts";
import { attribution } from "./provenance.ts";
import { RecordRejectedWrite, WriteRejected } from "./record-rejected-write.command.ts";

/** The writes rejected in one space, keyed by the space's id: the activity no project records. */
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
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
  },
  evolve: {
    WriteRejected: (state) => state,
  },
}) {}
