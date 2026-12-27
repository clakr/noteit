import { createFileRoute, Outlet, redirect, useMatches } from "@tanstack/react-router";
import type { ComponentType } from "react";
import { AppSidebar } from "@/components/app-sidebar.tsx";
import { HeaderBreadcrumb } from "@/components/header-breadcrumb.tsx";
import { ReadError } from "@/components/read-error.tsx";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { ReadFailed } from "@/noteit-reads.ts";
import { whoAmI } from "@/queries.ts";

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    sidePane?: ComponentType;
  }
}

export const Route = createFileRoute("/_signed-in")({
  beforeLoad: async ({ context, location }) => {
    try {
      return { me: await context.queryClient.ensureQueryData(whoAmI(context.reads)) };
    } catch (error) {
      if (error instanceof ReadFailed && error.reason === "Unauthorized")
        throw redirect({ to: "/sign-in", search: { returnTo: location.href } });
      throw error;
    }
  },
  component: SignedIn,
  errorComponent: ({ error, reset }) => (
    <main className="mx-auto max-w-3xl p-6">
      <ReadError error={error} onRetry={reset} />
    </main>
  ),
});

function SignedIn() {
  const { reads, me } = Route.useRouteContext();
  const SidePane = useMatches({
    select: (matches) =>
      matches.findLast((match) => match.staticData.sidePane)?.staticData.sidePane,
  });
  return (
    <SidebarProvider>
      <AppSidebar reads={reads} profile={me.profile ?? null} />
      <SidebarInset>
        <header className="@container/header flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ms-1" />
          <Separator
            orientation="vertical"
            className="me-2 data-vertical:h-4 data-vertical:self-auto"
          />
          <HeaderBreadcrumb reads={reads} />
        </header>
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-6">
          <Outlet />
        </div>
      </SidebarInset>
      {SidePane && <SidePane />}
    </SidebarProvider>
  );
}
