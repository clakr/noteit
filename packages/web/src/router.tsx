import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, type RouterHistory, RouterProvider } from "@tanstack/react-router";
import { useState } from "react";
import { ThemeProvider } from "./components/theme-provider.tsx";
import type { NoteitReads } from "./noteit-reads.ts";
import { routeTree } from "./routeTree.gen.ts";

// TanStack Query v5 listens only to visibilitychange, which doesn't fire when a visible window
// gets focus back.
focusManager.setEventListener((setFocused) => {
  const refocus = () => setFocused();
  window.addEventListener("visibilitychange", refocus);
  window.addEventListener("focus", refocus);
  return () => {
    window.removeEventListener("visibilitychange", refocus);
    window.removeEventListener("focus", refocus);
  };
});

const createAppRouter = (reads: NoteitReads, history?: RouterHistory) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return createRouter({
    routeTree,
    context: { queryClient, reads },
    defaultPreloadStaleTime: 0,
    ...(history === undefined ? {} : { history }),
    Wrap: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
};

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}

export function App({ reads, history }: { reads: NoteitReads; history?: RouterHistory }) {
  const [router] = useState(() => createAppRouter(reads, history));
  return (
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  );
}
