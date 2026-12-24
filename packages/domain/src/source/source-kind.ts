import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import type { SessionReference } from "../activity/session-reference.ts";
import { CalendarDay } from "../calendar-day.ts";

const HarnessSessionFields = {
  harness: Schema.NonEmptyString,
  sessionId: Schema.NonEmptyString,
};

const sourceKinds = (days: {
  readonly meeting: typeof CalendarDay;
  readonly relayed: typeof CalendarDay;
}) =>
  Schema.Union([
    Schema.TaggedStruct("whatsapp", {}).annotate({ description: "One WhatsApp group or chat." }),
    Schema.TaggedStruct("meeting", {
      date: days.meeting,
    }).annotate({ description: "One meeting." }),
    Schema.TaggedStruct("session", HarnessSessionFields).annotate({
      description: "One harness session, when the owner told the agent what to do.",
    }),
    Schema.TaggedStruct("agent", HarnessSessionFields).annotate({
      description: "One harness session, when the agent decided on its own.",
    }),
    Schema.TaggedStruct("relayed", {
      date: days.relayed,
    }).annotate({
      description: "One thing the owner relayed from outside noteit, such as a phone call.",
    }),
  ]);

export const SourceKind = sourceKinds({ meeting: CalendarDay, relayed: CalendarDay });
export type SourceKind = typeof SourceKind.Type;

export const SourceKindInput = sourceKinds({
  meeting: CalendarDay.annotateKey({ description: "The day of the meeting, as YYYY-MM-DD." }),
  relayed: CalendarDay.annotateKey({ description: "The day the owner relayed it, as YYYY-MM-DD." }),
});

export const sameKind = Schema.toEquivalence(SourceKind);

export const hasReads = (kind: SourceKind): boolean => kind._tag === "whatsapp";

export const sessionOf = (kind: SourceKind): Option.Option<SessionReference> =>
  kind._tag === "session" || kind._tag === "agent"
    ? Option.some({ harness: kind.harness, sessionId: kind.sessionId })
    : Option.none();
