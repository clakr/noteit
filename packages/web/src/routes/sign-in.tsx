import { IconBrandGithub } from "@tabler/icons-react";
import { createFileRoute } from "@tanstack/react-router";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/sign-in")({
  validateSearch: (search: Record<string, unknown>): { returnTo?: string; failed?: true } => ({
    ...(typeof search["returnTo"] === "string" ? { returnTo: search["returnTo"] } : {}),
    ...("failed" in search ? { failed: true } : {}),
  }),
  component: SignIn,
});

function SignIn() {
  const { returnTo, failed } = Route.useSearch();
  const start = `/browser-sign-in?${new URLSearchParams({ provider: "github", returnTo: returnTo ?? "/" })}`;
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>Sign in to noteit</h1>
          </CardTitle>
          <CardDescription>New to noteit? Signing in creates your account.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {failed && (
            <Alert variant="destructive">
              <AlertTitle>Sign-in didn't finish. Try again.</AlertTitle>
            </Alert>
          )}
          <a href={start} className={buttonVariants({ size: "lg" })}>
            <IconBrandGithub aria-hidden />
            Sign in with GitHub
          </a>
        </CardContent>
      </Card>
    </main>
  );
}
