import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as Schema from "effect/Schema";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { AddLabel, LabelAdded } from "../src/label/add-label.command.ts";
import {
  CreateLabel,
  LabelAlreadyExists,
  LabelCreated,
} from "../src/label/create-label.command.ts";
import { EditLabel, LabelEdited } from "../src/label/edit-label.command.ts";
import { LabelIsRetired } from "../src/label/label-is-retired.rejection.ts";
import { LabelGroupConflict } from "../src/label/label-group-conflict.rejection.ts";
import { LabelNameTaken } from "../src/label/label-name-taken.rejection.ts";
import type { LabelId } from "../src/label/label.id.ts";
import { LabelsShareGroup } from "../src/label/labels-share-group.rejection.ts";
import { NoSuchLabel } from "../src/label/no-such-label.rejection.ts";
import { LabelRemoved, RemoveLabel } from "../src/label/remove-label.command.ts";
import { LabelRestored, RestoreLabel } from "../src/label/restore-label.command.ts";
import { LabelRetired, RetireLabel } from "../src/label/retire-label.command.ts";
import { UnknownLabel } from "../src/label/unknown-label.rejection.ts";
import { Noteit } from "../src/noteit.model.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { ProjectState } from "../src/project/project.aggregate.ts";
import type { InProject } from "../src/project/project.id.ts";
import { ProjectOutline } from "../src/project/project-outline.query.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { CreateTask, TaskCreated } from "../src/task/create-task.command.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { ReadyTasks } from "../src/task/ready-tasks.query.ts";
import { TaskContext } from "../src/task/task-context.query.ts";
import { TaskIsCompleted } from "../src/task/task-is-completed.rejection.ts";
import type { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode,
  anasTaskIndex,
  anasWebsite,
  ben,
  benInClaudeCode,
  bugLabel,
  cites,
  citing,
  footer,
  hero,
  heroCopy,
  homepage,
  indexed,
  needsInfoLabel,
  readyLabel,
  shop,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };
const actor = anaInClaudeCode;

const emptyWebsite = [
  Story.given(anasWebsite, websiteCreated),
  Story.provide(CurrentActor, actor),
  citing,
] as const;

const bug = {
  labelId: bugLabel,
  name: "Bug",
  description: "Something is broken",
  colour: "red",
  group: null,
} as const;
const ready = {
  labelId: readyLabel,
  name: "ready-for-agent",
  description: "An agent may start it",
  colour: "green",
  group: "Triage",
} as const;
const bugCreated = new LabelCreated({ ...cites, ...bug, actor });
const readyCreated = new LabelCreated({ ...cites, ...ready, actor });

type LabelTarget = InProject & { readonly labelId: LabelId };

describe("CreateLabel", () => {
  it.effect("defines a label, grey and in no group unless told otherwise", () =>
    story(
      ...emptyWebsite,
      Story.when(
        new CreateLabel({
          ...cites,
          ...at,
          labelId: bugLabel,
          name: "Bug",
          description: "Something is broken",
        }),
      ),
      Story.then(
        anasWebsite,
        new LabelCreated({
          ...cites,
          labelId: bugLabel,
          name: "Bug",
          description: "Something is broken",
          colour: "grey",
          group: null,
          actor,
        }),
      ),
      Story.when(
        new CreateLabel({
          ...cites,
          ...at,
          labelId: readyLabel,
          name: "ready-for-agent",
          description: "An agent may start it",
          colour: "green",
          group: "Triage",
        }),
      ),
      Story.then(anasWebsite, readyCreated),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.labels).toEqual([
          {
            id: bugLabel,
            name: "Bug",
            description: "Something is broken",
            colour: "grey",
            group: null,
            retired: false,
          },
          {
            id: readyLabel,
            name: "ready-for-agent",
            description: "An agent may start it",
            colour: "green",
            group: "Triage",
            retired: false,
          },
        ]);
      }),
    ),
  );

  it.effect("rejects an id or a name the project already has, ignoring case", () =>
    story(
      ...emptyWebsite,
      Story.given(anasWebsite, bugCreated),
      Story.when(
        new CreateLabel({
          ...cites,
          ...at,
          labelId: bugLabel,
          name: "Other",
          description: "Other",
        }),
      ),
      Story.rejected(new LabelAlreadyExists({ labelId: bugLabel })),
      Story.when(
        new CreateLabel({
          ...cites,
          ...at,
          labelId: readyLabel,
          name: "BUG",
          description: "Other",
        }),
      ),
      Story.rejected(
        new LabelNameTaken({
          name: "BUG",
          takenBy: { labelId: bugLabel, name: "Bug", retired: false },
        }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects another user, and a project that doesn't exist", () =>
    story(
      ...emptyWebsite,
      Story.when(
        new CreateLabel({
          ...cites,
          spaceId: ana,
          projectId: shop,
          labelId: bugLabel,
          name: "Bug",
          description: "Something is broken",
        }),
      ),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.provide(CurrentActor, benInClaudeCode),
      Story.when(
        new CreateLabel({
          ...cites,
          ...at,
          labelId: bugLabel,
          name: "Bug",
          description: "Something is broken",
        }),
      ),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );

  it("takes the eight colours, and refuses text that is empty, too long or has spaces around it", () => {
    const decode = Schema.decodeUnknownExit(Schema.toCodecJson(CreateLabel));
    const refused = (change: object) =>
      decode({
        _tag: "CreateLabel",
        ...cites,
        ...at,
        labelId: bugLabel,
        name: "n".repeat(50),
        description: "d".repeat(100),
        group: "g".repeat(50),
        ...change,
      })._tag === "Failure";
    expect(refused({})).toBe(false);
    expect(
      ["grey", "red", "orange", "yellow", "green", "blue", "purple", "pink"].filter((colour) =>
        refused({ colour }),
      ),
    ).toEqual([]);
    expect(
      [
        { name: "" },
        { name: " Bug" },
        { name: "n".repeat(51) },
        { description: "" },
        { description: "Broken " },
        { description: "d".repeat(101) },
        { group: "" },
        { group: "Triage " },
        { group: "g".repeat(51) },
        { colour: "teal" },
      ].filter((change) => !refused(change)),
    ).toEqual([]);
  });
});

const labelledWebsite = [
  ...emptyWebsite,
  Story.given(anasWebsite, bugCreated, readyCreated),
] as const;
const labelsInOutline = (expected: ReadonlyArray<object>) =>
  Story.query(ProjectOutline, { projectId: website }, (outline) => {
    expect(outline.labels).toMatchObject(expected);
  });

describe("EditLabel", () => {
  it.effect("records only what changes, and nothing when nothing does", () =>
    story(
      ...labelledWebsite,
      Story.when(
        new EditLabel({ ...cites, ...at, labelId: bugLabel, name: "Defect", colour: "red" }),
      ),
      Story.then(
        anasWebsite,
        new LabelEdited({ ...cites, labelId: bugLabel, name: "Defect", actor }),
      ),
      Story.when(
        new EditLabel({
          ...cites,
          ...at,
          labelId: bugLabel,
          description: "It doesn't work",
          colour: "pink",
          group: "Kind",
        }),
      ),
      Story.then(
        anasWebsite,
        new LabelEdited({
          ...cites,
          labelId: bugLabel,
          description: "It doesn't work",
          colour: "pink",
          group: "Kind",
          actor,
        }),
      ),
      Story.when(new EditLabel({ ...cites, ...at, labelId: readyLabel, group: null })),
      Story.then(
        anasWebsite,
        new LabelEdited({ ...cites, labelId: readyLabel, group: null, actor }),
      ),
      Story.when(
        new EditLabel({ ...cites, ...at, labelId: readyLabel, group: null, name: ready.name }),
      ),
      Story.then(anasWebsite),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.labels).toEqual([
          {
            id: bugLabel,
            name: "Defect",
            description: "It doesn't work",
            colour: "pink",
            group: "Kind",
            retired: false,
          },
          {
            id: readyLabel,
            name: "ready-for-agent",
            description: "An agent may start it",
            colour: "green",
            group: null,
            retired: false,
          },
        ]);
      }),
    ),
  );

  it.effect(
    "rejects another label's name, retired or not, but takes new capitals for its own",
    () =>
      story(
        ...labelledWebsite,
        Story.given(anasWebsite, new LabelRetired({ ...cites, labelId: readyLabel, actor })),
        Story.when(new EditLabel({ ...cites, ...at, labelId: bugLabel, name: "Ready-For-Agent" })),
        Story.rejected(
          new LabelNameTaken({
            name: "Ready-For-Agent",
            takenBy: { labelId: readyLabel, name: "ready-for-agent", retired: true },
          }),
        ),
        Story.when(new EditLabel({ ...cites, ...at, labelId: bugLabel, name: "BUG" })),
        Story.then(
          anasWebsite,
          new LabelEdited({ ...cites, labelId: bugLabel, name: "BUG", actor }),
        ),
      ),
  );
});

describe("RetireLabel and RestoreLabel", () => {
  it.effect("retire a label and bring it back, each once", () =>
    story(
      ...labelledWebsite,
      Story.when(new RetireLabel({ ...cites, ...at, labelId: bugLabel })),
      Story.then(anasWebsite, new LabelRetired({ ...cites, labelId: bugLabel, actor })),
      Story.when(new RetireLabel({ ...cites, ...at, labelId: bugLabel })),
      Story.then(anasWebsite),
      labelsInOutline([
        { id: bugLabel, retired: true },
        { id: readyLabel, retired: false },
      ]),
      Story.when(new RestoreLabel({ ...cites, ...at, labelId: bugLabel })),
      Story.then(anasWebsite, new LabelRestored({ ...cites, labelId: bugLabel, actor })),
      Story.when(new RestoreLabel({ ...cites, ...at, labelId: bugLabel })),
      Story.then(anasWebsite),
      labelsInOutline([
        { id: bugLabel, retired: false },
        { id: readyLabel, retired: false },
      ]),
    ),
  );
});

describe("Changing a label by its id", () => {
  const changes = [
    ["EditLabel", (on: LabelTarget) => new EditLabel({ ...cites, ...on, name: "Other" })],
    ["RetireLabel", (on: LabelTarget) => new RetireLabel({ ...cites, ...on })],
    ["RestoreLabel", (on: LabelTarget) => new RestoreLabel({ ...cites, ...on })],
  ] as const;

  it.effect.each(changes)("%s rejects an unknown label and another user", ([, change]) =>
    story(
      ...emptyWebsite,
      Story.when(change({ ...at, labelId: bugLabel })),
      Story.rejected(new NoSuchLabel({ labelId: bugLabel })),
      Story.provide(CurrentActor, benInClaudeCode),
      Story.when(change({ ...at, labelId: bugLabel })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});

const needsInfo = {
  labelId: needsInfoLabel,
  name: "needs-info",
  description: "Waiting for an answer from the user",
  colour: "yellow",
  group: "triage",
} as const;
const needsInfoCreated = new LabelCreated({ ...cites, ...needsInfo, actor });

const created = (taskId: TaskId, parentId: TaskId | null = null) =>
  new TaskCreated({
    ...cites,
    taskId,
    title: taskId,
    description: "",
    sectionId: null,
    parentId,
    actor,
  });
const labelled = (taskId: TaskId, { labelId, name }: { labelId: LabelId; name: string }) =>
  new LabelAdded({ ...cites, taskId, labelId, name, actor });
const completed = (taskId: TaskId) =>
  new TaskCompleted({ ...cites, taskId, resolution: "done", actor });

const onHomepage = { ...at, taskId: homepage };
const homepageToLabel = [
  ...labelledWebsite,
  Story.given(anasTaskIndex, indexed(homepage)),
  Story.given(anasWebsite, needsInfoCreated, created(homepage)),
] as const;

const listed = [
  { name: "Bug", description: "Something is broken", retired: false },
  { name: "ready-for-agent", description: "An agent may start it", retired: false },
  { name: "needs-info", description: "Waiting for an answer from the user", retired: false },
];

const homepageLabels = (names: ReadonlyArray<string>) =>
  Story.query(ProjectOutline, { projectId: website }, (outline) => {
    expect(outline.tasks.find((task) => task.id === homepage)?.labels).toEqual(names);
  });
const labelsLogged = (events: ReadonlyArray<object>) =>
  Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
    expect(
      page.entries.flatMap(({ outcome }) =>
        outcome._tag === "Applied" && String(outcome.event._tag).startsWith("Label")
          ? [outcome]
          : [],
      ),
    ).toEqual(events.map((event) => ({ _tag: "Applied", ...event })));
  });

describe("AddLabel", () => {
  it.effect("adds a label by its name, ignoring case, and once only", () =>
    story(
      ...homepageToLabel,
      Story.when(new AddLabel({ ...cites, ...onHomepage, label: "BUG" })),
      Story.replied({ replaced: null }),
      Story.then(anasWebsite, labelled(homepage, bug)),
      Story.when(new AddLabel({ ...cites, ...onHomepage, label: "ready-for-agent" })),
      Story.then(anasWebsite, labelled(homepage, ready)),
      Story.given(anasWebsite, new LabelRetired({ ...cites, labelId: bugLabel, actor })),
      Story.when(new AddLabel({ ...cites, ...onHomepage, label: "bug" })),
      Story.replied({ replaced: null }),
      Story.then(anasWebsite),
      homepageLabels(["Bug", "ready-for-agent"]),
    ),
  );

  it.effect("replaces the label from the same group, ignoring its case, in one entry", () =>
    story(
      ...homepageToLabel,
      Story.given(
        anasWebsite,
        labelled(homepage, needsInfo),
        labelled(homepage, bug),
        new LabelRetired({ ...cites, labelId: needsInfoLabel, actor }),
      ),
      Story.when(new AddLabel({ ...cites, ...onHomepage, label: "ready-for-agent" })),
      Story.replied({ replaced: "needs-info" }),
      Story.then(
        anasWebsite,
        new LabelAdded({
          ...cites,
          taskId: homepage,
          labelId: readyLabel,
          name: "ready-for-agent",
          replaced: { labelId: needsInfoLabel, name: "needs-info" },
          actor,
        }),
      ),
      homepageLabels(["Bug", "ready-for-agent"]),
      Story.when(new EditLabel({ ...cites, ...at, labelId: readyLabel, name: "agent-ready" })),
      Story.then(
        anasWebsite,
        new LabelEdited({ ...cites, labelId: readyLabel, name: "agent-ready", actor }),
      ),
      homepageLabels(["Bug", "agent-ready"]),
      labelsLogged([
        {
          event: {
            _tag: "LabelAdded",
            taskId: homepage,
            labelId: needsInfoLabel,
            name: "needs-info",
          },
        },
        { event: { _tag: "LabelAdded", taskId: homepage, labelId: bugLabel, name: "Bug" } },
        {
          event: {
            _tag: "LabelAdded",
            taskId: homepage,
            labelId: readyLabel,
            name: "ready-for-agent",
            replaced: { labelId: needsInfoLabel, name: "needs-info" },
          },
        },
      ]),
    ),
  );

  it.effect("rejects an unknown name, listing the project's labels, and a retired label", () =>
    story(
      ...homepageToLabel,
      Story.when(new AddLabel({ ...cites, ...onHomepage, label: "bugs" })),
      Story.rejected(new UnknownLabel({ label: "bugs", labels: listed })),
      Story.given(anasWebsite, new LabelRetired({ ...cites, labelId: bugLabel, actor })),
      Story.when(new AddLabel({ ...cites, ...onHomepage, label: "bug" })),
      Story.rejected(new LabelIsRetired({ label: "Bug" })),
      Story.when(new AddLabel({ ...cites, ...onHomepage, label: "bugs" })),
      Story.rejected(
        new UnknownLabel({
          label: "bugs",
          labels: listed.map((label) => ({ ...label, retired: label.name === "Bug" })),
        }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a completed task, a missing task and another user", () =>
    story(
      ...homepageToLabel,
      Story.given(anasWebsite, completed(homepage)),
      Story.when(new AddLabel({ ...cites, ...onHomepage, label: "Bug" })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new AddLabel({ ...cites, ...at, taskId: footer, label: "Bug" })),
      Story.rejected(new NoSuchTask({ taskId: footer })),
      Story.provide(CurrentActor, benInClaudeCode),
      Story.when(new AddLabel({ ...cites, ...onHomepage, label: "Bug" })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});

describe("RemoveLabel", () => {
  it.effect("removes a label by its name, and changes nothing when the task doesn't have it", () =>
    story(
      ...homepageToLabel,
      Story.given(anasWebsite, labelled(homepage, bug), labelled(homepage, ready)),
      Story.when(new RemoveLabel({ ...cites, ...onHomepage, label: "bug" })),
      Story.then(
        anasWebsite,
        new LabelRemoved({ ...cites, taskId: homepage, labelId: bugLabel, name: "Bug", actor }),
      ),
      Story.when(new RemoveLabel({ ...cites, ...onHomepage, label: "bug" })),
      Story.then(anasWebsite),
      homepageLabels(["ready-for-agent"]),
    ),
  );

  it.effect("removes a retired label from a completed task, as a late note", () =>
    story(
      ...homepageToLabel,
      Story.given(
        anasWebsite,
        labelled(homepage, bug),
        completed(homepage),
        new LabelRetired({ ...cites, labelId: bugLabel, actor }),
      ),
      Story.when(new RemoveLabel({ ...cites, ...onHomepage, label: "Bug" })),
      Story.then(
        anasWebsite,
        new LabelRemoved({
          ...cites,
          taskId: homepage,
          labelId: bugLabel,
          name: "Bug",
          late: true,
          actor,
        }),
      ),
      homepageLabels([]),
      labelsLogged([
        { event: { _tag: "LabelAdded", taskId: homepage, labelId: bugLabel, name: "Bug" } },
        {
          event: {
            _tag: "LabelRemoved",
            taskId: homepage,
            labelId: bugLabel,
            name: "Bug",
            late: true,
          },
          late: true,
        },
      ]),
    ),
  );

  it.effect("rejects an unknown name, a missing task and another user", () =>
    story(
      ...homepageToLabel,
      Story.when(new RemoveLabel({ ...cites, ...onHomepage, label: "bugs" })),
      Story.rejected(new UnknownLabel({ label: "bugs", labels: listed })),
      Story.when(new RemoveLabel({ ...cites, ...at, taskId: footer, label: "Bug" })),
      Story.rejected(new NoSuchTask({ taskId: footer })),
      Story.provide(CurrentActor, benInClaudeCode),
      Story.when(new RemoveLabel({ ...cites, ...onHomepage, label: "Bug" })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});

describe("EditLabel's group", () => {
  it.effect("is rejected when a task would have two labels of it, listing completed ones too", () =>
    story(
      ...homepageToLabel,
      Story.given(
        anasWebsite,
        created(footer),
        created(hero),
        labelled(homepage, bug),
        labelled(homepage, ready),
        labelled(footer, bug),
        labelled(footer, needsInfo),
        completed(footer),
        labelled(hero, bug),
        new LabelRetired({ ...cites, labelId: needsInfoLabel, actor }),
      ),
      Story.when(new EditLabel({ ...cites, ...at, labelId: bugLabel, group: "TRIAGE" })),
      Story.rejected(
        new LabelGroupConflict({
          labelId: bugLabel,
          group: "TRIAGE",
          taskIds: [homepage, footer],
        }),
      ),
      Story.then(anasWebsite),
      Story.when(new RemoveLabel({ ...cites, ...onHomepage, label: "Bug" })),
      Story.when(new RemoveLabel({ ...cites, ...at, taskId: footer, label: "Bug" })),
      Story.when(new EditLabel({ ...cites, ...at, labelId: bugLabel, group: "TRIAGE" })),
      Story.then(
        anasWebsite,
        new LabelRemoved({ ...cites, taskId: homepage, labelId: bugLabel, name: "Bug", actor }),
        new LabelRemoved({
          ...cites,
          taskId: footer,
          labelId: bugLabel,
          name: "Bug",
          late: true,
          actor,
        }),
        new LabelEdited({ ...cites, labelId: bugLabel, group: "TRIAGE", actor }),
      ),
    ),
  );
});

describe("CreateTask with labels", () => {
  const createFooter = (labels: ReadonlyArray<string>) =>
    new CreateTask({ ...cites, ...at, taskId: footer, title: footer, parentId: homepage, labels });

  it.effect(
    "adds each label once, in the order sent, after creating the task, and none from its parent",
    () =>
      story(
        ...homepageToLabel,
        Story.given(anasWebsite, labelled(homepage, needsInfo)),
        Story.when(createFooter(["ready-for-agent", "BUG", "Ready-For-Agent"])),
        Story.then(
          anasWebsite,
          created(footer, homepage),
          labelled(footer, ready),
          labelled(footer, bug),
        ),
        Story.then(anasTaskIndex, indexed(footer)),
        Story.query(ProjectOutline, { projectId: website }, (outline) => {
          expect(outline.tasks.map((task) => task.labels)).toEqual([
            ["needs-info"],
            ["ready-for-agent", "Bug"],
          ]);
        }),
        Story.query(TaskActivityLog, { taskId: footer }, (page) => {
          expect(
            page.entries.map(({ outcome }) =>
              outcome._tag === "Applied" ? [outcome.event._tag, outcome.event.name] : [],
            ),
          ).toEqual([
            ["TaskCreated", undefined],
            ["LabelAdded", "ready-for-agent"],
            ["LabelAdded", "Bug"],
          ]);
        }),
      ),
  );

  it.effect("rejects an unknown label, a retired one and two from one group", () =>
    story(
      ...homepageToLabel,
      Story.when(createFooter(["Bug", "bugs"])),
      Story.rejected(new UnknownLabel({ label: "bugs", labels: listed })),
      Story.when(createFooter(["Bug", "ready-for-agent", "needs-info"])),
      Story.rejected(
        new LabelsShareGroup({ group: "Triage", labels: ["ready-for-agent", "needs-info"] }),
      ),
      Story.given(anasWebsite, new LabelRetired({ ...cites, labelId: bugLabel, actor })),
      Story.when(createFooter(["Bug"])),
      Story.rejected(new LabelIsRetired({ label: "Bug" })),
      Story.then(anasWebsite),
      Story.then(anasTaskIndex),
    ),
  );
});

describe("TaskContext", () => {
  it.effect("gives its task's labels in full, and names for the tasks around it", () =>
    story(
      ...homepageToLabel,
      Story.given(anasTaskIndex, indexed(hero)),
      Story.given(
        anasWebsite,
        created(hero, homepage),
        created(footer, homepage),
        created(heroCopy, hero),
        labelled(homepage, needsInfo),
        labelled(hero, bug),
        labelled(footer, ready),
        labelled(heroCopy, bug),
        new LabelRetired({ ...cites, labelId: bugLabel, actor }),
      ),
      Story.query(TaskContext, { taskId: hero }, (context) => {
        expect(context.task.labels).toEqual([{ ...bug, retired: true }]);
        expect(context.ancestors.map((task) => task.labels)).toEqual([["needs-info"]]);
        expect(context.subtree.map((task) => task.labels)).toEqual([["Bug"]]);
        expect(context.siblings.map((task) => task.labels)).toEqual([["ready-for-agent"]]);
      }),
    ),
  );
});

describe("ReadyTasks by label", () => {
  const readyWith = (label: string, expected: ReadonlyArray<readonly [TaskId, string[]]>) =>
    Story.query(ReadyTasks, { projectId: website, label }, (result) => {
      expect(result.tasks.map((task) => [task.taskId, task.labels])).toEqual(expected);
    });

  it.effect("lists only the ready tasks with the label, retired or not, ignoring case", () =>
    story(
      ...homepageToLabel,
      Story.given(
        anasWebsite,
        created(footer),
        created(hero),
        labelled(homepage, bug),
        labelled(footer, ready),
        labelled(hero, bug),
        completed(hero),
      ),
      Story.query(ReadyTasks, { projectId: website }, (result) => {
        expect(result.tasks.map((task) => [task.taskId, task.labels])).toEqual([
          [homepage, ["Bug"]],
          [footer, ["ready-for-agent"]],
        ]);
      }),
      readyWith("Ready-For-Agent", [[footer, ["ready-for-agent"]]]),
      readyWith("needs-info", []),
      Story.given(anasWebsite, new LabelRetired({ ...cites, labelId: bugLabel, actor })),
      readyWith("bug", [[homepage, ["Bug"]]]),
    ),
  );

  it.effect("still lists open subtasks that don't have the label", () =>
    story(
      ...homepageToLabel,
      Story.given(anasWebsite, created(hero, homepage), labelled(homepage, ready)),
      Story.query(ReadyTasks, { projectId: website, label: "ready-for-agent" }, (result) => {
        expect(result.tasks.map((task) => [task.taskId, task.openSubtasks])).toEqual([
          [homepage, [hero]],
        ]);
      }),
    ),
  );

  it.effect("rejects an unknown label, listing the project's labels", () =>
    story(
      ...homepageToLabel,
      Story.query(ReadyTasks, { projectId: website, label: "bugs" }),
      Story.rejected(new UnknownLabel({ label: "bugs", labels: listed })),
    ),
  );
});

describe("a project stored before labels", () => {
  it("decodes with no labels, on it or on its tasks", () => {
    const decode = Schema.decodeUnknownSync(Schema.toCodecJson(ProjectState));
    const stored = {
      _tag: "Active",
      name: "Website",
      sections: [],
      tasks: [
        {
          taskId: homepage,
          title: "Homepage",
          description: "",
          status: "open",
          level: "untriaged",
          sectionId: null,
          parentId: null,
          requestedBy: [],
          waitingOn: [],
          blockedBy: [],
          followUpOf: [],
          relatesTo: [],
          notes: [],
        },
      ],
    };
    expect(decode(stored)).toMatchObject({ labels: [], tasks: [{ taskId: homepage, labels: [] }] });
  });
});
