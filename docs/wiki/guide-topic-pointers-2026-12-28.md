# Guide: each call points to its topic (2026-12-28)

[#143](https://github.com/clakr/noteit/issues/143), PR #149, merged as `clakr/noteit@0137e44`, deployed 2026-12-28 from `clakr/noteit@abfc4ab`. Domain only: call descriptions and the `tasks` guide page.

## Built
- **Topic pointers:** `toolDescription` (`packages/domain/src/tool-description.ts`) takes the call's topic as a required second argument, typed `GuideTopic | null`, and adds "Read topic `<topic>`." straight after the call's own description, before the Markdown pointer and the example input. Every agent call passes the topic whose page lists it under "Calls". `Guide` and `WhoAmI`, which only the index covers, pass `null` and get no pointer.
- **`tasks` page:** a closing section, "Why writes take spaceId and projectId", says reads such as `TaskContext` take a `taskId` alone, while a write goes to its project, picked from the write's own fields before anything can look the task up ([ADR 0012](https://github.com/clakr/noteit/blob/main/docs/adr/0012-uuid-ids-and-a-task-index-per-space.md)).

## Judgement calls
- **A required argument, not one central place:** each call's description is set on its own definition, so tsc catches a missing topic, and the test catches a wrong one.
- **One page per call:** the existing test "lists every call but Guide and WhoAmI exactly once across the topic pages" means no call can point to two topics.

## Tests
- `packages/domain/test/guide.story.test.ts`: "points each call to the topic whose page lists it, and Guide and WhoAmI to none" builds the expected topics from the pages' "Calls" lists (it failed first, and fails for a call pointed at the wrong topic).
- "points only to topics there are" covers the new pointers.

## Follow-ups
- Shortening field descriptions stays out of scope until the longest ones have been measured.
