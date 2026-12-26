import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import {
  RecordRejectedWrite,
  WriteRejected,
} from "../src/activity/record-rejected-write.command.ts";
import { RejectedWrites } from "../src/activity/rejected-writes.aggregate.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { CreateTask, TaskCreated } from "../src/task/create-task.command.ts";
import { EditTask, TaskRetitled } from "../src/task/edit-task.command.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { StartTask, TaskStarted } from "../src/task/start-task.command.ts";
import { SourceCreated } from "../src/source/create-source.command.ts";
import { Source } from "../src/source/source.aggregate.ts";
import { sourceKey } from "../src/source/source.id.ts";
import {
  ana,
  anaInClaudeCode,
  anaInOpenCode,
  anasTaskIndex,
  anasWebsite,
  ben,
  benInClaudeCode,
  cites,
  citing,
  footer,
  homepage,
  indexed,
  relayedSource,
  relayedSourceKind,
  shop,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };
const onHomepage = { ...at, taskId: homepage };

const session = { harness: "<harness>", sessionId: "<session id>" };
const anasRelayed = Source.ref(sourceKey(ana, relayedSource));
const relayedCreated = new SourceCreated({
  name: "A phone call",
  kind: relayedSourceKind,
  projectIds: [],
  personIds: [],
  actor: anaInClaudeCode,
});

const homepageCreated = new TaskCreated({
  ...cites,
  taskId: homepage,
  title: "Homepage",
  description: "",
  sectionId: null,
  parentId: null,
  actor: anaInClaudeCode,
});

const anasRejections = RejectedWrites.ref(ana);
const bensRejections = RejectedWrites.ref(ben);

describe("TaskActivityLog", () => {
  it.effect("logs each write with its actor, and the reason, source and session sent with it", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasRelayed, relayedCreated),
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.when(
        new CreateTask({
          ...cites,
          ...onHomepage,
          title: "Homepage",
          reason: "Asked for",
          session,
        }),
      ),
      Story.then(
        anasWebsite,
        new TaskCreated({
          ...cites,
          taskId: homepage,
          title: "Homepage",
          description: "",
          sectionId: null,
          parentId: null,
          actor: anaInClaudeCode,
          reason: "Asked for",
          session,
        }),
      ),
      Story.then(anasTaskIndex, indexed(homepage)),
      Story.provide(CurrentActor, anaInOpenCode),
      citing,
      Story.when(new StartTask({ ...onHomepage, ...cites })),
      Story.then(
        anasWebsite,
        new TaskStarted({ ...cites, taskId: homepage, actor: anaInOpenCode }),
      ),
      Story.query(TaskActivityLog, onHomepage, [
        {
          actor: anaInClaudeCode,
          reason: "Asked for",
          source: {
            _tag: "Cited",
            sourceId: relayedSource,
            name: "A phone call",
            kind: relayedSourceKind,
          },
          session,
          outcome: {
            _tag: "Applied",
            event: {
              _tag: "TaskCreated",
              taskId: homepage,
              title: "Homepage",
              description: "",
              sectionId: null,
              parentId: null,
            },
          },
        },
        {
          actor: anaInOpenCode,
          outcome: { _tag: "Applied", event: { _tag: "TaskStarted", taskId: homepage } },
        },
      ]),
    ),
  );

  it.effect("shows rejected writes next to the writes that went through, each with its actor", () =>
    story(
      Story.given(anasWebsite, websiteCreated, homepageCreated),
      Story.provide(CurrentActor, anaInOpenCode),
      citing,
      Story.when(
        new RecordRejectedWrite({
          spaceId: ana,
          commandId: "c-start-again",
          command: "StartTask",
          target: { spaceId: ana, projectId: website, taskId: homepage },
          rejection: { _tag: "TaskNotOpen", taskId: homepage, status: "in progress" },
          reason: "Picking it up",
        }),
      ),
      Story.then(
        anasRejections,
        new WriteRejected({
          commandId: "c-start-again",
          command: "StartTask",
          target: { spaceId: ana, projectId: website, taskId: homepage },
          rejection: { _tag: "TaskNotOpen", taskId: homepage, status: "in progress" },
          actor: anaInOpenCode,
          reason: "Picking it up",
        }),
      ),
      Story.query(TaskActivityLog, onHomepage, [
        {
          actor: anaInClaudeCode,
          outcome: { _tag: "Applied", event: { _tag: "TaskCreated", taskId: homepage } },
        },
        {
          commandId: "c-start-again",
          actor: anaInOpenCode,
          reason: "Picking it up",
          outcome: {
            _tag: "Rejected",
            command: "StartTask",
            rejection: { _tag: "TaskNotOpen", taskId: homepage, status: "in progress" },
          },
        },
      ]),
    ),
  );

  it.effect("keeps another user's rejected attempt out of the task's log", () =>
    story(
      Story.given(anasWebsite, websiteCreated, homepageCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(
        new RecordRejectedWrite({
          spaceId: ben,
          commandId: null,
          command: "StartTask",
          target: { spaceId: ana, projectId: website, taskId: homepage },
          rejection: { _tag: "NoAccess", spaceId: ana, yourUserId: ben },
        }),
      ),
      Story.then(
        bensRejections,
        new WriteRejected({
          commandId: null,
          command: "StartTask",
          target: { spaceId: ana, projectId: website, taskId: homepage },
          rejection: { _tag: "NoAccess", spaceId: ana, yourUserId: ben },
          actor: benInClaudeCode,
        }),
      ),
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.query(TaskActivityLog, onHomepage, [{ actor: anaInClaudeCode }]),
    ),
  );

  it.effect("only logs a task's own writes", () =>
    story(
      Story.given(anasWebsite, websiteCreated, homepageCreated),
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.when(new CreateTask({ ...cites, ...at, taskId: footer, title: "Footer" })),
      Story.then(
        anasWebsite,
        new TaskCreated({
          ...cites,
          taskId: footer,
          title: "Footer",
          description: "",
          sectionId: null,
          parentId: null,
          actor: anaInClaudeCode,
        }),
      ),
      Story.then(anasTaskIndex, indexed(footer)),
      Story.query(TaskActivityLog, { ...at, taskId: footer }, [
        { outcome: { _tag: "Applied", event: { _tag: "TaskCreated", taskId: footer } } },
      ]),
    ),
  );

  it.effect("pages through a task's log, oldest first", () =>
    story(
      Story.given(anasWebsite, websiteCreated, homepageCreated),
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.when(new EditTask({ ...cites, ...onHomepage, title: "Home" })),
      Story.then(
        anasWebsite,
        new TaskRetitled({ ...cites, taskId: homepage, title: "Home", actor: anaInClaudeCode }),
      ),
      Story.when(new StartTask({ ...onHomepage, ...cites })),
      Story.then(
        anasWebsite,
        new TaskStarted({ ...cites, taskId: homepage, actor: anaInClaudeCode }),
      ),
      Story.query(TaskActivityLog, onHomepage, (page) => {
        expect(page.entries).toHaveLength(3);
      }),
      Story.query(
        TaskActivityLog,
        onHomepage,
        (page) => {
          expect(page.entries.map((entry) => entry.outcome)).toMatchObject([
            { _tag: "Applied", event: { _tag: "TaskCreated" } },
            { _tag: "Applied", event: { _tag: "TaskRetitled", title: "Home" } },
          ]);
          expect(page.cursor).not.toBeNull();
        },
        { take: 2 },
      ),
      Story.query(
        TaskActivityLog,
        onHomepage,
        (page) => {
          expect(page.entries.map((entry) => entry.outcome)).toMatchObject([
            { _tag: "Applied", event: { _tag: "TaskStarted" } },
          ]);
          expect(page.cursor).toBeNull();
        },
        { take: 2, after: "2" },
      ),
    ),
  );

  it.effect("rejects reading a task in another user's space", () =>
    story(
      Story.given(anasWebsite, websiteCreated, homepageCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(TaskActivityLog, onHomepage),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );

  it.effect("rejects a task or project that doesn't exist", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.query(TaskActivityLog, onHomepage),
      Story.rejected(new NoSuchTask({ taskId: homepage })),
      Story.query(TaskActivityLog, { ...onHomepage, projectId: shop }),
      Story.rejected(new NoSuchProject({ projectId: shop })),
    ),
  );
});
