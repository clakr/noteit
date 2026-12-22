import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { ReadError } from "@/components/read-error.tsx";
import { Button } from "@/components/ui/button";
import { ReadFailed } from "@/noteit-reads.ts";
import { whoAmI } from "@/queries.ts";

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
  return (
    <div className="mx-auto flex min-h-svh max-w-3xl flex-col gap-6 p-6">
      <header className="flex items-center justify-between">
        <Link to="/" className="font-heading font-medium">
          noteit
        </Link>
        <form method="post" action="/browser-sign-out">
          <Button type="submit" variant="ghost">
            Sign out
          </Button>
        </form>
      </header>
      <main className="flex flex-col gap-4">
        <Outlet />
      </main>
    </div>
  );
}
