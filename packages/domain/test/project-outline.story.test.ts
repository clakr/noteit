import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { DayActivity, NoDayWrites } from "../src/day/day-activity.view.ts";
import { Noteit } from "../src/noteit.model.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { SectionCreated } from "../src/project/create-section.command.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { ProjectOutline, ProjectOutlineLive } from "../src/project/project-outline.query.ts";
import { SectionsReordered } from "../src/project/reorder-sections.command.ts";
import { SectionId } from "../src/project/section.id.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import type { Resolution } from "../src/task/resolution.ts";
import { BlockerAdded } from "../src/task/add-blocker.command.ts";
import { MoveTask, TaskMoved } from "../src/task/move-task.command.ts";
import { TaskPrioritySet } from "../src/task/set-task-priority.command.ts";
import { StartTask, TaskStarted } from "../src/task/start-task.command.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode as actor,
  anasWebsite,
  benInClaudeCode,
  buildSection,
  cites,
  citing,
  designSection,
  hero,
  heroCopy,
  homepage,
  shop,
  storyOptions,
  storyStart,
  unsectioned,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };

const created = (taskId: TaskId, placement: { sectionId?: SectionId; parentId?: TaskId } = {}) =>
  new TaskCreated({
    ...cites,
    taskId,
    title: taskId,
    description: "Not in the outline",
    sectionId: placement.sectionId ?? null,
    parentId: placement.parentId ?? null,
    actor,
  });

const row = (
  id: TaskId,
  fields: Partial<{
    status: "open" | "in progress" | "completed";
    resolution: Resolution | null;
    priority: "untriaged" | "p1" | "p2" | "p3";
    sectionId: SectionId | null;
    parentId: TaskId | null;
    blockedBy: ReadonlyArray<TaskId>;
    createdAt: DateTime.Utc | null;
  }> = {},
) => ({
  id,
  title: id,
  status: "open" as const,
  priority: "untriaged" as const,
  sectionId: null,
  parentId: null,
  labels: [],
  requestedBy: [],
  toAsk: [],
  waitingOn: [],
  blockedBy: [],
  followUpOf: [],
  relatesTo: [],
  revisitOn: null,
  resolution: null,
  createdAt: storyStart,
  ...fields,
});

const outline = (
  tasks: ReadonlyArray<ReturnType<typeof row>>,
  {
    sections = [
      { id: designSection, name: "Design" },
      { id: buildSection, name: "Build" },
    ],
    completedLeftOut = 0,
  } = {},
) => ({ project: { id: website, name: "Website" }, sections, labels: [], tasks, completedLeftOut });

const dayActivityWithOnlyHomepage = Layer.effect(
  DayActivity,
  Effect.map(DayActivity, (view) => ({
    ...view,
    get: () =>
      Effect.succeedSome({
        ...NoDayWrites,
        tasksCreated: [{ taskId: homepage, at: storyStart }],
      }),
  })),
);
const withOnlyHomepageInDayActivity = Layer.merge(
  storyOptions.layer,
  Layer.fresh(ProjectOutlineLive).pipe(Layer.provide(dayActivityWithOnlyHomepage)),
);

const given = Story.given(
  anasWebsite,
  websiteCreated,
  new SectionCreated({ ...cites, sectionId: designSection, name: "Design", actor }),
  new SectionCreated({ ...cites, sectionId: buildSection, name: "Build", actor }),
  created(homepage, { sectionId: buildSection }),
  created(hero, { parentId: homepage, sectionId: designSection }),
  created(heroCopy, { parentId: hero }),
  created(unsectioned),
);

describe("ProjectOutline", () => {
  it.effect("lists sections in order and every task flat, in creation order", () =>
    story(
      given,
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(
        ProjectOutline,
        { projectId: website },
        outline([
          row(homepage, { sectionId: buildSection }),
          row(hero, { parentId: homepage, sectionId: designSection }),
          row(heroCopy, { parentId: hero }),
          row(unsectioned),
        ]),
      ),
    ),
  );

  it.effect("follows section order, moves, status and priority, keeping completed tasks", () =>
    story(
      given,
      Story.given(
        anasWebsite,
        new SectionsReordered({ ...cites, sectionIds: [buildSection, designSection], actor }),
        new TaskPrioritySet({ ...cites, taskId: homepage, level: "p1", actor }),
        new TaskCompleted({ resolution: "done", ...cites, taskId: unsectioned, actor }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(
        new MoveTask({
          ...cites,
          ...at,
          taskId: heroCopy,
          sectionId: buildSection,
          parentId: homepage,
        }),
      ),
      Story.then(
        anasWebsite,
        new TaskMoved({
          ...cites,
          taskId: heroCopy,
          sectionId: buildSection,
          parentId: homepage,
          actor,
        }),
      ),
      Story.when(new StartTask({ ...cites, ...at, taskId: hero })),
      Story.then(
        anasWebsite,
        new TaskStarted({ ...cites, taskId: hero, actor }),
        new TaskStarted({ ...cites, taskId: homepage, viaSubtaskId: hero, actor }),
      ),
      Story.query(
        ProjectOutline,
        { projectId: website },
        outline(
          [
            row(homepage, { sectionId: buildSection, priority: "p1", status: "in progress" }),
            row(hero, { parentId: homepage, sectionId: designSection, status: "in progress" }),
            row(heroCopy, { parentId: homepage, sectionId: buildSection }),
            row(unsectioned, { status: "completed", resolution: "done" }),
          ],
          {
            sections: [
              { id: buildSection, name: "Build" },
              { id: designSection, name: "Design" },
            ],
          },
        ),
      ),
    ),
  );

  const withCompleted = Story.given(
    anasWebsite,
    new BlockerAdded({ ...cites, taskId: unsectioned, blockerId: heroCopy, actor }),
    new TaskStarted({ ...cites, taskId: homepage, actor }),
    new TaskCompleted({ resolution: "done", ...cites, taskId: heroCopy, actor }),
    new TaskCompleted({ resolution: "notPlanned", ...cites, taskId: hero, actor }),
  );

  it.effect("leaves out completed tasks when asked, counting them and keeping their ids", () =>
    story(
      given,
      withCompleted,
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(
        ProjectOutline,
        { projectId: website, leaveOutCompleted: true },
        outline(
          [
            row(homepage, { sectionId: buildSection, status: "in progress" }),
            row(unsectioned, { blockedBy: [heroCopy] }),
          ],
          { completedLeftOut: 2 },
        ),
      ),
    ),
  );

  it.effect("answers every task when leaveOutCompleted is false or not sent", () => {
    const everyTask = outline([
      row(homepage, { sectionId: buildSection, status: "in progress" }),
      row(hero, {
        parentId: homepage,
        sectionId: designSection,
        status: "completed",
        resolution: "notPlanned",
      }),
      row(heroCopy, { parentId: hero, status: "completed", resolution: "done" }),
      row(unsectioned, { blockedBy: [heroCopy] }),
    ]);
    return story(
      given,
      withCompleted,
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(ProjectOutline, { projectId: website, leaveOutCompleted: false }, everyTask),
      Story.query(ProjectOutline, { projectId: website }, everyTask),
    );
  });

  it.effect("says when each task was created, whatever happened to it since", () =>
    story(
      Story.provide(CurrentActor, actor),
      citing,
      Story.clock("2026-03-12T08:30:00.000Z"),
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.clock("2026-04-02T17:00:00.000Z"),
      Story.given(anasWebsite, created(hero, { parentId: homepage })),
      Story.clock("2026-05-20T10:00:00.000Z"),
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: hero, actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (answer) => {
        expect(
          answer.tasks.map(({ id, createdAt }) => ({
            id,
            createdAt: createdAt === null ? null : DateTime.formatIso(createdAt),
          })),
        ).toEqual([
          { id: homepage, createdAt: "2026-03-12T08:30:00.000Z" },
          { id: hero, createdAt: "2026-04-02T17:00:00.000Z" },
        ]);
      }),
    ),
  );

  it.effect("answers a null createdAt for a task DayActivity doesn't have yet", () =>
    Story.make(Noteit, { ...storyOptions, layer: withOnlyHomepageInDayActivity })(
      Story.given(
        anasWebsite,
        websiteCreated,
        created(homepage),
        created(hero, { parentId: homepage }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(
        ProjectOutline,
        { projectId: website },
        outline([row(homepage), row(hero, { parentId: homepage, createdAt: null })], {
          sections: [],
        }),
      ),
    ),
  );

  it.effect("rejects another user's project and a project that doesn't exist", () =>
    story(
      given,
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(ProjectOutline, { projectId: website }),
      Story.rejected(new NoSuchProject({ projectId: website })),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(ProjectOutline, { projectId: shop }),
      Story.rejected(new NoSuchProject({ projectId: shop })),
    ),
  );
});
