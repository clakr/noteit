import * as Domain from "@alchemy.run/domain";
import { RejectedWrites } from "./activity/rejected-writes.aggregate.ts";
import { TaskActivity } from "./activity/task-activity.view.ts";
import { TaskActivityLog } from "./activity/task-activity-log.query.ts";
import { AttachmentFiling } from "./note/attachment-filing.policy.ts";
import { OpenFyis } from "./note/open-fyis.query.ts";
import { Guide } from "./guide/guide.query.ts";
import { TaskNotes } from "./note/task-notes.query.ts";
import { UploadUrl } from "./note/upload-url.query.ts";
import { FindPeople } from "./people/find-people.query.ts";
import { ListPeople } from "./people/list-people.query.ts";
import { PeopleDirectory } from "./people/people-directory.aggregate.ts";
import { PeopleList } from "./people/people-list.view.ts";
import { ListProjects } from "./project/list-projects.query.ts";
import { Project } from "./project/project.aggregate.ts";
import { ProjectOutline } from "./project/project-outline.query.ts";
import { ProjectList } from "./project/project-list.view.ts";
import { AddingRelatesTo } from "./task/adding-relates-to.decision.ts";
import { RemovingRelatesTo } from "./task/removing-relates-to.decision.ts";
import { BlockedTasks } from "./task/blocked-tasks.query.ts";
import { ReadyTasks } from "./task/ready-tasks.query.ts";
import { RevisitsDue } from "./task/revisits-due.query.ts";
import { TaskContext } from "./task/task-context.query.ts";
import { UntriagedTasks } from "./task/untriaged-tasks.query.ts";
import { WaitingByPerson } from "./task/waiting-by-person.query.ts";
import { CreatingSource } from "./source/creating-source.decision.ts";
import { LinkingSourceToProject } from "./source/linking-source-to-project.decision.ts";
import { LoggingRead } from "./source/logging-read.decision.ts";
import { GetProjectReads } from "./source/get-project-reads.query.ts";
import { GetSource } from "./source/get-source.query.ts";
import { ListSources } from "./source/list-sources.query.ts";
import { ProjectReads } from "./source/project-reads.view.ts";
import { Source } from "./source/source.aggregate.ts";
import { SourceKindHistory } from "./source/source-kind-history.view.ts";
import { SourceList } from "./source/source-list.view.ts";
import { LoginIdentity } from "./user/login-identity.aggregate.ts";
import { UserProfile } from "./user/user-profile.view.ts";
import { WhoAmI } from "./user/who-am-i.query.ts";

export class Noteit extends Domain.Model("Noteit", {
  aggregates: [Project, PeopleDirectory, Source, LoginIdentity, RejectedWrites],
  decisions: [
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
  ],
}) {}
