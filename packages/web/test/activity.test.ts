import { Project } from "@noteit/domain/project/project.aggregate";
import { describe, expect, it } from "vitest";
import { LoggedEvent } from "../src/activity.ts";

const notShownYet = ["ToAskAdded", "ToAskCleared"];

describe("activity", () => {
  it("decodes every Project event that lands in a task's log", () => {
    const taskEvents = Project.definition.events
      .filter((event) => "taskId" in event.fields)
      .map((event) => event.fields._tag.ast.literal);
    const decoded = LoggedEvent.members.map((member) => member.fields._tag.ast.literal);
    expect(taskEvents.length).toBeGreaterThan(0);
    expect(taskEvents.filter((tag) => !decoded.includes(tag)).toSorted()).toEqual(notShownYet);
  });
});
