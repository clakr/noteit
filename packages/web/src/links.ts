import { linkOptions } from "@tanstack/react-router";
import { slug } from "./slug.ts";

export const projectLink = (project: { readonly projectId: string; readonly name: string }) =>
  linkOptions({
    to: "/projects/$projectId/{-$slug}",
    params: { projectId: project.projectId, slug: slug(project.name) },
  });

export const taskLink = (task: { readonly taskId: string; readonly title: string }) =>
  linkOptions({
    to: "/tasks/$taskId/{-$slug}",
    params: { taskId: task.taskId, slug: slug(task.title) },
  });

// The router keeps the current page's slug unless params has its own slug key.
export const taskIdLink = (taskId: string) =>
  linkOptions({ to: "/tasks/$taskId/{-$slug}", params: { taskId, slug: undefined } });
