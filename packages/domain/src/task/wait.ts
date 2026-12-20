import * as Schema from "effect/Schema";
import { PersonId } from "../people/person.id.ts";
import { FollowUpDate } from "./follow-up-date.ts";

export const WaitTarget = Schema.Union([
  Schema.TaggedStruct("Person", { personId: PersonId }),
  Schema.TaggedStruct("Text", { text: Schema.NonEmptyString }),
]).annotate({
  description:
    'Either {"_tag":"Person","personId":"<person id>"} or {"_tag":"Text","text":"<what it waits on>"}.',
});
export type WaitTarget = typeof WaitTarget.Type;

export const Wait = Schema.Struct({ on: WaitTarget, followUpOn: Schema.NullOr(FollowUpDate) });
export type Wait = typeof Wait.Type;

export const sameTarget = (a: WaitTarget, b: WaitTarget): boolean =>
  a._tag === "Person"
    ? b._tag === "Person" && a.personId === b.personId
    : b._tag === "Text" && a.text === b.text;
