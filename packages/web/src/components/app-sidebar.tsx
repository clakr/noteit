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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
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

function SignedInUser({ clientName }: { clientName: string | null }) {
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
                <Avatar className="size-8 rounded-md">
                  <AvatarFallback className="rounded-md">
                    <IconUser />
                  </AvatarFallback>
                </Avatar>
                <span className="grid flex-1 text-start leading-tight">
                  <span className="truncate font-medium">Signed in</span>
                  {clientName !== null && (
                    <span className="truncate text-muted-foreground">{clientName}</span>
                  )}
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
  clientName,
}: {
  reads: NoteitReads;
  spaceId: UserId;
  clientName: string | null;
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
        <SignedInUser clientName={clientName} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
