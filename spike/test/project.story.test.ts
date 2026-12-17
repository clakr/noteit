import { it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import {
  CreateTask,
  NoSuchParent,
  NoSuchProject,
  Noteit,
  Project,
  ProjectCreated,
  TaskCreated,
} from "../src/domain.ts";

const story = Story.make(Noteit, {});
const p = Project.ref("p-1");

it.effect("creates a task and a subtask, and rejects bad parents", () =>
  story(
    Story.when(new CreateTask({ projectId: p.id, title: "orphan" })),
    Story.rejected(new NoSuchProject()),
    Story.given(p, new ProjectCreated({ name: "Client Project" })),
    Story.when(new CreateTask({ projectId: p.id, title: "Ship it" })),
    Story.then(p, new TaskCreated({ taskId: "t-1", title: "Ship it", parentId: null })),
    Story.replied({ taskId: "t-1" }),
    Story.when(new CreateTask({ projectId: p.id, title: "Sub", parentId: "t-1" })),
    Story.then(p, new TaskCreated({ taskId: "t-2", title: "Sub", parentId: "t-1" })),
    Story.replied({ taskId: "t-2" }),
    Story.when(new CreateTask({ projectId: p.id, title: "x", parentId: "t-9" })),
    Story.rejected(new NoSuchParent({ parentId: "t-9" })),
  ),
);
