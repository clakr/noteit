import { createFileRoute } from "@tanstack/react-router";
import { dayPageTitle } from "@/calendar-day.ts";

export const Route = createFileRoute("/_signed-in/days/$date")({
  component: Day,
});

function Day() {
  const { date } = Route.useParams();
  return <h1 className="font-heading text-lg font-medium">{dayPageTitle(date)}</h1>;
}
