import * as DateTime from "effect/DateTime";

export const localNow = (now: Date | number): DateTime.Zoned =>
  DateTime.makeZonedUnsafe(now, { timeZone: DateTime.zoneMakeLocal() });
