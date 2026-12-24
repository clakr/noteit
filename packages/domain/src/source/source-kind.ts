import * as Schema from "effect/Schema";
import { CalendarDay } from "../calendar-day.ts";

const HarnessSessionFields = {
  harness: Schema.NonEmptyString,
  sessionId: Schema.NonEmptyString,
};

export const SourceKind = Schema.Union([
  Schema.TaggedStruct("whatsapp", {}).annotate({ description: "One WhatsApp group or chat." }),
  Schema.TaggedStruct("meeting", {
    date: CalendarDay.annotateKey({ description: "The day of the meeting, as YYYY-MM-DD." }),
  }).annotate({ description: "One meeting." }),
  Schema.TaggedStruct("session", HarnessSessionFields).annotate({
    description: "One harness session, when the owner told the agent what to do.",
  }),
  Schema.TaggedStruct("agent", HarnessSessionFields).annotate({
    description: "One harness session, when the agent decided on its own.",
  }),
  Schema.TaggedStruct("relayed", {
    date: CalendarDay.annotateKey({ description: "The day the owner relayed it, as YYYY-MM-DD." }),
  }).annotate({
    description: "One thing the owner relayed from outside noteit, such as a phone call.",
  }),
]);
export type SourceKind = typeof SourceKind.Type;

export const sameKind = Schema.toEquivalence(SourceKind);

export const hasReads = (kind: SourceKind): boolean => kind._tag === "whatsapp";
