import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as Schema from "effect/Schema";
import { HarnessSession } from "../src/activity/harness-session.context.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { CitedSource } from "../src/source/cited-source.context.ts";
import { Noteit } from "../src/noteit.model.ts";
import { CreateTask, TaskCreated } from "../src/task/create-task.command.ts";
import { StartTask, TaskStarted } from "../src/task/start-task.command.ts";
import {
  agentSource,
  ana,
  anaInOpenCode,
  anasTaskIndex,
  anasWebsite,
  cites,
  citing,
  homepage,
  indexed,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const actor = anaInOpenCode;
const onHomepage = { spaceId: ana, projectId: website, taskId: homepage };

const fromHarness = { harness: "opencode", sessionId: "<harness session id>" };
const sentByAgent = { harness: "<harness>", sessionId: "<agent session id>" };
const subagent = {
  harness: "<harness>",
  sessionId: "<subagent session id>",
  parentSessionId: "<parent session id>",
};

const homepageCreated = new TaskCreated({
  taskId: homepage,
  title: "Homepage",
  description: "",
  sectionId: null,
  parentId: null,
  actor,
  ...cites,
});

describe("the session a write is logged with", () => {
  it.effect("is the harness session when the write sends none", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.provide(HarnessSession, fromHarness),
      Story.when(new CreateTask({ ...onHomepage, title: "Homepage", ...cites })),
      Story.then(anasWebsite, new TaskCreated({ ...homepageCreated, session: fromHarness })),
      Story.then(anasTaskIndex, indexed(homepage)),
    ),
  );

  it.effect("is the one the write sends, over the harness session", () =>
    story(
      Story.given(anasWebsite, websiteCreated, homepageCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.provide(HarnessSession, fromHarness),
      Story.when(new StartTask({ ...onHomepage, ...cites, session: subagent })),
      Story.then(
        anasWebsite,
        new TaskStarted({ taskId: homepage, actor, ...cites, session: subagent }),
      ),
    ),
  );

  it.effect("is the cited agent source's session when the write and the harness give none", () => {
    const citesAgent = { source: { sourceId: agentSource } };
    return story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      Story.provide(CitedSource, {
        sourceId: agentSource,
        kind: { _tag: "agent", ...sentByAgent },
      }),
      Story.when(new CreateTask({ ...onHomepage, title: "Homepage", ...citesAgent })),
      Story.then(
        anasWebsite,
        new TaskCreated({ ...homepageCreated, ...citesAgent, session: sentByAgent }),
      ),
      Story.then(anasTaskIndex, indexed(homepage)),
    );
  });

  it.effect("is left out when neither the write nor the harness gives one", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new CreateTask({ ...onHomepage, title: "Homepage", ...cites })),
      Story.then(anasWebsite, homepageCreated),
      Story.then(anasTaskIndex, indexed(homepage)),
    ),
  );

  it.effect("shows a subagent's parent session in the task's activity log", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      Story.given(anasWebsite, websiteCreated, homepageCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new StartTask({ ...onHomepage, ...cites, session: subagent })),
      Story.then(
        anasWebsite,
        new TaskStarted({ taskId: homepage, actor, ...cites, session: subagent }),
      ),
      Story.query(TaskActivityLog, { taskId: homepage }, [
        { outcome: { _tag: "Applied", event: { _tag: "TaskCreated" } } },
        { session: subagent, outcome: { _tag: "Applied", event: { _tag: "TaskStarted" } } },
      ]),
    ),
  );

  it.effect("shows an event logged before parent sessions existed", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      Story.given(
        anasWebsite,
        websiteCreated,
        new TaskCreated({ ...homepageCreated, session: sentByAgent }),
      ),
      Story.provide(CurrentActor, actor),
      Story.query(TaskActivityLog, { taskId: homepage }, [{ session: sentByAgent }]),
    ),
  );
});

describe("a stored event's session", () => {
  const decode = Schema.decodeUnknownSync(Schema.toCodecJson(TaskStarted));
  const stored = {
    _tag: "TaskStarted",
    taskId: homepage,
    actor: Schema.encodeSync(Schema.toCodecJson(CurrentActor.schema))(actor),
    ...cites,
  };

  it("decodes without a parent session", () => {
    expect(decode({ ...stored, session: sentByAgent }).session).toEqual(sentByAgent);
  });

  it("decodes with a parent session", () => {
    expect(decode({ ...stored, session: subagent }).session).toEqual(subagent);
  });
});
