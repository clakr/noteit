import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import { Noteit } from "../src/noteit.model.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { Task } from "../src/project/project.aggregate.ts";
import { CompleteTask, TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { ReopenTask, TaskReopened } from "../src/task/reopen-task.command.ts";
import {
  completionOf,
  TaskContext,
  type TaskContextResult,
} from "../src/task/task-context.query.ts";
import {
  ana,
  anaInClaudeCode,
  anasTaskIndex,
  anasWebsite,
  cites,
  citing,
  homepage,
  indexed,
  oldTask,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };
const onHomepage = { ...at, taskId: homepage };
const actor = anaInClaudeCode;

const firstDone = "2027-06-01T10:00:00.000Z";
const secondDone = "2027-06-03T16:30:00.000Z";
const shipped = "Shipped the new hero. Copy is in `hero.md`.";

const givenHomepage = [
  Story.given(
    anasWebsite,
    websiteCreated,
    new TaskCreated({
      ...cites,
      taskId: homepage,
      title: "Homepage",
      description: "",
      sectionId: null,
      parentId: null,
      actor,
    }),
  ),
  Story.provide(CurrentActor, actor),
  citing,
] as const;

const completed = (at: string, outcome?: string) =>
  Story.then(
    anasWebsite,
    new TaskCompleted({
      ...cites,
      taskId: homepage,
      completedAt: DateTime.makeUnsafe(at),
      ...(outcome === undefined ? {} : { outcome }),
      actor,
    }),
  );

const reopened = Story.then(anasWebsite, new TaskReopened({ ...cites, taskId: homepage, actor }));

const completion = (context: TaskContextResult) => {
  const { completion } = context.task;
  return completion === null
    ? null
    : {
        at: completion.at === null ? null : DateTime.formatIso(completion.at),
        outcome: completion.outcome,
      };
};

describe("a task's completion", () => {
  it.effect("shows in TaskContext with when it was completed and its outcome", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...givenHomepage,
      Story.clock(firstDone),
      Story.when(new CompleteTask({ ...cites, ...onHomepage, outcome: shipped })),
      completed(firstDone, shipped),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(completion(context)).toEqual({ at: firstDone, outcome: shipped });
      }),
    ),
  );

  it.effect("has a null outcome when completed without one", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...givenHomepage,
      Story.clock(firstDone),
      Story.when(new CompleteTask({ ...cites, ...onHomepage })),
      completed(firstDone),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(completion(context)).toEqual({ at: firstDone, outcome: null });
      }),
    ),
  );

  it.effect("is null while the task isn't completed", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...givenHomepage,
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.task.completion).toBeNull();
      }),
    ),
  );

  it.effect("is cleared by reopening, and the log keeps the outcome", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...givenHomepage,
      Story.clock(firstDone),
      Story.when(new CompleteTask({ ...cites, ...onHomepage, outcome: shipped })),
      completed(firstDone, shipped),
      Story.when(new ReopenTask({ ...cites, ...onHomepage })),
      reopened,
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.task.status).toBe("open");
        expect(context.task.completion).toBeNull();
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, [
        { outcome: { _tag: "Applied", event: { _tag: "TaskCreated" } } },
        { outcome: { _tag: "Applied", event: { _tag: "TaskCompleted", outcome: shipped } } },
        { outcome: { _tag: "Applied", event: { _tag: "TaskReopened" } } },
      ]),
    ),
  );

  it.effect("shows the latest completion after completing again", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...givenHomepage,
      Story.clock(firstDone),
      Story.when(new CompleteTask({ ...cites, ...onHomepage, outcome: "First try" })),
      completed(firstDone, "First try"),
      Story.when(new ReopenTask({ ...cites, ...onHomepage })),
      reopened,
      Story.clock(secondDone),
      Story.when(new CompleteTask({ ...cites, ...onHomepage, outcome: shipped })),
      completed(secondDone, shipped),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(completion(context)).toEqual({ at: secondDone, outcome: shipped });
      }),
    ),
  );

  it.effect(
    "has a null at, outcome and revisitOn for a task completed before completions were kept",
    () =>
      story(
        Story.given(anasTaskIndex, indexed(homepage)),
        ...givenHomepage,
        Story.given(anasWebsite, new TaskCompleted({ ...cites, taskId: homepage, actor })),
        Story.query(TaskContext, { taskId: homepage }, (context) => {
          expect(context.task.completion).toEqual({ at: null, outcome: null, revisitOn: null });
        }),
      ),
  );
});

describe("a stored TaskCompleted", () => {
  const decode = Schema.decodeUnknownSync(Schema.toCodecJson(TaskCompleted));
  const stored = {
    _tag: "TaskCompleted",
    taskId: homepage,
    actor: Schema.encodeSync(Schema.toCodecJson(CurrentActor.schema))(actor),
    ...cites,
  };

  it("decodes without completedAt or an outcome", () => {
    const event = decode(stored);
    expect("completedAt" in event).toBe(false);
    expect("outcome" in event).toBe(false);
  });

  it("decodes with completedAt and an outcome", () => {
    const event = decode({ ...stored, completedAt: firstDone, outcome: shipped });
    expect(event.completedAt).toEqual(DateTime.makeUnsafe(firstDone));
    expect(event.outcome).toBe(shipped);
  });
});

describe("a stored task", () => {
  const storedTask = (status: string) => ({
    taskId: oldTask,
    title: "Old task",
    description: "",
    status,
    level: "untriaged",
    sectionId: null,
    parentId: null,
    requestedBy: [],
    waitingOn: [],
    blockedBy: [],
    followUpOf: [],
    relatesTo: [],
    notes: [],
  });
  const decode = Schema.decodeUnknownSync(Schema.toCodecJson(Task));

  it("decodes without a completion, as null", () => {
    expect(decode(storedTask("open")).completion).toBeNull();
    expect(decode(storedTask("completed")).completion).toBeNull();
  });

  it("shows a completion with null at, outcome and revisitOn in TaskContext when completed before completions were kept", () => {
    expect(completionOf(decode(storedTask("completed")))).toEqual({
      at: null,
      outcome: null,
      revisitOn: null,
    });
    expect(completionOf(decode(storedTask("open")))).toBeNull();
  });
});
