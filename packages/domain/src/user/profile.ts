import * as Schema from "effect/Schema";

export const Profile = Schema.Struct({
  name: Schema.NonEmptyString,
  avatarUrl: Schema.NullOr(Schema.String),
});
export type Profile = typeof Profile.Type;

export const sameProfile = Schema.toEquivalence(Profile);
