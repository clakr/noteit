import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { NoteAdded } from "../src/note/add-note.command.ts";
import { NoteEdited } from "../src/note/edit-note.command.ts";
import { NoSuchNote } from "../src/note/no-such-note.rejection.ts";
import { NoteWouldBeEmpty, ReplaceInNote } from "../src/note/replace-in-note.command.ts";
import { TaskNotes } from "../src/note/task-notes.query.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { CitedSource } from "../src/source/cited-source.context.ts";
import { NoSuchSource } from "../src/source/no-such-source.rejection.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { TaskDescriptionEdited } from "../src/task/edit-task.command.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { ReplaceInDescription } from "../src/task/replace-in-description.command.ts";
import { TaskContext } from "../src/task/task-context.query.ts";
import { TaskIsCompleted } from "../src/task/task-is-completed.rejection.ts";
import { ManyMatches } from "../src/text/many-matches.rejection.ts";
import { NoMatch } from "../src/text/no-match.rejection.ts";
import {
  ana,
  anaInClaudeCode,
  anasTaskIndex,
  anasWebsite,
  ben,
  benInClaudeCode,
  cites,
  citing,
  evidence,
  footer,
  homepage,
  indexed,
  missingNote,
  relayedSource,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };
const onHomepage = { ...at, taskId: homepage };
const actor = anaInClaudeCode;

const draft = "Hero copy: draft. Footer copy: draft.";

const homepageTask = [
  Story.given(
    anasWebsite,
    websiteCreated,
    new TaskCreated({
      ...cites,
      taskId: homepage,
      title: "Homepage",
      description: draft,
      sectionId: null,
      parentId: null,
      actor,
    }),
    new NoteAdded({ ...cites, taskId: homepage, noteId: evidence, body: draft, actor }),
  ),
  Story.provide(CurrentActor, actor),
  citing,
] as const;

const inDescription = (find: string, replace: string, replaceAll?: boolean) =>
  new ReplaceInDescription({
    ...cites,
    ...onHomepage,
    find,
    replace,
    ...(replaceAll === undefined ? {} : { replaceAll }),
  });

const inNote = (find: string, replace: string, replaceAll?: boolean) =>
  new ReplaceInNote({
    ...cites,
    ...onHomepage,
    noteId: evidence,
    find,
    replace,
    ...(replaceAll === undefined ? {} : { replaceAll }),
  });

const descriptionEdited = (description: string) =>
  new TaskDescriptionEdited({
    ...cites,
    taskId: homepage,
    description,
    previousDescription: draft,
    actor,
  });

const noteEdited = (body: string, late?: true) =>
  new NoteEdited({
    ...cites,
    taskId: homepage,
    noteId: evidence,
    body,
    previousBody: draft,
    ...(late === undefined ? {} : { late }),
    actor,
  });

describe("ReplaceInDescription", () => {
  it.effect("replaces a unique match, keeping the previous description", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.when(inDescription("Hero copy: draft", "Hero copy: final")),
      Story.then(anasWebsite, descriptionEdited("Hero copy: final. Footer copy: draft.")),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.task.description).toBe("Hero copy: final. Footer copy: draft.");
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)?.outcome).toMatchObject({
          _tag: "Applied",
          event: {
            _tag: "TaskDescriptionEdited",
            description: "Hero copy: final. Footer copy: draft.",
            previousDescription: draft,
          },
        });
      }),
    ),
  );

  it.effect("rejects text it can't find, matching case", () =>
    story(
      ...homepageTask,
      Story.when(inDescription("hero copy", "Hero")),
      Story.rejected(new NoMatch()),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a repeated match unless replaceAll is set, then replaces every one", () =>
    story(
      ...homepageTask,
      Story.when(inDescription("draft", "final")),
      Story.rejected(new ManyMatches({ matches: 2 })),
      Story.when(inDescription("draft", "final", false)),
      Story.rejected(new ManyMatches({ matches: 2 })),
      Story.when(inDescription("draft", "final", true)),
      Story.then(anasWebsite, descriptionEdited("Hero copy: final. Footer copy: final.")),
    ),
  );

  it.effect("counts matches that don't overlap, from the left", () =>
    story(
      Story.given(
        anasWebsite,
        websiteCreated,
        new TaskCreated({
          ...cites,
          taskId: homepage,
          title: "Homepage",
          description: "aaa",
          sectionId: null,
          parentId: null,
          actor,
        }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(inDescription("aa", "b")),
      Story.then(
        anasWebsite,
        new TaskDescriptionEdited({
          ...cites,
          taskId: homepage,
          description: "ba",
          previousDescription: "aaa",
          actor,
        }),
      ),
    ),
  );

  it.effect("inserts $ patterns in replace as they are", () =>
    story(
      ...homepageTask,
      Story.when(inDescription("Hero copy", "$& $1 $$")),
      Story.then(anasWebsite, descriptionEdited("$& $1 $$: draft. Footer copy: draft.")),
    ),
  );

  it.effect("may leave the description empty", () =>
    story(
      ...homepageTask,
      Story.when(inDescription(draft, "")),
      Story.then(anasWebsite, descriptionEdited("")),
    ),
  );

  it.effect("records nothing when the text stays the same, but still checks the citation", () =>
    story(
      ...homepageTask,
      Story.when(inDescription("Hero copy", "Hero copy")),
      Story.then(anasWebsite),
      Story.provide(CitedSource, null),
      Story.when(inDescription("Hero copy", "Hero copy")),
      Story.rejected(new NoSuchSource({ sourceId: relayedSource })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a completed task, a missing task and another user's space", () =>
    story(
      ...homepageTask,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(inDescription("Hero copy", "Hero")),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(
        new ReplaceInDescription({ ...cites, ...at, taskId: footer, find: "x", replace: "y" }),
      ),
      Story.rejected(new NoSuchTask({ taskId: footer })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(inDescription("Hero copy", "Hero")),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});

describe("ReplaceInNote", () => {
  it.effect("replaces a unique match, keeping the previous body in the activity log", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.when(inNote("Footer copy: draft", "Footer copy: final")),
      Story.then(anasWebsite, noteEdited("Hero copy: draft. Footer copy: final.")),
      Story.query(TaskNotes, { taskId: homepage }, (result) => {
        expect(result.notes.map((n) => n.body)).toEqual(["Hero copy: draft. Footer copy: final."]);
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)?.outcome).toMatchObject({
          _tag: "Applied",
          event: {
            _tag: "NoteEdited",
            body: "Hero copy: draft. Footer copy: final.",
            previousBody: draft,
          },
        });
      }),
    ),
  );

  it.effect("rejects text it can't find", () =>
    story(
      ...homepageTask,
      Story.when(inNote("Header", "Nav")),
      Story.rejected(new NoMatch()),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a repeated match unless replaceAll is set, then replaces every one", () =>
    story(
      ...homepageTask,
      Story.when(inNote("copy", "text")),
      Story.rejected(new ManyMatches({ matches: 2 })),
      Story.when(inNote("copy", "text", true)),
      Story.then(anasWebsite, noteEdited("Hero text: draft. Footer text: draft.")),
    ),
  );

  it.effect("inserts $ patterns in replace as they are", () =>
    story(
      ...homepageTask,
      Story.when(inNote("draft", "$&-$'", true)),
      Story.then(anasWebsite, noteEdited("Hero copy: $&-$'. Footer copy: $&-$'.")),
    ),
  );

  it.effect("rejects a body that would be empty", () =>
    story(
      ...homepageTask,
      Story.when(inNote(draft, "")),
      Story.rejected(new NoteWouldBeEmpty({ taskId: homepage, noteId: evidence })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("flags a replacement on a completed task as a late note", () =>
    story(
      ...homepageTask,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(inNote("Hero copy: draft", "Hero copy: final")),
      Story.then(anasWebsite, noteEdited("Hero copy: final. Footer copy: draft.", true)),
    ),
  );

  it.effect("records nothing when the text stays the same, but still checks the citation", () =>
    story(
      ...homepageTask,
      Story.when(inNote("draft", "draft", true)),
      Story.then(anasWebsite),
      Story.provide(CitedSource, null),
      Story.when(inNote("draft", "draft", true)),
      Story.rejected(new NoSuchSource({ sourceId: relayedSource })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a missing match before seeing the text wouldn't change", () =>
    story(...homepageTask, Story.when(inNote("final", "final")), Story.rejected(new NoMatch())),
  );

  it.effect("rejects a note the task doesn't have, and another user's space", () =>
    story(
      ...homepageTask,
      Story.when(
        new ReplaceInNote({
          ...cites,
          ...onHomepage,
          noteId: missingNote,
          find: "x",
          replace: "y",
        }),
      ),
      Story.rejected(new NoSuchNote({ taskId: homepage, noteId: missingNote })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(inNote("Hero", "Planted")),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});
