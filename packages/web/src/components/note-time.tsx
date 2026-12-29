import * as DateTime from "effect/DateTime";
import { type ReactElement, useEffect, useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const units = [
  { unit: "year", ms: 365 * 24 * 60 * 60 * 1000 },
  { unit: "month", ms: 30 * 24 * 60 * 60 * 1000 },
  { unit: "week", ms: 7 * 24 * 60 * 60 * 1000 },
  { unit: "day", ms: 24 * 60 * 60 * 1000 },
  { unit: "hour", ms: 60 * 60 * 1000 },
  { unit: "minute", ms: 60 * 1000 },
] as const;

const relative = new Intl.RelativeTimeFormat("en", { numeric: "always" });

export const relativeTime = (at: number, now: number): string => {
  const ago = Math.max(0, now - at);
  const fit = units.find(({ ms }) => ago >= ms);
  return fit === undefined ? "just now" : relative.format(-Math.floor(ago / fit.ms), fit.unit);
};

const exact = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export const exactTime = (at: DateTime.Utc): string => exact.format(DateTime.toEpochMillis(at));

const refreshEveryMs = 30_000;

export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), refreshEveryMs);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

const clockFormats = new Map<string, Intl.DateTimeFormat>();

const clockFormat = (timeZone: string): Intl.DateTimeFormat => {
  const key = `${navigator.language} ${timeZone}`;
  const cached = clockFormats.get(key);
  if (cached !== undefined) return cached;
  const format = new Intl.DateTimeFormat(navigator.language, { timeStyle: "short", timeZone });
  clockFormats.set(key, format);
  return format;
};

export function ClockTime({
  at,
  timeZone,
  className,
}: {
  at: DateTime.Utc;
  timeZone: DateTime.TimeZone;
  className?: string;
}) {
  return (
    <time dateTime={DateTime.formatIso(at)} className={className}>
      {clockFormat(DateTime.zoneToString(timeZone)).format(DateTime.toEpochMillis(at))}
    </time>
  );
}

export function NoteTime({
  at,
  now,
  render,
}: {
  at: DateTime.Utc;
  now: number;
  render?: ReactElement;
}) {
  const ms = DateTime.toEpochMillis(at);
  return (
    <Tooltip>
      <TooltipTrigger render={render ?? <time dateTime={DateTime.formatIso(at)} />}>
        {relativeTime(ms, now)}
      </TooltipTrigger>
      <TooltipContent>{exact.format(ms)}</TooltipContent>
    </Tooltip>
  );
}
