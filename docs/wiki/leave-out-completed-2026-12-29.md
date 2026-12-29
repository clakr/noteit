# ProjectOutline: leave out completed tasks (2026-12-29)

[#172](https://github.com/clakr/noteit/issues/172), PR #176, merged as `clakr/noteit@87e205f`, deployed to prod on 2026-12-29 from `clakr/noteit@370a431`. Agents can read a project's outline without its completed tasks, which were most of the reply in a long-running project.

## Built
- **`leaveOutCompleted`:** optional on `ProjectOutline`. When true, `tasks` has only open and in-progress tasks. Without it, every task is answered, so the web app is unchanged.
- **`completedLeftOut`:** always in the reply, 0 when nothing was left out.
- **Ids stay:** a task can still name a completed blocker or parent that was left out. Tasks are never deleted, and only `relatesTo` crosses projects, with its `projectId`. So a task id from the same project that isn't in `tasks` is a completed task.
- **Guide:** step 4 of the index says to send it, and topic `projects` says when completed tasks are needed: to check whether work was already done, or to find a completed task to reopen or follow up.

## Judgement calls
- The example input in the call's description sends `leaveOutCompleted: true`, so an agent that copies it gets the shorter reply.
- Empty lists and nulls stay in the reply. Dropping them would shorten it further, but changes its shape for the web app.
- Ten wording trims in the index made room for the new sentence. The next addition needs trims too.
