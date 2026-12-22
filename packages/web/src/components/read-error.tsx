import { IconAlertTriangle } from "@tabler/icons-react";
import { Link, useLocation } from "@tanstack/react-router";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ReadFailed } from "@/noteit-reads.ts";

const messages: Record<string, string> = {
  NoAccess: "You don't have access to this project.",
  NoSuchProject: "This project doesn't exist.",
  NoSuchTask: "This task doesn't exist.",
};

export function ReadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const location = useLocation();
  const reason = error instanceof ReadFailed ? error.reason : "Unknown";
  if (reason === "Unauthorized")
    return (
      <Alert>
        <IconAlertTriangle aria-hidden />
        <AlertTitle>You're signed out.</AlertTitle>
        <AlertDescription>
          <Link to="/sign-in" search={{ returnTo: location.href }}>
            Sign in again
          </Link>
        </AlertDescription>
      </Alert>
    );
  const known = messages[reason];
  return (
    <Alert variant="destructive">
      <IconAlertTriangle aria-hidden />
      <AlertTitle>{known ?? "This didn't load."}</AlertTitle>
      {known === undefined && (
        <>
          <AlertDescription>Check your connection, then try again.</AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={onRetry}>
              Retry
            </Button>
          </AlertAction>
        </>
      )}
    </Alert>
  );
}
