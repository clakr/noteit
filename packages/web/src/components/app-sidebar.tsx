import { ProjectId } from "@noteit/domain/project/project.id";
import type { ProjectSummary } from "@noteit/domain/project/project-list.view";
import { TaskId } from "@noteit/domain/task/task.id";
import type { CopiedProfile } from "@noteit/domain/user/profile";
import {
  IconCheck,
  IconDeviceDesktop,
  IconFolder,
  IconListCheck,
  IconLogout,
  IconMoon,
  IconRefresh,
  IconSelector,
  IconSun,
  IconUser,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useLinkProps, useNavigate, useParams } from "@tanstack/react-router";
import * as Option from "effect/Option";
import { type ComponentPropsWithRef, type ReactNode, useMemo, useRef, useState } from "react";
import { isTheme, useTheme } from "@/components/theme-provider.tsx";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Calendar } from "@/components/ui/calendar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { SidebarTasks } from "@/components/sidebar-tasks.tsx";
import { Skeleton } from "@/components/ui/skeleton";
import type { NoteitReads } from "@/noteit-reads.ts";
import { browserTimeZone } from "@/local-time.ts";
import { activeDays, listProjects, projectOutline, taskContext } from "@/queries.ts";
import {
  calendarDayToday,
  calendarLocale,
  monthOfCalendarDay,
  parseCalendarDay,
} from "@/calendar-day.ts";
import { initialsOf } from "@/initials.ts";
import { projectLink } from "@/links.ts";

type OpenInSwitcher = ProjectId | "all projects" | undefined;

function SwitcherProjects({ reads, open }: { reads: NoteitReads; open: OpenInSwitcher }) {
  const projects = useQuery(listProjects(reads));
  if (projects.isPending) return <SidebarMenuSkeleton aria-label="Loading projects" showIcon />;
  if (projects.isError)
    return (
      <DropdownMenuItem closeOnSelect={false} onSelect={() => void projects.refetch()}>
        <IconRefresh />
        Projects didn't load. Retry
      </DropdownMenuItem>
    );
  if (projects.data.projects.length === 0)
    return <p className="px-2 py-1.5 text-xs text-muted-foreground">No projects yet</p>;
  return projects.data.projects.map((project) => (
    <ProjectItem key={project.projectId} project={project} open={project.projectId === open} />
  ));
}

function SwitcherItem({
  linkProps,
  open,
  children,
}: {
  linkProps: ComponentPropsWithRef<"a">;
  open: boolean;
  children: ReactNode;
}) {
  return (
    <DropdownMenuItem render={<a {...linkProps} aria-current={open ? "true" : undefined} />}>
      {children}
      {open && <IconCheck className="ms-auto" />}
    </DropdownMenuItem>
  );
}

function AllProjectsItem({ open }: { open: boolean }) {
  return (
    <SwitcherItem linkProps={useLinkProps({ to: "/" })} open={open}>
      All projects
    </SwitcherItem>
  );
}

function ProjectItem({ project, open }: { project: typeof ProjectSummary.Type; open: boolean }) {
  return (
    <SwitcherItem linkProps={useLinkProps(projectLink(project))} open={open}>
      <IconFolder />
      {project.name}
    </SwitcherItem>
  );
}

function ProjectSwitcher({
  reads,
  name,
  open,
}: {
  reads: NoteitReads;
  name: string | undefined;
  open: OpenInSwitcher;
}) {
  const { isMobile } = useSidebar();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                tooltip={name ?? "Loading project"}
                className="data-open:bg-sidebar-accent"
              >
                <span className="flex aspect-square size-8 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
                  <IconListCheck />
                </span>
                {name === undefined ? (
                  <Skeleton aria-label="Loading project" className="h-4 flex-1" />
                ) : (
                  <span className="truncate font-medium">{name}</span>
                )}
                <IconSelector className="ms-auto" />
              </SidebarMenuButton>
            }
          />
          <DropdownMenuContent
            side={isMobile ? "bottom" : "right"}
            align="start"
            className="min-w-56"
          >
            <AllProjectsItem open={open === "all projects"} />
            <DropdownMenuSeparator />
            <SwitcherProjects reads={reads} open={open} />
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

const nameOf = (query: { isError: boolean }, name: string | undefined) =>
  query.isError ? "Project didn't load" : name;

function SwitcherOnProject({ reads, projectId }: { reads: NoteitReads; projectId: ProjectId }) {
  const outline = useQuery(projectOutline(reads, projectId));
  return (
    <ProjectSwitcher
      reads={reads}
      name={nameOf(outline, outline.data?.project.name)}
      open={projectId}
    />
  );
}

function SwitcherOnTask({ reads, taskId }: { reads: NoteitReads; taskId: TaskId }) {
  const context = useQuery(taskContext(reads, taskId));
  return (
    <ProjectSwitcher
      reads={reads}
      name={nameOf(context, context.data?.project.name)}
      open={context.data?.project.projectId}
    />
  );
}

function Switcher({ reads }: { reads: NoteitReads }) {
  const { projectId, taskId } = useParams({ strict: false });
  if (taskId !== undefined) return <SwitcherOnTask reads={reads} taskId={TaskId.make(taskId)} />;
  if (projectId !== undefined)
    return <SwitcherOnProject reads={reads} projectId={ProjectId.make(projectId)} />;
  return <ProjectSwitcher reads={reads} name="All projects" open="all projects" />;
}

function SidebarCalendar({ reads }: { reads: NoteitReads }) {
  const { date } = useParams({ strict: false });
  const today = calendarDayToday(Date.now());
  const open = date === undefined ? undefined : Option.getOrUndefined(parseCalendarDay(date));
  return <MonthCalendar key={open ?? "no open day"} reads={reads} today={today} open={open} />;
}

function MonthCalendar({
  reads,
  today,
  open,
}: {
  reads: NoteitReads;
  today: string;
  open: string | undefined;
}) {
  const navigate = useNavigate();
  const [month, setMonth] = useState(() => monthOfCalendarDay(open ?? today));
  const active = useQuery(activeDays(reads, month, browserTimeZone()));
  const marked = useMemo(
    () => ({ days: new Set(active.data?.days ?? []), description: "Active day" }),
    [active.data],
  );
  return (
    <Calendar
      className="w-full bg-transparent px-0"
      locale={calendarLocale(navigator.language)}
      today={today}
      value={open ?? null}
      defaultMonth={month}
      onMonthChange={setMonth}
      marked={marked}
      onValueChange={(value) => {
        if (typeof value === "string")
          void navigate({ to: "/days/$date", params: { date: value } });
      }}
    />
  );
}

function UserAvatar({ profile }: { profile: CopiedProfile | null }) {
  return (
    <Avatar className="size-8 rounded-md">
      {profile !== null && profile.avatarUrl !== null && (
        <AvatarImage src={profile.avatarUrl} alt="" className="rounded-md" />
      )}
      <AvatarFallback className="rounded-md">
        {profile === null ? <IconUser /> : initialsOf(profile.name)}
      </AvatarFallback>
    </Avatar>
  );
}

function UserIdentity({
  profile,
  withEmail,
}: {
  profile: CopiedProfile | null;
  withEmail: boolean;
}) {
  return (
    <>
      <UserAvatar profile={profile} />
      <span className="grid flex-1 text-start leading-tight">
        <span className="truncate font-medium">{profile?.name ?? "Signed in"}</span>
        {profile?.handle !== undefined && (
          <span className="truncate text-xs text-muted-foreground">@{profile.handle}</span>
        )}
        {withEmail && profile?.email != null && (
          <span className="truncate text-xs text-muted-foreground">{profile.email}</span>
        )}
      </span>
    </>
  );
}

function SignedInUser({ profile }: { profile: CopiedProfile | null }) {
  const { isMobile } = useSidebar();
  const { theme, setTheme } = useTheme();
  const signOut = useRef<HTMLFormElement>(null);
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <form ref={signOut} method="post" action="/browser-sign-out" hidden />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton size="lg" className="data-open:bg-sidebar-accent">
                <UserIdentity profile={profile} withEmail={false} />
                <IconSelector className="ms-auto" />
              </SidebarMenuButton>
            }
          />
          <DropdownMenuContent
            side={isMobile ? "bottom" : "right"}
            align="end"
            className="min-w-48"
          >
            {profile !== null && (
              <>
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="flex items-center gap-2 text-sm text-foreground">
                    <UserIdentity profile={profile} withEmail />
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuRadioGroup
              value={theme}
              onValueChange={(value) => {
                if (isTheme(value)) setTheme(value);
              }}
            >
              <DropdownMenuLabel>Theme</DropdownMenuLabel>
              <DropdownMenuRadioItem value="light">
                <IconSun />
                Light
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark">
                <IconMoon />
                Dark
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system">
                <IconDeviceDesktop />
                System
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => signOut.current?.requestSubmit()}>
              <IconLogout />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function AppSidebar({
  reads,
  profile,
}: {
  reads: NoteitReads;
  profile: CopiedProfile | null;
}) {
  const { state, isMobile } = useSidebar();
  const showsLabels = state === "expanded" || isMobile;
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Switcher reads={reads} />
      </SidebarHeader>
      <SidebarContent>{showsLabels && <SidebarTasks reads={reads} />}</SidebarContent>
      <SidebarFooter>
        {showsLabels && <SidebarCalendar reads={reads} />}
        <SignedInUser profile={profile} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
