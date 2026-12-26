import * as Schema from "effect/Schema";
import { Uuid } from "../uuid.ts";

export const AttachmentId = Uuid.pipe(Schema.brand("AttachmentId"));
export type AttachmentId = typeof AttachmentId.Type;
