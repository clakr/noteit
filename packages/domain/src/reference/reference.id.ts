import * as Schema from "effect/Schema";
import { Uuid } from "../uuid.ts";

export const ReferenceId = Uuid.pipe(Schema.brand("ReferenceId"));
export type ReferenceId = typeof ReferenceId.Type;
