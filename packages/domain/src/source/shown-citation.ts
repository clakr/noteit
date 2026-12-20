import * as Option from "effect/Option";
import type { RecordedCitation, ShownCitation } from "./citation.ts";
import type { SourceSummary } from "./source-list.view.ts";

export const showCitation =
  (sources: ReadonlyArray<SourceSummary>) =>
  (citation: RecordedCitation): ShownCitation => {
    if (!("sourceId" in citation)) return citation;
    const { sourceId, ...range } = citation;
    const source = sources.find((s) => s.sourceId === sourceId);
    return source === undefined
      ? { _tag: "Missing", sourceId, ...range }
      : { _tag: "Cited", sourceId, name: source.name, kind: source.kind, ...range };
  };

export const showProvenance = (
  list: Option.Option<{ readonly sources: ReadonlyArray<SourceSummary> }>,
) => {
  const show = showCitation(Option.match(list, { onNone: () => [], onSome: (l) => l.sources }));
  return <E extends { readonly source?: RecordedCitation }>({
    source,
    ...rest
  }: E): Omit<E, "source"> & { readonly source?: ShownCitation } => ({
    ...rest,
    ...(source === undefined ? {} : { source: show(source) }),
  });
};
