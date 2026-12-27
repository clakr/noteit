import type { TaskContextResult } from "@noteit/domain/task/task-context.query";
import type { ProjectId } from "@noteit/domain/project/project.id";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type * as DateTime from "effect/DateTime";
import * as Match from "effect/Match";
import { type ReactNode, useId } from "react";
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

function Group({ label, children }: { label: string; children: ReactNode[] }) {
  const id = useId();
  if (children.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <h3 id={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </h3>
      <ul aria-labelledby={id} className="flex flex-col gap-1">
        {children}
      </ul>
    </div>
  );
}

function TaskRow({ task, children }: { task: RelatedTask; children?: ReactNode }) {
  return (
    <li className="flex items-center gap-2 text-sm">
      <StatusIcon status={task.status} />
      <Link {...taskLink(task)} className="hover:underline">
        {task.title}
      </Link>
      {children}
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
      {elsewhere && name !== undefined && <span className="text-muted-foreground">{name}</span>}
    </TaskRow>
  );
}

function WaitRow({ wait, reads, now }: { wait: Wait; reads: NoteitReads; now: DateTime.Zoned }) {
  return (
    <li className="flex items-center gap-2 text-sm">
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

export function TaskRelations({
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
  if (Object.values(relations).every((group) => group.length === 0)) return null;
  const localTime = localNow(now);
  return (
    <section aria-labelledby="relations" className="flex flex-col gap-3">
      <h2 id="relations" className="text-sm font-medium text-muted-foreground">
        Relations
      </h2>
      <Group label="Blocked by">
        {relations.blockedBy.map((task) => (
          <TaskRow key={task.taskId} task={task} />
        ))}
      </Group>
      <Group label="Blocks">
        {relations.blocks.map((task) => (
          <TaskRow key={task.taskId} task={task} />
        ))}
      </Group>
      <Group label="Follow-up of">
        {relations.followUpOf.map((task) => (
          <FollowUpRow key={task.taskId} task={task} />
        ))}
      </Group>
      <Group label="Followed up by">
        {relations.followedUpBy.map((task) => (
          <FollowUpRow key={task.taskId} task={task} />
        ))}
      </Group>
      <Group label="Relates to">
        {relations.relatesTo.map((task) => (
          <RelatesToRow key={task.taskId} task={task} reads={reads} projectId={projectId} />
        ))}
      </Group>
      <Group label="Waiting on">
        {relations.waitingOn.map((wait) => (
          <WaitRow key={waitKey(wait)} wait={wait} reads={reads} now={localTime} />
        ))}
      </Group>
    </section>
  );
}
