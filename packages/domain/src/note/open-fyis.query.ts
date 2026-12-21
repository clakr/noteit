import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { NoSuchPerson } from "../people/no-such-person.rejection.ts";
import { checkPeopleAccess } from "../people/people-access.ts";
import { PeopleList } from "../people/people-list.view.ts";
import { PersonId } from "../people/person.id.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { Project } from "../project/project.aggregate.ts";
import { ProjectId, projectKey } from "../project/project.id.ts";
import { ProjectList } from "../project/project-list.view.ts";
import { Session } from "../session.middleware.ts";
import { TaskStatus } from "../task/task-status.ts";
import { TaskId } from "../task/task.id.ts";
import { toolDescription } from "../tool-description.ts";
import { UserId } from "../user/user.id.ts";
import { NoteId } from "./note.id.ts";

export const OpenFyi = Schema.Struct({
  projectId: ProjectId,
  taskId: TaskId,
  taskTitle: Schema.NonEmptyString,
  taskStatus: TaskStatus,
  noteId: NoteId,
  body: Schema.NonEmptyString,
  to: Schema.Array(PersonId),
  late: Schema.Boolean,
  replacedBy: Schema.NullOr(NoteId),
});
type OpenFyi = typeof OpenFyi.Type;

export class OpenFyis extends Domain.Query(
  "OpenFyis",
  {
    input: { spaceId: UserId, personId: PersonId },
    success: Schema.Struct({
      personId: PersonId,
      name: Schema.NonEmptyString,
      fyis: Schema.Array(OpenFyi),
    }),
    waitsFor: [PeopleList, ProjectList],
    middleware: [Session],
    rejects: [NoAccess, NoSuchPerson],
  },
  {
    description: toolDescription(
      "The open FYIs addressed to a person, across all your projects, so you know what to tell them. " +
        "Each names its task and note; resolve one with ResolveFyi once they have been told. " +
        "replacedBy is the note that replaces it, or null while it is current. " +
        "In your projects' order, then in the order they were written.",
      { spaceId: "<your userId>", personId: "<person id>" },
    ),
  },
) {}

export const OpenFyisLive = OpenFyis.toLayer(
  Effect.gen(function* () {
    const peopleLists = yield* PeopleList;
    const projectLists = yield* ProjectList;
    const projects = yield* Project;
    return Effect.fn(function* ({ spaceId, personId }) {
      yield* checkPeopleAccess(spaceId);
      const people = Option.match(yield* peopleLists.get(spaceId).pipe(Effect.orDie), {
        onNone: () => [],
        onSome: (l) => l.people,
      });
      const person = people.find((p) => p.personId === personId);
      if (person === undefined) return yield* new NoSuchPerson({ personId });

      const summaries = Option.match(yield* projectLists.get(spaceId).pipe(Effect.orDie), {
        onNone: () => [],
        onSome: (l) => l.projects,
      });
      const fyis: Array<OpenFyi> = [];
      for (const { projectId } of summaries) {
        const project = yield* projects.get(projectKey(spaceId, projectId));
        if (project._tag !== "Active") continue;
        for (const task of project.tasks)
          for (const note of task.notes)
            if (note.fyi?.status === "open" && note.fyi.to.includes(personId))
              fyis.push({
                projectId,
                taskId: task.taskId,
                taskTitle: task.title,
                taskStatus: task.status,
                noteId: note.noteId,
                body: note.body,
                to: note.fyi.to,
                late: note.late,
                replacedBy: note.replacedBy,
              });
      }
      return { ...person, fyis };
    });
  }),
);
