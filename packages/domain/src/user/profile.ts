import * as Schema from "effect/Schema";

const Handle = Schema.NonEmptyString;
const Email = Schema.NullOr(Schema.String);

export const Profile = Schema.Struct({
  name: Schema.NonEmptyString,
  handle: Handle,
  email: Email,
  avatarUrl: Schema.NullOr(Schema.String),
});
export type Profile = typeof Profile.Type;

export const CopiedProfile = Schema.Struct({
  ...Profile.fields,
  handle: Schema.optionalKey(Handle),
  email: Schema.optionalKey(Email),
});
export type CopiedProfile = typeof CopiedProfile.Type;

export const sameProfile = Schema.toEquivalence(CopiedProfile);
