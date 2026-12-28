import * as DateTime from "effect/DateTime";

export const browserTimeZone = (): DateTime.TimeZone.Named => DateTime.zoneMakeLocal();

export const localNow = (now: Date | number): DateTime.Zoned =>
  DateTime.makeZonedUnsafe(now, { timeZone: DateTime.zoneMakeLocal() });
