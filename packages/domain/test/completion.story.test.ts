import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import { Noteit } from "../src/noteit.model.ts";
import { DayWrites } from "../src/day/day-activity.view.ts";
import { Day } from "../src/day/day.query.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { completionOf, Task } from "../src/project/project.aggregate.ts";
import { ProjectOutline } from "../src/project/project-outline.query.ts";
import { CompleteTask, TaskCompleted } from "../src/task/complete-task.command.ts";
import { FollowUpDate } from "../src/task/follow-up-date.ts";
import { RevisitsDue } from "../src/task/revisits-due.query.ts";
import type { Resolution } from "../src/task/resolution.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { ReopenTask, TaskReopened } from "../src/task/reopen-task.command.ts";
import { TaskContext, type TaskContextResult } from "../src/task/task-context.query.ts";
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
      resolution: "done",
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
        Story.given(
          anasWebsite,
          new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
        ),
        Story.query(TaskContext, { taskId: homepage }, (context) => {
          expect(context.task.completion).toEqual({
            at: null,
            outcome: null,
            revisitOn: null,
            resolution: "done",
          });
        }),
      ),
  );
});

describe("a completion's resolution", () => {
  const completedAs = (resolution: Resolution, outcome?: string) =>
    Story.then(
      anasWebsite,
      new TaskCompleted({
        ...cites,
        taskId: homepage,
        completedAt: DateTime.makeUnsafe(firstDone),
        resolution,
        ...(outcome === undefined ? {} : { outcome }),
        actor,
      }),
    );

  const loggedResolutions = (resolutions: ReadonlyArray<Resolution>) =>
    Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
      expect(
        page.entries.flatMap(({ outcome }) =>
          outcome._tag === "Applied" && outcome.event._tag === "TaskCompleted"
            ? [outcome.event.resolution]
            : [],
        ),
      ).toEqual(resolutions);
    });

  it.effect("records notPlanned on the completion", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...givenHomepage,
      Story.clock(firstDone),
      Story.when(new CompleteTask({ ...cites, ...onHomepage, resolution: "notPlanned" })),
      completedAs("notPlanned"),
      loggedResolutions(["notPlanned"]),
    ),
  );

  it.effect("records done when no resolution is given", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...givenHomepage,
      Story.clock(firstDone),
      Story.when(new CompleteTask({ ...cites, ...onHomepage })),
      completedAs("done"),
      loggedResolutions(["done"]),
    ),
  );

  it.effect(
    "shows in TaskContext, is cleared by reopening, and is done when completed again without one",
    () =>
      story(
        Story.given(anasTaskIndex, indexed(homepage)),
        ...givenHomepage,
        Story.clock(firstDone),
        Story.when(new CompleteTask({ ...cites, ...onHomepage, resolution: "notPlanned" })),
        completedAs("notPlanned"),
        Story.query(TaskContext, { taskId: homepage }, (context) => {
          expect(context.task.completion?.resolution).toBe("notPlanned");
        }),
        Story.when(new ReopenTask({ ...cites, ...onHomepage })),
        reopened,
        Story.query(TaskContext, { taskId: homepage }, (context) => {
          expect(context.task.completion).toBeNull();
        }),
        Story.when(new CompleteTask({ ...cites, ...onHomepage })),
        completedAs("done"),
        Story.query(TaskContext, { taskId: homepage }, (context) => {
          expect(context.task.completion?.resolution).toBe("done");
        }),
      ),
  );

  it.effect("shows in ProjectOutline while the task is completed, else null", () =>
    story(
      ...givenHomepage,
      Story.clock(firstDone),
      Story.when(new CompleteTask({ ...cites, ...onHomepage, resolution: "notPlanned" })),
      completedAs("notPlanned"),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks.map((task) => task.resolution)).toEqual(["notPlanned"]);
      }),
      Story.when(new ReopenTask({ ...cites, ...onHomepage })),
      reopened,
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks.map((task) => task.resolution)).toEqual([null]);
      }),
    ),
  );

  it.effect("shows in RevisitsDue, next to the outcome", () =>
    story(
      ...givenHomepage,
      Story.clock(firstDone),
      Story.when(
        new CompleteTask({
          ...cites,
          ...onHomepage,
          resolution: "notPlanned",
          outcome: shipped,
          revisitOn: FollowUpDate.make("2027-06-01"),
        }),
      ),
      Story.then(
        anasWebsite,
        new TaskCompleted({
          ...cites,
          taskId: homepage,
          completedAt: DateTime.makeUnsafe(firstDone),
          resolution: "notPlanned",
          outcome: shipped,
          revisitOn: FollowUpDate.make("2027-06-01"),
          actor,
        }),
      ),
      Story.query(RevisitsDue, { on: FollowUpDate.make("2027-06-01") }, (due) => {
        expect(due.tasks.map(({ outcome, resolution }) => ({ outcome, resolution }))).toEqual([
          { outcome: shipped, resolution: "notPlanned" },
        ]);
      }),
    ),
  );

  it.effect("shows in Day as that completion recorded it, even after a reopen", () =>
    story(
      ...givenHomepage,
      Story.clock(firstDone),
      Story.when(new CompleteTask({ ...cites, ...onHomepage, resolution: "notPlanned" })),
      completedAs("notPlanned"),
      Story.when(new ReopenTask({ ...cites, ...onHomepage })),
      reopened,
      Story.query(
        Day,
        { on: "2027-06-01", timeZone: DateTime.zoneMakeNamedUnsafe("UTC") },
        (day) => {
          expect(
            day.tasksCompleted.map(({ status, resolution }) => ({ status, resolution })),
          ).toEqual([{ status: "open", resolution: "notPlanned" }]);
        },
      ),
    ),
  );

  it.effect("takes an outcome with notPlanned", () =>
    story(
      ...givenHomepage,
      Story.clock(firstDone),
      Story.when(
        new CompleteTask({ ...cites, ...onHomepage, resolution: "notPlanned", outcome: shipped }),
      ),
      completedAs("notPlanned", shipped),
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

  it("decodes without a resolution, as done", () => {
    expect(decode(stored).resolution).toBe("done");
    expect(decode({ ...stored, resolution: "notPlanned" }).resolution).toBe("notPlanned");
  });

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

describe("a stored day's completion", () => {
  it("decodes without a resolution, as done", () => {
    const decode = Schema.decodeUnknownSync(Schema.toCodecJson(DayWrites));
    const stored = { tasksCreated: [], notesAdded: [] };
    const completedWrite = { taskId: homepage, at: firstDone };
    expect(
      decode({ ...stored, tasksCompleted: [completedWrite] }).tasksCompleted[0]?.resolution,
    ).toBe("done");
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
      resolution: "done",
    });
    expect(completionOf(decode(storedTask("open")))).toBeNull();
  });

  it("decodes a stored completion without a resolution as done", () => {
    const completion = { at: null, outcome: null, revisitOn: null };
    expect(decode({ ...storedTask("completed"), completion }).completion?.resolution).toBe("done");
  });
});
