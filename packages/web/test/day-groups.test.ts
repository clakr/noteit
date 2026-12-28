import type { ProjectId } from "@noteit/domain/project/project.id";
import type { TaskId } from "@noteit/domain/task/task.id";
import * as DateTime from "effect/DateTime";
import { describe, expect, it } from "vitest";
import { byProject } from "../src/day-groups.ts";
import { errands, mockups, ship, triage, venue, website } from "./fixtures.ts";

const entry = (taskId: TaskId, projectId: ProjectId, projectName: string, at: string) => ({
  taskId,
  title: taskId,
  projectId,
  projectName,
  at: DateTime.makeUnsafe(at),
});

describe("byProject", () => {
  it("groups entries by project, newest first, ordering projects by their newest entry", () => {
    const groups = byProject([
      entry(mockups, website, "Website", "2026-12-27T09:00:00Z"),
      entry(ship, errands, "Errands", "2026-12-27T11:00:00Z"),
      entry(triage, website, "Website", "2026-12-27T16:00:00Z"),
      entry(venue, errands, "Errands", "2026-12-27T08:00:00Z"),
    ]);
    expect(
      groups.map(({ projectId, projectName, entries }) => ({
        projectId,
        projectName,
        tasks: entries.map(({ taskId }) => taskId),
      })),
    ).toEqual([
      { projectId: website, projectName: "Website", tasks: [triage, mockups] },
      { projectId: errands, projectName: "Errands", tasks: [ship, venue] },
    ]);
  });

  it("answers no groups for no entries", () => {
    expect(byProject([])).toEqual([]);
  });
});
