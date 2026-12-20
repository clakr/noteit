import * as Arr from "effect/Array";
import * as DateTime from "effect/DateTime";
import * as Order from "effect/Order";

interface Span {
  readonly from: DateTime.Utc;
  readonly to: DateTime.Utc;
}

export const byStart = <A extends Span>(reads: ReadonlyArray<A>): Array<A> =>
  Arr.sort(
    reads,
    Order.mapInput(DateTime.Order, (read: A) => read.from),
  );

export const cursorOf = (reads: ReadonlyArray<Span>): DateTime.Utc | null => {
  let cursor: DateTime.Utc | null = null;
  for (const read of byStart(reads)) {
    if (cursor === null) cursor = read.to;
    else if (DateTime.isLessThanOrEqualTo(read.from, cursor))
      cursor = DateTime.max(cursor, read.to);
    else break;
  }
  return cursor;
};
