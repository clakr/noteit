import * as Schema from "effect/Schema";
import { Uuid } from "../uuid.ts";

export const SectionId = Uuid.pipe(Schema.brand("SectionId"));
export type SectionId = typeof SectionId.Type;
