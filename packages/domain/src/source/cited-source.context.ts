import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { SourceId } from "./source.id.ts";
import { SourceKind } from "./source-kind.ts";

export class CitedSource extends Domain.RequestContext<CitedSource>()(
  "noteit/CitedSource",
  Schema.NullOr(Schema.Struct({ sourceId: SourceId, kind: SourceKind })),
) {}
