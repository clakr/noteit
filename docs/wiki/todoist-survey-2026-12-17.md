# Todoist usage survey (2026-12-17)

A subagent surveyed the owner's Todoist account read-only on 2026-12-17, to check the pain points that motivate noteit. This page keeps counts and patterns only, not the contents of tasks.

## Shape of the account
- 3 personal projects, all in list view. One project held almost all the work (31 open tasks, 193 completed in 6 months). There's a single user, and nothing was assigned to anyone.
- About 40 open tasks and 214 tasks completed in 6 months. 20–48 completions a week in Oct–Nov.
- On the free plan, activity history only goes back 7 days. In that window, **76% of 123 events came from OpenCode**.

## What the evidence shows for each pain point
- **Labels scoped by project name:** there were only 2 labels. One had a project prefix; the other was a person's name used as a label. On 2026-12-17 the owner decided that people replace person labels. See [grilling session](grilling-session-2026-12-17.md).
- **The priority rule tied to the client label:** all 8 open labelled tasks followed it. 9 labelled tasks completed at the lowest priority on 2–6 Dec, and 2 top-priority tasks had no label. The owner said this was drift from before the rule existed. Activity showed OpenCode enforcing the rule by hand.
- **Waiting:** tracked with sections ("Waiting on <person>" 10, "Waiting on others" 4), not labels.
- **Subtasks:** open subtasks were at most 1 level deep. Completed ones reached 3 levels. There was 1 subtask promoted to top level with "Parent effort" and "Split from" links back.
- **Task links written into descriptions:**
  - `Blocked by` / `Blocked`: 6
  - `Related`: 6
  - `Split from` / `Parent effort`: 1
  - `Raised after`: 1
  - `Replaces`: 1
- **Blocked tasks:** one was **completed a day before its blocker**. Another still said blocked after its blocker had been completed.
- **Comments (152, classified roughly):**

  | Kind | Count |
  | --- | --- |
  | Screenshot evidence in "old → new" form (about 25 image-only, because Todoist gives each image its own comment) | ~55 |
  | Quoted source messages | ~15 |
  | Scope changes | ~10 |
  | Research | ~10 |
  | Status | ~8 |
  | Meeting minutes | 1 |
  | "For <person>:" / "FYI for <person>:" (all to one person, none marked resolved) | 7 |
  | Other | ~20 |
- **Agent state in comments:** one project-level comment served as an agent's intake cursor.
- **Descriptions:** 27 of 40 open tasks had one (about 290 characters on average). They used links, quotes and lists, but no headings or checkboxes.
- **Rarely used:** 3 open tasks had due dates. There were no recurring tasks, durations or deadlines, and only 2 saved filters.

## Where this fed into the design
- The pain-point table in [`docs/design.md`](../design.md), as of `clakr/noteit@19b9926`.
- The relation types `followUpOf` and `relatesTo`, which came from the link phrases above.
