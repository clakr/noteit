import * as Layer from "effect/Layer";
import { TaskActivityLogLive } from "./activity/task-activity-log.query.ts";
import { AttachmentFilingLive } from "./note/attachment-filing.policy.ts";
import { OpenFyisLive } from "./note/open-fyis.query.ts";
import { GuideLive } from "./guide/guide.live.ts";
import { TaskNotesLive } from "./note/task-notes.query.ts";
import { UploadUrlLive } from "./note/upload-url.query.ts";
import { FindPeopleLive } from "./people/find-people.query.ts";
import { ListPeopleLive } from "./people/list-people.query.ts";
import { ListProjectsLive } from "./project/list-projects.query.ts";
import { ProjectOutlineLive } from "./project/project-outline.query.ts";
import { BlockedTasksLive } from "./task/blocked-tasks.query.ts";
import { ReadyTasksLive } from "./task/ready-tasks.query.ts";
import { RevisitsDueLive } from "./task/revisits-due.query.ts";
import { TaskContextLive } from "./task/task-context.query.ts";
import { UntriagedTasksLive } from "./task/untriaged-tasks.query.ts";
import { WaitingByPersonLive } from "./task/waiting-by-person.query.ts";
import { GetProjectReadsLive } from "./source/get-project-reads.query.ts";
import { GetSourceLive } from "./source/get-source.query.ts";
import { ListSourcesLive } from "./source/list-sources.query.ts";
import { WhoAmILive } from "./user/who-am-i.query.ts";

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
  AttachmentFilingLive,
);
