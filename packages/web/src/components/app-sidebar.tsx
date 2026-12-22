import type { CopiedProfile } from "@noteit/domain/user/profile";
import type { UserId } from "@noteit/domain/user/user.id";
import {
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
import { Link, useParams } from "@tanstack/react-router";
import { useRef } from "react";
import { isTheme, useTheme } from "@/components/theme-provider.tsx";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import type { NoteitReads } from "@/noteit-reads.ts";
import { listProjects } from "@/queries.ts";

function Home() {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton size="lg" tooltip="noteit" render={<Link to="/" />}>
          <span className="flex aspect-square size-8 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
            <IconListCheck />
          </span>
          <span className="font-heading text-sm font-medium">noteit</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function Projects({ reads, spaceId }: { reads: NoteitReads; spaceId: UserId }) {
  const projects = useQuery(listProjects(reads, spaceId));
  const { projectId: openProjectId } = useParams({ strict: false });
  return (
    <SidebarGroup>
      <SidebarGroupLabel>Projects</SidebarGroupLabel>
      <SidebarMenu>
        {projects.isPending ? (
          <SidebarMenuItem>
            <SidebarMenuSkeleton aria-label="Loading projects" showIcon />
          </SidebarMenuItem>
        ) : projects.isError ? (
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Projects didn't load. Retry"
              onClick={() => void projects.refetch()}
            >
              <IconRefresh />
              <span>Projects didn't load. Retry</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ) : projects.data.projects.length === 0 ? (
          <SidebarMenuItem className="px-2 py-1 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
            No projects yet
          </SidebarMenuItem>
        ) : (
          projects.data.projects.map((project) => (
            <SidebarMenuItem key={project.projectId}>
              <SidebarMenuButton
                isActive={project.projectId === openProjectId}
                tooltip={project.name}
                render={
                  <Link
                    to="/spaces/$spaceId/projects/$projectId"
                    params={{ spaceId, projectId: project.projectId }}
                  />
                }
              >
                <IconFolder />
                <span>{project.name}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))
        )}
      </SidebarMenu>
    </SidebarGroup>
  );
}

const initialsOf = (name: string) => {
  const words = name.trim().split(/\s+/);
  const first = Array.from(words[0] ?? "")[0] ?? "";
  const last = words.length > 1 ? (Array.from(words.at(-1) ?? "")[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
};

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

function UserIdentity({ profile }: { profile: CopiedProfile | null }) {
  if (profile === null) return <span className="truncate font-medium">Signed in</span>;
  if (profile.handle === undefined)
    return <span className="truncate font-medium">{profile.name}</span>;
  return (
    <>
      <span className="truncate font-medium">@{profile.handle}</span>
      {profile.email != null && (
        <span className="truncate text-xs text-muted-foreground">{profile.email}</span>
      )}
    </>
  );
}

function ProfileHeader({ profile }: { profile: CopiedProfile }) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel className="flex items-center gap-2 text-start text-sm text-foreground">
        <UserAvatar profile={profile} />
        <span className="grid flex-1 leading-tight">
          <span className="truncate font-medium">{profile.name}</span>
          {profile.handle !== undefined && (
            <span className="truncate text-xs text-muted-foreground">@{profile.handle}</span>
          )}
          {profile.email != null && (
            <span className="truncate text-xs text-muted-foreground">{profile.email}</span>
          )}
        </span>
      </DropdownMenuLabel>
    </DropdownMenuGroup>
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
                <UserAvatar profile={profile} />
                <span className="grid flex-1 text-start leading-tight">
                  <UserIdentity profile={profile} />
                </span>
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
                <ProfileHeader profile={profile} />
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
  spaceId,
  profile,
}: {
  reads: NoteitReads;
  spaceId: UserId;
  profile: CopiedProfile | null;
}) {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Home />
      </SidebarHeader>
      <SidebarContent>
        <Projects reads={reads} spaceId={spaceId} />
      </SidebarContent>
      <SidebarFooter>
        <SignedInUser profile={profile} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
