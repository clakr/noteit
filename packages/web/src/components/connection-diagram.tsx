import type { TaskStatus } from "@noteit/domain/task/task-status";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { StatusIcon } from "@/components/task-state.tsx";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { taskLink } from "@/links.ts";

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

export type EdgeTone = "default" | "muted" | "destructive";

export interface Edge {
  readonly from: string;
  readonly to: string;
  readonly shape: "straight" | "curve" | "across";
  readonly line: "solid" | "dashed" | "dotted";
  readonly arrow: boolean;
  readonly tone: EdgeTone;
  readonly label?: string;
}

type Register = (id: string, element: HTMLElement) => () => void;

const RegisterNode = createContext<Register | null>(null);

const edgeKey = (edge: Edge) => `${edge.from}>${edge.to}`;

const sameBox = (a: Box, b: Box) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

const sameBoxes = (a: ReadonlyMap<string, Box>, b: ReadonlyMap<string, Box>) =>
  a.size === b.size &&
  [...a].every(([id, box]) => {
    const other = b.get(id);
    return other !== undefined && sameBox(box, other);
  });

const bottomCentre = (box: Box): Point => ({ x: box.x + box.width / 2, y: box.y + box.height });
const topCentre = (box: Box): Point => ({ x: box.x + box.width / 2, y: box.y });

interface Anchors {
  readonly start: Point;
  readonly end: Point;
}

const spreadAlong = (box: Box, index: number, count: number) =>
  box.x + (box.width * (index + 1)) / (count + 1);

const centreX = (box: Box) => box.x + box.width / 2;

const straightAnchors = (
  edges: ReadonlyArray<Edge>,
  boxes: ReadonlyMap<string, Box>,
): ReadonlyMap<string, Anchors> => {
  const placed = edges.flatMap((edge) => {
    const from = boxes.get(edge.from);
    const to = boxes.get(edge.to);
    return edge.shape === "straight" && from !== undefined && to !== undefined
      ? [{ edge, from, to }]
      : [];
  });
  const anchors = new Map<string, Anchors>();
  for (const { edge, from, to } of placed) {
    const sharingEnd = placed
      .filter((other) => other.edge.to === edge.to)
      .sort((a, b) => centreX(a.from) - centreX(b.from));
    const sharingStart = placed
      .filter((other) => other.edge.from === edge.from)
      .sort((a, b) => centreX(a.to) - centreX(b.to));
    anchors.set(edgeKey(edge), {
      start: {
        x: spreadAlong(
          from,
          sharingStart.findIndex((other) => other.edge === edge),
          sharingStart.length,
        ),
        y: from.y + from.height,
      },
      end: {
        x: spreadAlong(
          to,
          sharingEnd.findIndex((other) => other.edge === edge),
          sharingEnd.length,
        ),
        y: to.y,
      },
    });
  }
  return anchors;
};

const geometry = (shape: Edge["shape"], from: Box, to: Box, anchors: Anchors | undefined) => {
  if (shape === "across") {
    const start = { x: from.x + from.width, y: from.y + from.height / 2 };
    const end = { x: to.x, y: to.y + to.height / 2 };
    const bend = (start.x + end.x) / 2;
    return {
      path: `M ${start.x} ${start.y} C ${bend} ${start.y}, ${bend} ${end.y}, ${end.x} ${end.y}`,
      end,
      direction: { x: 1, y: 0 },
      middle: { x: bend, y: (start.y + end.y) / 2 },
    };
  }
  const start = anchors?.start ?? bottomCentre(from);
  const end = anchors?.end ?? topCentre(to);
  const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  if (shape === "curve") {
    return {
      path: `M ${start.x} ${start.y} C ${start.x} ${middle.y}, ${end.x} ${middle.y}, ${end.x} ${end.y}`,
      end,
      direction: { x: 0, y: 1 },
      middle,
    };
  }
  const length = Math.hypot(end.x - start.x, end.y - start.y) || 1;
  return {
    path: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
    end,
    direction: { x: (end.x - start.x) / length, y: (end.y - start.y) / length },
    middle,
  };
};

const arrowhead = (tip: Point, direction: Point) => {
  const back = { x: tip.x - direction.x * 6, y: tip.y - direction.y * 6 };
  const side = { x: -direction.y * 3.5, y: direction.x * 3.5 };
  return `${tip.x},${tip.y} ${back.x + side.x},${back.y + side.y} ${back.x - side.x},${back.y - side.y}`;
};

const lineTones = {
  default: "text-foreground/60",
  muted: "text-muted-foreground/50",
  destructive: "text-destructive",
} satisfies Record<EdgeTone, string>;

const labelTones = {
  default: "text-muted-foreground",
  muted: "text-muted-foreground",
  destructive: "text-destructive",
} satisfies Record<EdgeTone, string>;

const dashes = { solid: undefined, dashed: "4 3", dotted: "0.5 3" } satisfies Record<
  Edge["line"],
  string | undefined
>;

export function Diagram({
  edges,
  labelledBy,
  className,
  children,
}: {
  edges: ReadonlyArray<Edge>;
  labelledBy: string;
  className?: string;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const elements = useRef(new Map<string, HTMLElement>());
  const observer = useRef<ResizeObserver | null>(null);
  const [boxes, setBoxes] = useState<ReadonlyMap<string, Box>>(() => new Map());
  const measure = useCallback(() => {
    const container = root.current;
    if (container === null) return;
    const origin = container.getBoundingClientRect();
    const next = new Map<string, Box>();
    for (const [id, element] of elements.current) {
      const rect = element.getBoundingClientRect();
      next.set(id, {
        x: rect.left - origin.left,
        y: rect.top - origin.top,
        width: rect.width,
        height: rect.height,
      });
    }
    setBoxes((previous) => (sameBoxes(previous, next) ? previous : next));
  }, []);
  const observe = useCallback(
    (element: Element) => {
      observer.current ??= new ResizeObserver(measure);
      observer.current.observe(element);
    },
    [measure],
  );
  const register = useCallback<Register>(
    (id, element) => {
      const previous = elements.current.get(id);
      if (previous !== undefined && previous !== element) observer.current?.unobserve(previous);
      elements.current.set(id, element);
      observe(element);
      measure();
      return () => {
        observer.current?.unobserve(element);
        if (elements.current.get(id) !== element) return;
        elements.current.delete(id);
        measure();
      };
    },
    [observe, measure],
  );
  useLayoutEffect(() => {
    const container = root.current;
    if (container === null) return;
    observe(container);
    for (const element of elements.current.values()) observe(element);
    measure();
    return () => {
      observer.current?.disconnect();
      observer.current = null;
    };
  }, [observe, measure]);
  const anchors = straightAnchors(edges, boxes);
  const drawn = edges.flatMap((edge) => {
    const from = boxes.get(edge.from);
    const to = boxes.get(edge.to);
    return from === undefined || to === undefined
      ? []
      : [{ edge, ...geometry(edge.shape, from, to, anchors.get(edgeKey(edge))) }];
  });
  return (
    <RegisterNode value={register}>
      <div
        ref={root}
        role="group"
        aria-labelledby={labelledBy}
        className={cn("relative", className)}
      >
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
        >
          {drawn.map(({ edge, path, end, direction }) => (
            <g key={edgeKey(edge)} className={lineTones[edge.tone]}>
              <path
                d={path}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.25}
                strokeLinecap="round"
                strokeDasharray={dashes[edge.line]}
              />
              {edge.arrow && <polygon points={arrowhead(end, direction)} fill="currentColor" />}
            </g>
          ))}
        </svg>
        {children}
        {drawn.map(({ edge, middle }) =>
          edge.label === undefined ? null : (
            <span
              key={edgeKey(edge)}
              aria-hidden
              className={cn(
                "absolute -translate-x-1/2 -translate-y-1/2 rounded-full border bg-background px-1.5 text-[0.625rem] leading-4 whitespace-nowrap",
                labelTones[edge.tone],
              )}
              style={{ left: middle.x, top: middle.y }}
            >
              {edge.label}
            </span>
          ),
        )}
      </div>
    </RegisterNode>
  );
}

const useNodeRef = (id: string) => {
  const register = useContext(RegisterNode);
  if (register === null) throw new Error("Node rendered outside a Diagram");
  return useCallback(
    (element: HTMLElement | null) => (element === null ? undefined : register(id, element)),
    [register, id],
  );
};

const nodeClassName =
  "relative flex min-h-7 w-full min-w-0 items-start gap-1.5 rounded-md border bg-background px-2 py-1 text-sm";

const titleClassName = "line-clamp-2 min-w-0 wrap-anywhere";

function Lead({ children }: { children: ReactNode }) {
  return <span className="flex h-5 shrink-0 items-center">{children}</span>;
}

export function Row({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-center gap-3 *:w-[calc(50%-0.375rem)]">
      {children}
    </div>
  );
}

export function TaskNode({
  id,
  task,
  label,
  children,
}: {
  id: string;
  task: { readonly taskId: string; readonly title: string; readonly status: TaskStatus };
  label: string;
  children?: ReactNode;
}) {
  const ref = useNodeRef(id);
  return (
    <div ref={ref} className="min-w-0">
      <Tooltip>
        <TooltipTrigger
          render={
            <Link
              {...taskLink(task)}
              aria-label={label}
              className={cn(
                nodeClassName,
                "hover:bg-muted",
                task.status === "completed" && "text-muted-foreground",
              )}
            />
          }
        >
          <Lead>
            <StatusIcon status={task.status} />
          </Lead>
          <span className={titleClassName}>{task.title}</span>
          {children}
        </TooltipTrigger>
        <TooltipContent>{task.title}</TooltipContent>
      </Tooltip>
    </div>
  );
}

export function CurrentNode({
  task,
}: {
  task: { readonly title: string; readonly status: TaskStatus };
}) {
  const ref = useNodeRef("current");
  return (
    <div ref={ref} className="min-w-0">
      <Tooltip>
        <TooltipTrigger
          render={
            <div
              className={cn(
                nodeClassName,
                "bg-muted font-medium",
                task.status === "completed" && "text-muted-foreground",
              )}
            />
          }
        >
          <Lead>
            <StatusIcon status={task.status} />
          </Lead>
          <span className={titleClassName}>{task.title}</span>
        </TooltipTrigger>
        <TooltipContent>{task.title}</TooltipContent>
      </Tooltip>
    </div>
  );
}

export function PlainNode({
  id,
  lead,
  text,
  muted = false,
  trailing,
}: {
  id: string;
  lead: ReactNode;
  text: string | undefined;
  muted?: boolean;
  trailing?: ReactNode;
}) {
  const ref = useNodeRef(id);
  return (
    <div ref={ref} className="min-w-0">
      <div className={nodeClassName}>
        <Lead>{lead}</Lead>
        {text === undefined ? (
          <span className="me-auto flex h-5 items-center">
            <Skeleton aria-hidden className="h-3.5 w-20" />
            <span className="sr-only">Loading</span>
          </span>
        ) : (
          <Tooltip>
            <TooltipTrigger
              render={
                <span className={cn(titleClassName, "me-auto", muted && "text-muted-foreground")} />
              }
            >
              {text}
            </TooltipTrigger>
            <TooltipContent>{text}</TooltipContent>
          </Tooltip>
        )}
        {trailing}
      </div>
    </div>
  );
}
