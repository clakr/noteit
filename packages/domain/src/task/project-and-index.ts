import type { Read } from "@alchemy.run/domain/Decision";
import { Project } from "../project/project.aggregate.ts";
import { type InProject, projectKey } from "../project/project.id.ts";
import { TaskIndex } from "./task-index.aggregate.ts";

export const projectAndIndex = { project: Project, index: TaskIndex };

export interface ProjectAndIndex {
  readonly project: Read<typeof Project>;
  readonly index: Read<typeof TaskIndex>;
}

export const projectAndIndexOf = (cmd: InProject) => ({
  project: projectKey(cmd.spaceId, cmd.projectId),
  index: cmd.spaceId,
});
