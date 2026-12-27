import * as React from "react";
import * as TimelinePrimitive from "@ui-sdk/react/timeline";
import { cn } from "cn";

function Timeline({
  className,
  ...props
}: React.ComponentProps<typeof TimelinePrimitive.Timeline>) {
  return <TimelinePrimitive.Timeline className={cn("flex flex-col", className)} {...props} />;
}

function TimelineItem({
  className,
  ...props
}: React.ComponentProps<typeof TimelinePrimitive.TimelineItem>) {
  return (
    <TimelinePrimitive.TimelineItem
      className={cn(
        "group/timeline-item relative grid grid-cols-[1rem_1fr] gap-x-3 pb-4 outline-none last:pb-0 focus-visible:ring-2 focus-visible:ring-ring/50",
        className,
      )}
      {...props}
    />
  );
}

function TimelineMarker({
  className,
  ...props
}: React.ComponentProps<typeof TimelinePrimitive.TimelineMarker>) {
  return (
    <TimelinePrimitive.TimelineMarker
      className={cn(
        "relative z-10 col-start-1 row-start-1 mt-0.5 flex size-4 items-center justify-center justify-self-center bg-background data-muted:text-muted-foreground [&>svg]:size-4",
        className,
      )}
      {...props}
    />
  );
}

function TimelineConnector({
  className,
  ...props
}: React.ComponentProps<typeof TimelinePrimitive.TimelineConnector>) {
  return (
    <TimelinePrimitive.TimelineConnector
      className={cn(
        "absolute start-[calc(0.5rem-0.5px)] top-2.5 bottom-0 w-px bg-border group-last/timeline-item:hidden",
        className,
      )}
      {...props}
    />
  );
}

function TimelineTime({
  className,
  ...props
}: React.ComponentProps<typeof TimelinePrimitive.TimelineTime>) {
  return <TimelinePrimitive.TimelineTime className={cn("text-xs", className)} {...props} />;
}

function TimelineTitle({
  className,
  ...props
}: React.ComponentProps<typeof TimelinePrimitive.TimelineTitle>) {
  return (
    <TimelinePrimitive.TimelineTitle
      className={cn("col-start-2 text-sm font-medium", className)}
      {...props}
    />
  );
}

function TimelineDescription({
  className,
  ...props
}: React.ComponentProps<typeof TimelinePrimitive.TimelineDescription>) {
  return (
    <TimelinePrimitive.TimelineDescription
      className={cn("text-xs text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Timeline,
  TimelineConnector,
  TimelineDescription,
  TimelineItem,
  TimelineMarker,
  TimelineTime,
  TimelineTitle,
};
