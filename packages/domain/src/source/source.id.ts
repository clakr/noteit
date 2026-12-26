import * as Schema from "effect/Schema";
import { Uuid } from "../uuid.ts";
import { KeySeparator, UserId } from "../user/user.id.ts";

export const SourceId = Uuid.pipe(Schema.brand("SourceId"));
export type SourceId = typeof SourceId.Type;

export const SourceKey = Schema.NonEmptyString.pipe(Schema.brand("SourceKey"));
export type SourceKey = typeof SourceKey.Type;

export const sourceKey = (spaceId: UserId, sourceId: SourceId): SourceKey =>
  SourceKey.make(`${spaceId}${KeySeparator}${sourceId}`);

export const spaceOfSource = (key: SourceKey): UserId =>
  UserId.make(key.slice(0, key.indexOf(KeySeparator)));

export const sourceIdOf = (key: SourceKey): SourceId =>
  SourceId.make(key.slice(key.indexOf(KeySeparator) + 1));

export const OfSource = { spaceId: UserId, sourceId: SourceId };
