import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import * as Schema from "effect/Schema";
import { HarnessSession } from "./activity/harness-session.context.ts";
import { SessionReference } from "./activity/session-reference.ts";

export const SessionHeader = "x-noteit-session";

const SessionJson = Schema.fromJsonString(SessionReference);

export const encodeSessionHeader: (session: SessionReference) => string =
  Schema.encodeSync(SessionJson);

const decodeSessionHeader = (value: string | undefined): Option.Option<SessionReference> =>
  value === undefined ? Option.none() : Schema.decodeUnknownOption(SessionJson)(value);

export class HarnessSessionLookup extends RpcMiddleware.Service<HarnessSessionLookup>()(
  "noteit/HarnessSessionLookup",
) {}

export const HarnessSessionLookupLive = Layer.succeed(HarnessSessionLookup, (effect, { headers }) =>
  Option.match(decodeSessionHeader(headers[SessionHeader]), {
    onNone: () => effect,
    onSome: (session) => Effect.provideService(effect, HarnessSession, session),
  }),
);
