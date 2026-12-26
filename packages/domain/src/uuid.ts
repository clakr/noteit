import * as Schema from "effect/Schema";

export const Uuid = Schema.String.check(Schema.isUUID(undefined, { message: "Send a UUID" }));
