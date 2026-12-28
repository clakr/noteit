import * as Domain from "@alchemy.run/domain";
import * as Layer from "effect/Layer";
import { RejectedWrites } from "./activity/rejected-writes.aggregate.ts";
import { TaskActivity } from "./activity/task-activity.view.ts";
import { TaskActivityLog, TaskActivityLogLive } from "./activity/task-activity-log.query.ts";
import { AttachmentFiling, AttachmentFilingLive } from "./note/attachment-filing.policy.ts";
import { OpenFyis, OpenFyisLive } from "./note/open-fyis.query.ts";
import { Guide, GuideLive } from "./guide/guide.query.ts";
import { TaskNotes, TaskNotesLive } from "./note/task-notes.query.ts";
import { UploadUrl, UploadUrlLive } from "./note/upload-url.query.ts";
import { FindPeople, FindPeopleLive } from "./people/find-people.query.ts";
import { ListPeople, ListPeopleLive } from "./people/list-people.query.ts";
import { PeopleDirectory } from "./people/people-directory.aggregate.ts";
import { PeopleList } from "./people/people-list.view.ts";
import { ListProjects, ListProjectsLive } from "./project/list-projects.query.ts";
import { Project } from "./project/project.aggregate.ts";
import { ProjectOutline, ProjectOutlineLive } from "./project/project-outline.query.ts";
import { ProjectList } from "./project/project-list.view.ts";
import { AddingRelatesTo } from "./task/adding-relates-to.decision.ts";
import { CreatingTask } from "./task/creating-task.decision.ts";
import { TaskIndex } from "./task/task-index.aggregate.ts";
import { RemovingRelatesTo } from "./task/removing-relates-to.decision.ts";
import { BlockedTasks, BlockedTasksLive } from "./task/blocked-tasks.query.ts";
import { ReadyTasks, ReadyTasksLive } from "./task/ready-tasks.query.ts";
import { RevisitsDue, RevisitsDueLive } from "./task/revisits-due.query.ts";
import { TaskContext, TaskContextLive } from "./task/task-context.query.ts";
import { UntriagedTasks, UntriagedTasksLive } from "./task/untriaged-tasks.query.ts";
import { WaitingByPerson, WaitingByPersonLive } from "./task/waiting-by-person.query.ts";
import { CreatingSource } from "./source/creating-source.decision.ts";
import { LinkingSourceToProject } from "./source/linking-source-to-project.decision.ts";
import { LoggingRead } from "./source/logging-read.decision.ts";
import { GetProjectReads, GetProjectReadsLive } from "./source/get-project-reads.query.ts";
import { GetSource, GetSourceLive } from "./source/get-source.query.ts";
import { ListSources, ListSourcesLive } from "./source/list-sources.query.ts";
import { ProjectReads } from "./source/project-reads.view.ts";
import { Source } from "./source/source.aggregate.ts";
import { SourceKindHistory } from "./source/source-kind-history.view.ts";
import { SourceList } from "./source/source-list.view.ts";
import { LoginIdentity } from "./user/login-identity.aggregate.ts";
import { ActiveDays, ActiveDaysLive } from "./day/active-days.query.ts";
import { DayActivity } from "./day/day-activity.view.ts";
import { Day, DayLive } from "./day/day.query.ts";
import { UserProfile } from "./user/user-profile.view.ts";
import { WhoAmI, WhoAmILive } from "./user/who-am-i.query.ts";

export class Noteit extends Domain.Model("Noteit", {
  aggregates: [Project, TaskIndex, PeopleDirectory, Source, LoginIdentity, RejectedWrites],
  decisions: [
    CreatingTask,
    AddingRelatesTo,
    RemovingRelatesTo,
    CreatingSource,
    LinkingSourceToProject,
    LoggingRead,
  ],
  views: [
    ProjectList,
    PeopleList,
    SourceList,
    SourceKindHistory,
    ProjectReads,
    TaskActivity,
    UserProfile,
    DayActivity,
  ],
  policies: [AttachmentFiling],
  queries: [
    Guide,
    WhoAmI,
    ListProjects,
    ProjectOutline,
    UntriagedTasks,
    TaskActivityLog,
    ListPeople,
    FindPeople,
    WaitingByPerson,
    RevisitsDue,
    ReadyTasks,
    BlockedTasks,
    UploadUrl,
    TaskNotes,
    OpenFyis,
    TaskContext,
    ListSources,
    GetSource,
    GetProjectReads,
    Day,
    ActiveDays,
  ],
}) {}

export const NoteitHandlers = Layer.mergeAll(
  GuideLive,
  WhoAmILive,
  ListProjectsLive,
  ProjectOutlineLive,
  UntriagedTasksLive,
  TaskActivityLogLive,
  ListPeopleLive,
  FindPeopleLive,
  WaitingByPersonLive,
  RevisitsDueLive,
  ReadyTasksLive,
  BlockedTasksLive,
  UploadUrlLive,
  TaskNotesLive,
  OpenFyisLive,
  TaskContextLive,
  ListSourcesLive,
  GetSourceLive,
  GetProjectReadsLive,
  DayLive,
  ActiveDaysLive,
  AttachmentFilingLive,
);
