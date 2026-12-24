import * as Schema from "effect/Schema";
import * as SchemaGetter from "effect/SchemaGetter";
import { SourceId } from "./source.id.ts";
import { SourceKind } from "./source-kind.ts";

const CitedRange = {
  from: Schema.optionalKey(Schema.DateTimeUtc),
  to: Schema.optionalKey(Schema.DateTimeUtc),
};

export const Citation = Schema.Struct({
  sourceId: SourceId,
  from: CitedRange.from.annotateKey({
    description: "With to: the first message cited, in ISO-8601 UTC. whatsapp only.",
  }),
  to: CitedRange.to.annotateKey({
    description: "With from: the last message cited, in ISO-8601 UTC. whatsapp only.",
  }),
})
  .annotate({
    description: "Where this write came from; read the guide's Say why.",
  })
  .check(
    Schema.makeFilter(
      (citation) =>
        (citation.from === undefined) === (citation.to === undefined) ||
        "Send both from and to, or neither.",
    ),
  );
export type Citation = typeof Citation.Type;

export const RelayedText = Schema.TaggedStruct("Relayed", { text: Schema.String }).annotate({
  description: "A write from before sources, which gave where it came from as free text.",
});
export type RelayedText = typeof RelayedText.Type;

const FreeTextSource = Schema.String.pipe(
  Schema.decodeTo(RelayedText, {
    decode: SchemaGetter.transform((text: string) => ({ _tag: "Relayed" as const, text })),
    encode: SchemaGetter.transform((relayed: RelayedText) => relayed.text),
  }),
);

export const RecordedCitation = Schema.Union([Citation, FreeTextSource]);
export type RecordedCitation = typeof RecordedCitation.Type;

export const ShownCitation = Schema.Union([
  Schema.TaggedStruct("Cited", {
    sourceId: SourceId,
    name: Schema.NonEmptyString,
    kind: SourceKind,
    ...CitedRange,
  }).annotate({ description: "The cited source, with its name and kind now." }),
  Schema.TaggedStruct("Missing", { sourceId: SourceId, ...CitedRange }).annotate({
    description: "A rejected write that cited a source not in this space.",
  }),
  RelayedText,
]);
export type ShownCitation = typeof ShownCitation.Type;
