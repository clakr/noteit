import * as Schema from "effect/Schema";

export const KeySeparator = "/";

export const UserId = Schema.NonEmptyString.pipe(
  Schema.check(
    Schema.makeFilter((id: string) => !id.includes(KeySeparator), {
      expected: `a string without "${KeySeparator}"`,
    }),
  ),
  Schema.brand("UserId"),
);
export type UserId = typeof UserId.Type;
