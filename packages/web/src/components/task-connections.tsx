import type { Person } from "@noteit/domain/people/person";
import type { TaskContextResult } from "@noteit/domain/task/task-context.query";
import type { TaskId } from "@noteit/domain/task/task.id";
import { IconCalendar, IconHourglass } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import type * as DateTime from "effect/DateTime";
import * as Match from "effect/Match";
import { type ReactNode, useId } from "react";
import {
  CurrentNode,
  Diagram,
  type Edge,
  PlainNode,
  Row,
  TaskNode,
} from "@/components/connection-diagram.tsx";
import {
  type Connection,
  ConnectionLabel,
  relationLabels,
} from "@/components/connection-label.tsx";
import { usePeople } from "@/components/person-name.tsx";
import { StatusIcon, statusIcons } from "@/components/task-state.tsx";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatFollowUpDate, isBeforeToday, localNow } from "@/follow-up-date.ts";
import { initialsOf } from "@/initials.ts";
import { taskLink } from "@/links.ts";
import type { NoteitReads } from "@/noteit-reads.ts";
import { listProjects } from "@/queries.ts";

type Relations = TaskContextResult["relations"];
type CurrentTask = TaskContextResult["task"];
type Wait = Relations["waitingOn"][number];
type LinkedTask = { readonly title: string; readonly status: CurrentTask["status"] };

const subtasksOf = ({ task, subtree }: TaskContextResult) =>
  subtree.filter((subtask) => subtask.parentId === task.taskId);

export const hasConnections = (context: TaskContextResult): boolean =>
  context.ancestors.length > 0 ||
  context.siblings.length > 0 ||
  subtasksOf(context).length > 0 ||
  Object.values(context.relations).some((relation) => relation.length > 0);

const linkLabel = (relation: string, task: LinkedTask, detail?: string) =>
  [`${relation}: ${task.title}`, statusIcons[task.status].label.toLowerCase(), detail]
    .filter((part) => part !== undefined)
    .join(", ");

const familyEdge = (from: string, to: string): Edge => ({
  from,
  to,
  shape: "elbow",
  line: "solid",
  arrow: false,
  tone: "muted",
});

const blockingEdge = (from: string, to: string, blocker: LinkedTask): Edge => {
  const done = blocker.status === "completed";
  return {
    from,
    to,
    shape: "straight",
    line: done ? "dashed" : "solid",
    arrow: true,
    tone: done ? "muted" : "default",
  };
};

const followUpEdge = (from: string, to: string, kind: string): Edge => ({
  from,
  to,
  shape: "curve",
  line: "solid",
  arrow: true,
  tone: "default",
  label: kind,
});

function Group({
  connection,
  children,
}: {
  connection: Connection;
  children: (labelId: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <ConnectionLabel connection={connection} id={id} />
      {children(id)}
    </div>
  );
}

function FamilyList({
  connection,
  relation,
  tasks,
  indent,
}: {
  connection: Connection;
  relation: (index: number) => string;
  tasks: ReadonlyArray<TaskContextResult["siblings"][number]>;
  indent: boolean;
}) {
  if (tasks.length === 0) return null;
  return (
    <Group connection={connection}>
      {(labelId) => (
        <ul aria-labelledby={labelId} className="flex flex-col gap-1 px-2">
          {tasks.map((task, index) => (
            <li
              key={task.taskId}
              className="flex items-start gap-2 text-sm"
              style={indent ? { paddingInlineStart: `${index * 0.75}rem` } : undefined}
            >
              <span className="flex h-5 items-center">
                <StatusIcon status={task.status} />
              </span>
              <Link
                {...taskLink(task)}
                aria-label={linkLabel(relation(index), task)}
                className={cn(
                  "min-w-0 wrap-anywhere hover:underline",
                  task.status === "completed" && "text-muted-foreground",
                )}
              >
                {task.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Group>
  );
}

const descendantCount = (subtree: TaskContextResult["subtree"], taskId: TaskId): number =>
  subtree
    .filter((task) => task.parentId === taskId)
    .reduce((count, task) => count + 1 + descendantCount(subtree, task.taskId), 0);

function SubtasksDiagram({ context }: { context: TaskContextResult }) {
  const subtasks = subtasksOf(context);
  if (subtasks.length === 0) return null;
  const edges = subtasks.map((subtask) => familyEdge("current", subtask.taskId));
  return (
    <Group connection="subtasks">
      {(labelId) => (
        <Diagram edges={edges} labelledBy={labelId} className="flex flex-col gap-8 px-2">
          <Row>
            <CurrentNode task={context.task} />
          </Row>
          <Row>
            {subtasks.map((subtask) => {
              const below = descendantCount(context.subtree, subtask.taskId);
              return (
                <TaskNode
                  key={subtask.taskId}
                  id={subtask.taskId}
                  task={subtask}
                  label={linkLabel(
                    "Subtask",
                    subtask,
                    below > 0 ? `${below} more below` : undefined,
                  )}
                >
                  {below > 0 && (
                    <span className="ms-auto shrink-0 text-xs leading-5 text-muted-foreground">
                      +{below}
                    </span>
                  )}
                </TaskNode>
              );
            })}
          </Row>
        </Diagram>
      )}
    </Group>
  );
}

function BlockingDiagram({ task, relations }: { task: CurrentTask; relations: Relations }) {
  const { blockedBy, blocks } = relations;
  if (blockedBy.length === 0 && blocks.length === 0) return null;
  const edges: Edge[] = [
    ...blockedBy.map((blocker) => blockingEdge(blocker.taskId, "current", blocker)),
    ...blocks.map((blocked) => blockingEdge("current", blocked.taskId, task)),
  ];
  return (
    <Group connection="blocking">
      {(labelId) => (
        <Diagram edges={edges} labelledBy={labelId} className="flex flex-col gap-8 px-2">
          {blockedBy.length > 0 && (
            <Row>
              {blockedBy.map((blocker) => (
                <TaskNode
                  key={blocker.taskId}
                  id={blocker.taskId}
                  task={blocker}
                  label={linkLabel(relationLabels.blockedBy, blocker)}
                />
              ))}
            </Row>
          )}
          <Row>
            <CurrentNode task={task} />
          </Row>
          {blocks.length > 0 && (
            <Row>
              {blocks.map((blocked) => (
                <TaskNode
                  key={blocked.taskId}
                  id={blocked.taskId}
                  task={blocked}
                  label={linkLabel(relationLabels.blocks, blocked)}
                />
              ))}
            </Row>
          )}
        </Diagram>
      )}
    </Group>
  );
}

function FollowUpDiagram({ task, relations }: { task: CurrentTask; relations: Relations }) {
  const { followUpOf, followedUpBy } = relations;
  if (followUpOf.length === 0 && followedUpBy.length === 0) return null;
  const edges: Edge[] = [
    ...followUpOf.map((origin) => followUpEdge(origin.taskId, "current", origin.kind)),
    ...followedUpBy.map((followUp) => followUpEdge("current", followUp.taskId, followUp.kind)),
  ];
  return (
    <Group connection="followUps">
      {(labelId) => (
        <Diagram edges={edges} labelledBy={labelId} className="flex flex-col gap-10 px-2">
          {followUpOf.length > 0 && (
            <Row>
              {followUpOf.map((origin) => (
                <TaskNode
                  key={origin.taskId}
                  id={origin.taskId}
                  task={origin}
                  label={linkLabel(relationLabels.followUpOf, origin, origin.kind)}
                />
              ))}
            </Row>
          )}
          <Row>
            <CurrentNode task={task} />
          </Row>
          {followedUpBy.length > 0 && (
            <Row>
              {followedUpBy.map((followUp) => (
                <TaskNode
                  key={followUp.taskId}
                  id={followUp.taskId}
                  task={followUp}
                  label={linkLabel(relationLabels.followedUpBy, followUp, followUp.kind)}
                />
              ))}
            </Row>
          )}
        </Diagram>
      )}
    </Group>
  );
}

function RelatesToDiagram({ context, reads }: { context: TaskContextResult; reads: NoteitReads }) {
  const { task, project, relations } = context;
  const related = relations.relatesTo;
  const elsewhere = related.some((other) => other.projectId !== project.projectId);
  const projects = useQuery({ ...listProjects(reads), enabled: elsewhere });
  if (related.length === 0) return null;
  const projectName = (other: (typeof related)[number]) =>
    other.projectId === project.projectId
      ? undefined
      : projects.data?.projects.find((candidate) => candidate.projectId === other.projectId)?.name;
  const edges = related.map((other): Edge => ({
    from: "current",
    to: other.taskId,
    shape: "across",
    line: "dashed",
    arrow: false,
    tone: "default",
  }));
  return (
    <Group connection="relatesTo">
      {(labelId) => (
        <Diagram
          edges={edges}
          labelledBy={labelId}
          className="grid grid-cols-2 items-center gap-x-8 px-2"
        >
          <CurrentNode task={task} />
          <div className="flex min-w-0 flex-col gap-3">
            {related.map((other) => {
              const name = projectName(other);
              return (
                <div key={other.taskId} className="flex min-w-0 flex-col gap-0.5">
                  <TaskNode
                    id={other.taskId}
                    task={other}
                    label={linkLabel(
                      relationLabels.relatesTo,
                      other,
                      name === undefined ? undefined : `in ${name}`,
                    )}
                  />
                  {name !== undefined && (
                    <span aria-hidden className="truncate px-1 text-xs text-muted-foreground">
                      {name}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </Diagram>
      )}
    </Group>
  );
}

const waitKey = (wait: Wait): string =>
  Match.valueTags(wait.on, {
    Person: ({ personId }) => `person:${personId}`,
    Text: ({ text }) => `text:${text}`,
  });

function FollowUpDate({ date, past }: { date: string; past: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={`Follow-up date: ${date}`}
            className={cn(
              "flex h-5 shrink-0 items-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
              past ? "text-destructive" : "text-muted-foreground",
            )}
          />
        }
      >
        <IconCalendar aria-hidden className="size-4" />
      </TooltipTrigger>
      <TooltipContent>Follow up {date}</TooltipContent>
    </Tooltip>
  );
}

function WaitNode({
  wait,
  people,
  now,
}: {
  wait: Wait;
  people: ReadonlyArray<Person>;
  now: DateTime.Zoned;
}) {
  const id = waitKey(wait);
  const trailing =
    wait.followUpOn === null ? undefined : (
      <FollowUpDate
        date={formatFollowUpDate(wait.followUpOn, now)}
        past={isBeforeToday(wait.followUpOn, now)}
      />
    );
  return Match.valueTags(wait.on, {
    Person: ({ personId }) => {
      const person = people.find((candidate) => candidate.personId === personId);
      const name = person?.name ?? "Unknown person";
      return (
        <PlainNode
          id={id}
          lead={
            <span
              aria-hidden
              className="flex size-5 items-center justify-center rounded-full bg-secondary text-[0.625rem] font-medium text-secondary-foreground"
            >
              {person === undefined ? "?" : initialsOf(person.name)}
            </span>
          }
          text={name}
          full={name}
          muted={person === undefined}
          trailing={trailing}
        />
      );
    },
    Text: ({ text }) => (
      <PlainNode
        id={id}
        lead={<IconHourglass aria-hidden className="size-4 text-muted-foreground" />}
        text={text}
        full={text}
        trailing={trailing}
      />
    ),
  });
}

function WaitingOnDiagram({
  task,
  waitingOn,
  reads,
  now,
}: {
  task: CurrentTask;
  waitingOn: Relations["waitingOn"];
  reads: NoteitReads;
  now: DateTime.Zoned;
}) {
  const people = usePeople(
    reads,
    waitingOn.some((wait) => wait.on._tag === "Person"),
  );
  const shown = waitingOn.filter((wait) => wait.on._tag === "Text" || people.isSuccess);
  if (shown.length === 0) return null;
  const edges = shown.map((wait): Edge => ({
    from: waitKey(wait),
    to: "current",
    shape: "straight",
    line: "dotted",
    arrow: true,
    tone:
      wait.followUpOn !== null && isBeforeToday(wait.followUpOn, now) ? "destructive" : "default",
  }));
  return (
    <Group connection="waitingOn">
      {(labelId) => (
        <Diagram edges={edges} labelledBy={labelId} className="flex flex-col gap-8 px-2">
          <Row>
            {shown.map((wait) => (
              <WaitNode
                key={waitKey(wait)}
                wait={wait}
                people={people.data?.people ?? []}
                now={now}
              />
            ))}
          </Row>
          <Row>
            <CurrentNode task={task} />
          </Row>
        </Diagram>
      )}
    </Group>
  );
}

export function TaskConnections({
  context,
  reads,
  now,
}: {
  context: TaskContextResult;
  reads: NoteitReads;
  now: number;
}) {
  const localTime = localNow(now);
  return (
    <div className="flex flex-col gap-6">
      <FamilyList
        connection="parent"
        relation={(index) =>
          index === context.ancestors.length - 1 ? "Parent task" : "Ancestor task"
        }
        tasks={context.ancestors}
        indent
      />
      <FamilyList
        connection="siblings"
        relation={() => "Sibling task"}
        tasks={context.siblings}
        indent={false}
      />
      <SubtasksDiagram context={context} />
      <BlockingDiagram task={context.task} relations={context.relations} />
      <FollowUpDiagram task={context.task} relations={context.relations} />
      <RelatesToDiagram context={context} reads={reads} />
      <WaitingOnDiagram
        task={context.task}
        waitingOn={context.relations.waitingOn}
        reads={reads}
        now={localTime}
      />
    </div>
  );
}
