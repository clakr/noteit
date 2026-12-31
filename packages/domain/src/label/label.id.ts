import * as Schema from "effect/Schema";
import { Uuid } from "../uuid.ts";

export const LabelId = Uuid.pipe(Schema.brand("LabelId"));
export type LabelId = typeof LabelId.Type;
