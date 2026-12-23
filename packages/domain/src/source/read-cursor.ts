import * as Arr from "effect/Array";
import * as DateTime from "effect/DateTime";
import * as Order from "effect/Order";
import type { TaskId } from "../task/task.id.ts";

interface Span {
  readonly from: DateTime.Utc;
  readonly to: DateTime.Utc;
}

interface LoggedSpan extends Span {
  readonly forTaskId?: TaskId;
}

export const byStart = <A extends Span>(reads: ReadonlyArray<A>): Array<A> =>
  Arr.sort(
    reads,
    Order.mapInput(DateTime.Order, (read: A) => read.from),
  );

export const cursorOf = (reads: ReadonlyArray<LoggedSpan>): DateTime.Utc | null => {
  let cursor: DateTime.Utc | null = null;
  for (const read of byStart(reads.filter((read) => read.forTaskId === undefined))) {
    if (cursor === null) cursor = read.to;
    else if (DateTime.isLessThanOrEqualTo(read.from, cursor))
      cursor = DateTime.max(cursor, read.to);
    else break;
  }
  return cursor;
};
