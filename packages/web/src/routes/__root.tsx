import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Link, Outlet } from "@tanstack/react-router";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import type { NoteitReads } from "@/noteit-reads.ts";

export const Route = createRootRouteWithContext<{
  readonly queryClient: QueryClient;
  readonly reads: NoteitReads;
}>()({
  component: Outlet,
  notFoundComponent: () => (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Page not found</EmptyTitle>
        <EmptyDescription>
          <Link to="/">Go to your projects</Link>
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  ),
});
