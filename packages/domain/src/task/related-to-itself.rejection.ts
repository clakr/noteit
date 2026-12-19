import * as Domain from "@alchemy.run/domain";
import { TaskId } from "./task.id.ts";

export class RelatedToItself extends Domain.Rejection(
  "RelatedToItself",
  { taskId: TaskId },
  { description: "A task can't be related to itself. Name two different tasks." },
) {}
