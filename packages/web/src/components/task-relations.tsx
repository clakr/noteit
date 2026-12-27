import type { TaskContextResult } from "@noteit/domain/task/task-context.query";
import type { ProjectId } from "@noteit/domain/project/project.id";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type * as DateTime from "effect/DateTime";
import * as Match from "effect/Match";
import { type ReactNode, useId } from "react";
import { type Connection, ConnectionLabel } from "@/components/connection-label.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { PersonName } from "@/components/person-name.tsx";
import { StatusIcon } from "@/components/task-state.tsx";
import { formatFollowUpDate, isBeforeToday, localNow } from "@/follow-up-date.ts";
import { taskLink } from "@/links.ts";
import type { NoteitReads } from "@/noteit-reads.ts";
import { listProjects } from "@/queries.ts";

type Relations = TaskContextResult["relations"];
type RelatedTask = Relations["blockedBy"][number];
type RelatedFollowUp = Relations["followUpOf"][number];
type RelatedElsewhere = Relations["relatesTo"][number];
type Wait = Relations["waitingOn"][number];

function Group({
  connection,
  children,
}: {
  connection: Exclude<Connection, "family">;
  children: ReactNode[];
}) {
  const id = useId();
  if (children.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <ConnectionLabel connection={connection} id={id} />
      <ul aria-labelledby={id} className="flex flex-col gap-1 px-2">
        {children}
      </ul>
    </div>
  );
}

function TaskRow({ task, children }: { task: RelatedTask; children?: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-sm">
      <span className="flex h-5 items-center">
        <StatusIcon status={task.status} />
      </span>
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
        <Link {...taskLink(task)} className="min-w-0 wrap-anywhere hover:underline">
          {task.title}
        </Link>
        {children}
      </span>
    </li>
  );
}

function FollowUpRow({ task }: { task: RelatedFollowUp }) {
  return (
    <TaskRow task={task}>
      <Badge variant="secondary">{task.kind}</Badge>
    </TaskRow>
  );
}

function RelatesToRow({
  task,
  reads,
  projectId,
}: {
  task: RelatedElsewhere;
  reads: NoteitReads;
  projectId: ProjectId;
}) {
  const elsewhere = task.projectId !== projectId;
  const projects = useQuery({ ...listProjects(reads), enabled: elsewhere });
  const name = projects.data?.projects.find(
    (project) => project.projectId === task.projectId,
  )?.name;
  return (
    <TaskRow task={task}>
      {elsewhere && name !== undefined && (
        <span className="min-w-0 wrap-anywhere text-muted-foreground">{name}</span>
      )}
    </TaskRow>
  );
}

function WaitRow({ wait, reads, now }: { wait: Wait; reads: NoteitReads; now: DateTime.Zoned }) {
  return (
    <li className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-sm wrap-anywhere">
      {Match.valueTags(wait.on, {
        Person: ({ personId }) => <PersonName reads={reads} personId={personId} />,
        Text: ({ text }) => <span>{text}</span>,
      })}
      {wait.followUpOn !== null && (
        <span
          className={
            isBeforeToday(wait.followUpOn, now) ? "text-destructive" : "text-muted-foreground"
          }
        >
          follow up {formatFollowUpDate(wait.followUpOn, now)}
        </span>
      )}
    </li>
  );
}

const waitKey = (wait: Wait): string =>
  Match.valueTags(wait.on, {
    Person: ({ personId }) => `person:${personId}`,
    Text: ({ text }) => `text:${text}`,
  });

export const hasRelations = (relations: Relations): boolean =>
  Object.values(relations).some((group) => group.length > 0);

export function RelationGroups({
  relations,
  reads,
  projectId,
  now,
}: {
  relations: Relations;
  reads: NoteitReads;
  projectId: ProjectId;
  now: number;
}) {
  const localTime = localNow(now);
  return (
    <>
      <Group connection="blockedBy">
        {relations.blockedBy.map((task) => (
          <TaskRow key={task.taskId} task={task} />
        ))}
      </Group>
      <Group connection="blocks">
        {relations.blocks.map((task) => (
          <TaskRow key={task.taskId} task={task} />
        ))}
      </Group>
      <Group connection="followUpOf">
        {relations.followUpOf.map((task) => (
          <FollowUpRow key={task.taskId} task={task} />
        ))}
      </Group>
      <Group connection="followedUpBy">
        {relations.followedUpBy.map((task) => (
          <FollowUpRow key={task.taskId} task={task} />
        ))}
      </Group>
      <Group connection="relatesTo">
        {relations.relatesTo.map((task) => (
          <RelatesToRow key={task.taskId} task={task} reads={reads} projectId={projectId} />
        ))}
      </Group>
      <Group connection="waitingOn">
        {relations.waitingOn.map((wait) => (
          <WaitRow key={waitKey(wait)} wait={wait} reads={reads} now={localTime} />
        ))}
      </Group>
    </>
  );
}
