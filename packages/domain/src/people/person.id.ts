import * as Schema from "effect/Schema";
import { Uuid } from "../uuid.ts";

export const PersonId = Uuid.pipe(Schema.brand("PersonId"));
export type PersonId = typeof PersonId.Type;
