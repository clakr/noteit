import { ManyTasksMatch } from "@noteit/domain/task/many-tasks-match.rejection";
import { IconAlertTriangle } from "@tabler/icons-react";
import { Link, useLocation } from "@tanstack/react-router";
import { useId } from "react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { taskLink } from "@/links.ts";
import { ReadFailed } from "@/noteit-reads.ts";

const messages: Record<string, string> = {
  NoSuchProject: "This project doesn't exist.",
  NoSuchTask: "This task doesn't exist.",
};

function MatchingTasks({ match }: { match: ManyTasksMatch }) {
  const id = useId();
  return (
    <Alert>
      <IconAlertTriangle aria-hidden />
      <AlertTitle id={id}>Several tasks match {match.taskId}.</AlertTitle>
      <AlertDescription>
        <ul aria-labelledby={id}>
          {match.tasks.map((task) => (
            <li key={task.taskId}>
              <Link {...taskLink(task)}>{task.title}</Link>
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

export function ReadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const location = useLocation();
  if (error instanceof ManyTasksMatch) return <MatchingTasks match={error} />;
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
