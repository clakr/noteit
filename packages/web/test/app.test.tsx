import type { Label } from "@noteit/domain/label/label";
import { LabelId } from "@noteit/domain/label/label.id";
import { NoSuchProject } from "@noteit/domain/project/no-such-project.rejection";
import { SectionId } from "@noteit/domain/project/section.id";
import { AttachmentId } from "@noteit/domain/note/attachment.id";
import { NoteId } from "@noteit/domain/note/note.id";
import type { Reference } from "@noteit/domain/reference/reference";
import { ReferenceId } from "@noteit/domain/reference/reference.id";
import { Unauthorized } from "@noteit/domain/session.middleware";
import type { Outline } from "@noteit/domain/project/project-outline.query";
import type { ShownActivityEntry } from "@noteit/domain/activity/task-activity-log.query";
import type { TaskContextResult, TaskSummary } from "@noteit/domain/task/task-context.query";
import type { TaskStatus } from "@noteit/domain/task/task-status";
import { FollowUpDate } from "@noteit/domain/task/follow-up-date";
import { ManyTasksMatch } from "@noteit/domain/task/many-tasks-match.rejection";
import { NoSuchTask } from "@noteit/domain/task/no-such-task.rejection";
import { TaskId, TaskIdOrShort } from "@noteit/domain/task/task.id";
import type { CopiedProfile } from "@noteit/domain/user/profile";
import { UserId } from "@noteit/domain/user/user.id";
import { createMemoryHistory } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { focusManager } from "@tanstack/react-query";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import { RpcClientDefect, RpcClientError } from "effect/rpc/RpcClientError";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NoteitReads } from "../src/noteit-reads.ts";
import { THEME_STORAGE_KEY } from "../src/components/theme-provider.tsx";
import { WIDE_SCREEN_QUERY } from "../src/hooks/use-wide-screen.ts";
import { App } from "../src/router.tsx";
import {
  aTask,
  bTask,
  blue,
  cTask,
  colours,
  dTask,
  design,
  errands,
  fonts,
  green,
  homeAttachment,
  later,
  launch,
  menuAttachment,
  mockups,
  note1,
  note2,
  oldAttachment,
  pages,
  quoteAttachment,
  releaseNotes,
  ship,
  site,
  teal,
  triage,
  venue,
  website,
  customer,
  supplier,
  stranger,
  clientChat,
} from "./fixtures.ts";

// jsdom has no scrolling; TanStack Router restores scroll after each navigation, and the
// activity scrolls to a note's card.
window.scrollTo = () => {};
const scrolledIntoView = vi.fn<(options?: boolean | ScrollIntoViewOptions) => void>();
Element.prototype.scrollIntoView = scrolledIntoView;
// jsdom has no media queries; the sidebar reads one to switch to its mobile sheet, the task page
// reads one to show its side pane, the theme follows the system's colour scheme, and the
// activity follows the system's reduced motion setting.
const systemColourScheme = Object.assign(new EventTarget(), { dark: false });
const screenSize = { wide: true };
const motion = { reduced: false };
const viewport = new EventTarget();
const desktopWidth = window.innerWidth;
const setViewportWidth = (width: number) => {
  Object.defineProperty(window, "innerWidth", { value: width, configurable: true });
  viewport.dispatchEvent(new Event("change"));
};
const setSystemDark = (dark: boolean) => {
  systemColourScheme.dark = dark;
  systemColourScheme.dispatchEvent(new Event("change"));
};
window.matchMedia = (query) => {
  const colourScheme = query === "(prefers-color-scheme: dark)";
  const sidebarBreakpoint = query.startsWith("(max-width:");
  return {
    get matches() {
      if (query === "(prefers-reduced-motion: reduce)") return motion.reduced;
      return query === WIDE_SCREEN_QUERY
        ? screenSize.wide
        : colourScheme && systemColourScheme.dark;
    },
    media: query,
    onchange: null,
    addEventListener: (type: string, listener: EventListenerOrEventListenerObject | null) => {
      if (colourScheme) systemColourScheme.addEventListener(type, listener);
      if (sidebarBreakpoint) viewport.addEventListener(type, listener);
    },
    removeEventListener: (type: string, listener: EventListenerOrEventListenerObject | null) => {
      systemColourScheme.removeEventListener(type, listener);
      viewport.removeEventListener(type, listener);
    },
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  };
};
// jsdom never shows a [popover] element, and the menu opens its content as one.
document.head.append(
  Object.assign(document.createElement("style"), {
    textContent: "[popover] { display: block !important }",
  }),
);

const ana = UserId.make("u-ana");

const offline = () =>
  new RpcClientError({ reason: new RpcClientDefect({ message: "offline", cause: null }) });

const outlineTask = (
  id: TaskId,
  title: string,
  status: "open" | "in progress" | "completed",
  sectionId: SectionId | null,
  parentId: TaskId | null,
): (typeof Outline.Type)["tasks"][number] => ({
  id,
  title,
  status,
  priority: "p2",
  sectionId,
  parentId,
  labels: [],
  requestedBy: [],
  toAsk: [],
  waitingOn: [],
  blockedBy: [],
  followUpOf: [],
  relatesTo: [],
  revisitOn: null,
  resolution: null,
  createdAt: null,
});

const numbered = (n: number) =>
  TaskId.make(`00000000-0000-4000-8000-${String(n).padStart(12, "0")}`);

const numberedTask = (
  n: number,
  title: string,
  details: Partial<(typeof Outline.Type)["tasks"][number]> = {},
): (typeof Outline.Type)["tasks"][number] => ({
  ...outlineTask(numbered(n), title, "open", null, null),
  ...details,
});

const waitingOnReply: (typeof Outline.Type)["tasks"][number]["waitingOn"] = [
  { on: { _tag: "Text", text: "A reply" }, followUpOn: null },
];

const mockupsContext = (
  description: string,
  notes: TaskContextResult["notes"],
): TaskContextResult => ({
  project: { projectId: website, name: "Website" },
  task: {
    taskId: mockups,
    title: "Draw mockups",
    description,
    status: "in progress",
    priority: "p2",
    sectionId: design,
    parentId: null,
    labels: [],
    requestedBy: [],
    toAsk: [],
    blocked: false,
    completion: null,
  },
  ancestors: [],
  subtree: [],
  siblings: [],
  relations: {
    blockedBy: [],
    blocks: [],
    followUpOf: [],
    followedUpBy: [],
    relatesTo: [],
    waitingOn: [],
  },
  notes,
  references: [],
  openFyis: [],
  reads: [],
  activity: { entries: [], cursor: null },
});

const emptyDay = { tasksCreated: [], tasksCompleted: [], notesAdded: [] };

const noteLog = (context: TaskContextResult): ReadonlyArray<typeof ShownActivityEntry.Type> =>
  context.notes.map((note) => ({
    at: note.addedAt ?? DateTime.makeUnsafe(Date.parse("2026-06-01T09:00:00.000Z")),
    commandId: null,
    actor: { userId: ana, client: null },
    outcome: {
      _tag: "Applied",
      event:
        note.fyi === null
          ? { _tag: "NoteAdded", taskId: context.task.taskId, noteId: note.noteId, body: note.body }
          : {
              _tag: "FyiAdded",
              taskId: context.task.taskId,
              noteId: note.noteId,
              body: note.body,
              to: note.fyi.to,
            },
    },
  }));

const fakeReads = (overrides: Partial<NoteitReads> = {}): NoteitReads => {
  const reads: NoteitReads = {
    WhoAmI: () =>
      Effect.succeed({ userId: ana, client: { id: "noteit-web", name: "noteit web app" } }),
    ListProjects: () =>
      Effect.succeed({
        projects: [
          { projectId: website, name: "Website" },
          { projectId: errands, name: "Errands" },
        ],
      }),
    ListPeople: () =>
      Effect.succeed({
        people: [
          { personId: customer, name: "Ana" },
          { personId: supplier, name: "Ben" },
        ],
      }),
    ProjectOutline: () =>
      Effect.succeed({
        project: { id: website, name: "Website" },
        sections: [
          { id: design, name: "Design" },
          { id: launch, name: "Launch" },
          { id: later, name: "Later" },
        ],
        tasks: [
          outlineTask(mockups, "Draw mockups", "in progress", design, null),
          outlineTask(colours, "Pick colours", "open", design, mockups),
          outlineTask(triage, "Triage the inbox", "open", null, null),
          outlineTask(ship, "Ship v1", "completed", launch, null),
          outlineTask(releaseNotes, "Write release notes", "open", null, ship),
          outlineTask(venue, "Book the venue", "completed", launch, null),
        ],
        labels: [],
        completedLeftOut: 0,
      }),
    TaskContext: () =>
      Effect.succeed(
        mockupsContext("Sketch the **home** page first.", [
          {
            noteId: note1,
            body: "Shared the first sketch with the team.",
            late: false,
            attachments: [],
            fyi: null,
            replacedBy: null,
            addedAt: null,
            editedAt: null,
          },
        ]),
      ),
    TaskActivityLog: ({ taskId }) =>
      Effect.map(reads.TaskContext({ taskId }), (context) => ({
        entries: noteLog(context),
        cursor: null,
      })),
    Day: () => Effect.succeed(emptyDay),
    ActiveDays: () => Effect.succeed({ days: [] }),
    ...overrides,
  };
  return reads;
};

const open = (path: string, reads: NoteitReads) =>
  render(<App reads={reads} history={createMemoryHistory({ initialEntries: [path] })} />);

const treeItem = (name: string) =>
  screen
    .getAllByRole("treeitem")
    .find((item) => item.querySelector("[data-slot=tree-label]")?.textContent?.includes(name));

const choicesIn = async (group: string) =>
  within(await screen.findByRole("group", { name: group }))
    .getAllByRole("menuitemradio")
    .map((item) => [item.textContent, item.getAttribute("aria-checked") === "true"]);

const page = async () => within(await screen.findByRole("main"));

const found = <T,>(value: T | null | undefined, what: string): T => {
  if (value === null || value === undefined) throw new Error(`Found no ${what}`);
  return value;
};

const iconsIn = (element: HTMLElement | null) =>
  Array.from(
    element?.querySelectorAll("svg") ?? [],
    (svg) => svg.getAttribute("class")?.match(/tabler-icon-[a-z-]+/)?.[0],
  );

const timelineItemOf = (element: Element) =>
  found(element.closest<HTMLElement>("[data-slot=timeline-item]"), "timeline item");

const sidebar = async () => {
  await screen.findByRole("main");
  const nav = document.querySelector<HTMLElement>("[data-slot=sidebar]");
  expect(nav).not.toBeNull();
  return within(nav!);
};

const breadcrumb = async () =>
  within(await screen.findByRole("navigation", { name: "breadcrumb" }));
const trail = (nav: Awaited<ReturnType<typeof breadcrumb>>) =>
  nav.getAllByRole("listitem").map((item) => ({
    text: item.textContent,
    href: item.querySelector("a")?.getAttribute("href") ?? null,
    current: item.querySelector("[aria-current=page]") !== null,
  }));

afterEach(() => {
  screenSize.wide = true;
  motion.reduced = false;
  scrolledIntoView.mockClear();
  Object.defineProperty(window, "innerWidth", { value: desktopWidth, configurable: true });
  vi.useRealTimers();
  cleanup();
  localStorage.clear();
  setSystemDark(false);
});

describe("signed out", () => {
  it("shows only the sign-in page, which returns to the page that was opened", async () => {
    open(`/projects/${website}`, fakeReads({ WhoAmI: () => Effect.fail(new Unauthorized()) }));
    expect(await screen.findByRole("heading", { name: "Sign in to noteit" })).toBeTruthy();
    const signIn = screen.getByRole("link", { name: "Sign in with GitHub" });
    const start = new URL(signIn.getAttribute("href") ?? "", "https://noteit.example");
    expect(start.pathname).toBe("/browser-sign-in");
    expect(start.searchParams.get("provider")).toBe("github");
    expect(start.searchParams.get("returnTo")).toBe(`/projects/${website}`);
  });

  it("says so when a sign-in didn't finish", async () => {
    open("/sign-in?returnTo=%2F&failed=", fakeReads());
    expect(await screen.findByText("Sign-in didn't finish. Try again.")).toBeTruthy();
  });
});

describe("projects", () => {
  it("lists the signed-in user's projects", async () => {
    open("/", fakeReads());
    const main = await page();
    expect((await main.findByRole("link", { name: "Website" })).getAttribute("href")).toBe(
      `/projects/${website}/website`,
    );
    expect(main.getByRole("link", { name: "Errands" })).toBeTruthy();
  });

  it("shows Page not found for an address that isn't a page", async () => {
    open(`/spaces/u-ana/projects/${website}`, fakeReads());
    expect(await screen.findByText("Page not found")).toBeTruthy();
  });

  it("says when there are no projects", async () => {
    const user = userEvent.setup();
    open("/", fakeReads({ ListProjects: () => Effect.succeed({ projects: [] }) }));
    expect(await (await page()).findByText("No projects yet")).toBeTruthy();
    await user.click((await sidebar()).getByRole("button", { name: "All projects" }));
    expect(within(await screen.findByRole("menu")).getByText("No projects yet")).toBeTruthy();
  });

  it("loads the projects on the home page's Retry", async () => {
    let online = false;
    open(
      "/",
      fakeReads({
        ListProjects: () =>
          online
            ? Effect.succeed({ projects: [{ projectId: website, name: "Website" }] })
            : Effect.fail(offline()),
      }),
    );
    const main = await page();
    expect(await main.findByText("This didn't load.")).toBeTruthy();
    online = true;
    await userEvent.click(main.getByRole("button", { name: "Retry" }));
    expect(await main.findByRole("link", { name: "Website" })).toBeTruthy();
  });

  it("says in the switcher when the projects didn't load, and loads them on retry", async () => {
    let online = false;
    open(
      "/",
      fakeReads({
        ListProjects: () =>
          online
            ? Effect.succeed({ projects: [{ projectId: website, name: "Website" }] })
            : Effect.fail(offline()),
      }),
    );
    const user = userEvent.setup();
    const main = await page();
    expect(await main.findByText("This didn't load.")).toBeTruthy();
    await user.click((await sidebar()).getByRole("button", { name: "All projects" }));
    const menu = within(await screen.findByRole("menu"));
    const retry = await menu.findByRole("menuitem", { name: "Projects didn't load. Retry" });
    online = true;
    await user.click(retry);
    expect(await menu.findByRole("menuitem", { name: "Website" })).toBeTruthy();
    expect(await main.findByRole("link", { name: "Website" })).toBeTruthy();
  });
});

describe("sidebar", () => {
  const errandsTask = () =>
    fakeReads({
      TaskContext: () => {
        const context = mockupsContext("", []);
        return Effect.succeed({ ...context, project: { projectId: errands, name: "Errands" } });
      },
    });

  it.each([
    ["the home page", "/", fakeReads, "All projects"],
    ["a project page", `/projects/${website}`, fakeReads, "Website"],
    ["a task page", `/tasks/${mockups}`, errandsTask, "Errands"],
  ])("names the project switcher on %s", async (_, path, reads, name) => {
    open(path, reads());
    const nav = await sidebar();
    expect(await nav.findByRole("button", { name })).toBeTruthy();
  });

  const openSwitcher = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    await user.click(await (await sidebar()).findByRole("button", { name }));
    return within(await screen.findByRole("menu"));
  };

  it("lists All projects, then every project, linking to each and marking the open one", async () => {
    const user = userEvent.setup();
    open(`/projects/${website}`, fakeReads());
    const menu = await openSwitcher(user, "Website");
    await menu.findByRole("menuitem", { name: "Errands" });
    const items = menu.getAllByRole("menuitem").map((item) => ({
      name: item.textContent,
      href: item.getAttribute("href"),
      current: item.getAttribute("aria-current"),
    }));
    expect(items).toEqual([
      { name: "All projects", href: "/", current: null },
      { name: "Website", href: `/projects/${website}/website`, current: "true" },
      { name: "Errands", href: `/projects/${errands}/errands`, current: null },
    ]);
    expect(menu.getAllByRole("separator")).toHaveLength(1);
  });

  it("says so in the switcher when the open project didn't load", async () => {
    open(`/projects/${website}`, fakeReads({ ProjectOutline: () => Effect.fail(offline()) }));
    const nav = await sidebar();
    expect(await nav.findByRole("button", { name: "Project didn't load" })).toBeTruthy();
  });

  it("marks All projects in the switcher outside a project", async () => {
    const user = userEvent.setup();
    open("/", fakeReads());
    const menu = await openSwitcher(user, "All projects");
    await menu.findByRole("menuitem", { name: "Website" });
    const current = (name: string) =>
      menu.getByRole("menuitem", { name }).getAttribute("aria-current");
    expect(current("All projects")).toBe("true");
    expect(current("Website")).toBeNull();
  });

  it("marks the task's project in the switcher on a task page", async () => {
    const user = userEvent.setup();
    open(`/tasks/${mockups}`, errandsTask());
    const menu = await openSwitcher(user, "Errands");
    const current = (name: string) =>
      menu.getByRole("menuitem", { name }).getAttribute("aria-current");
    await menu.findByRole("menuitem", { name: "Errands" });
    expect(current("Errands")).toBe("true");
    expect(current("Website")).toBeNull();
  });

  it("opens a project from the switcher, and All projects goes home", async () => {
    const user = userEvent.setup();
    open("/", fakeReads());
    await user.click(
      await (await openSwitcher(user, "All projects")).findByRole("menuitem", { name: "Website" }),
    );
    expect(await screen.findByRole("heading", { name: "Website" })).toBeTruthy();
    await user.click(
      (await openSwitcher(user, "Website")).getByRole("menuitem", { name: "All projects" }),
    );
    expect(await (await page()).findByRole("heading", { name: "Projects" })).toBeTruthy();
  });

  it("no longer lists the projects in the sidebar itself", async () => {
    open("/", fakeReads());
    await (await page()).findByRole("link", { name: "Website" });
    expect((await sidebar()).queryByRole("link", { name: "Website" })).toBeNull();
  });

  const signedInAs = (profile: CopiedProfile) =>
    fakeReads({
      WhoAmI: () =>
        Effect.succeed({
          userId: ana,
          client: { id: "noteit-web", name: "noteit web app" },
          profile,
        }),
    });
  const anaProfile = {
    name: "Ana Diaz",
    handle: "ana",
    email: "ana@example.com",
    avatarUrl: "https://avatars.example/ana.png",
  };

  it("shows the signed-in user's name and handle in the user menu, with their initials until the avatar loads", async () => {
    open("/", signedInAs(anaProfile));
    const nav = await sidebar();
    const menu = await nav.findByRole("button", { name: /Ana Diaz/ });
    expect(menu.textContent).toBe("ADAna Diaz@ana");
  });

  it("shows only the display name for a profile copied before handles", async () => {
    open("/", signedInAs({ name: "Ana Diaz", avatarUrl: null }));
    const nav = await sidebar();
    const menu = await nav.findByRole("button", { name: /Ana Diaz/ });
    expect(menu.textContent).toBe("ADAna Diaz");
  });

  it("opens the user menu on the user's name, handle and email", async () => {
    const user = userEvent.setup();
    open("/", signedInAs(anaProfile));
    const nav = await sidebar();
    await user.click(await nav.findByRole("button", { name: /Ana Diaz/ }));
    const menu = within(await screen.findByRole("menu"));
    expect(menu.getAllByRole("group")[0]!.textContent).toBe("ADAna Diaz@anaana@example.com");
  });

  it("leaves the email out of the menu header when it isn't public", async () => {
    const user = userEvent.setup();
    open("/", signedInAs({ ...anaProfile, email: null }));
    const nav = await sidebar();
    await user.click(await nav.findByRole("button", { name: /Ana Diaz/ }));
    const menu = within(await screen.findByRole("menu"));
    expect(menu.getAllByRole("group")[0]!.textContent).toBe("ADAna Diaz@ana");
  });

  it("says Signed in when the user has no profile yet", async () => {
    open("/", fakeReads());
    const nav = await sidebar();
    expect(await nav.findByRole("button", { name: /Signed in/ })).toBeTruthy();
  });

  it("signs out by posting to /browser-sign-out", async () => {
    const user = userEvent.setup();
    open("/", fakeReads());
    const nav = await sidebar();
    const submitted: Array<HTMLFormElement> = [];
    document.addEventListener("submit", (event) => {
      event.preventDefault();
      if (event.target instanceof HTMLFormElement) submitted.push(event.target);
    });
    await user.click(nav.getByRole("button", { name: /Signed in/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    expect(submitted).toHaveLength(1);
    expect(submitted[0]!.method).toBe("post");
    expect(new URL(submitted[0]!.action).pathname).toBe("/browser-sign-out");
  });
});

describe("sidebar tasks", () => {
  const tasksList = async () =>
    within(await (await sidebar()).findByRole("list", { name: "Tasks" }));
  const rowTitles = (list: Awaited<ReturnType<typeof tasksList>>) =>
    list.getAllByRole("link").map((link) => link.textContent);

  it.each([
    ["its project page", `/projects/${website}`],
    ["one of its task pages", `/tasks/${mockups}`],
  ])("lists the open project's top tasks on %s", async (_, path) => {
    open(path, fakeReads());
    const list = await tasksList();
    await list.findByRole("link", { name: /Draw mockups/ });
    expect(rowTitles(list)).toEqual(["Draw mockups", "Triage the inbox"]);
    expect(list.getByRole("link", { name: /Triage the inbox/ }).getAttribute("href")).toBe(
      `/tasks/${triage}/triage-the-inbox`,
    );
  });

  const withTasks = (tasks: ReadonlyArray<(typeof Outline.Type)["tasks"][number]>) =>
    fakeReads({
      ProjectOutline: () =>
        Effect.succeed({
          project: { id: website, name: "Website" },
          sections: [],
          tasks,
          labels: [],
          completedLeftOut: 0,
        }),
      TaskContext: ({ taskId }) => {
        const context = mockupsContext("", []);
        const opened = tasks.find((task) => task.id === taskId);
        return Effect.succeed(
          opened === undefined
            ? context
            : { ...context, task: { ...context.task, taskId: opened.id, title: opened.title } },
        );
      },
    });

  it("lists at most five, then View all with the count of top-level tasks that aren't completed", async () => {
    const tasks = [
      ...[1, 2, 3, 4, 5, 6].map((n) => outlineTask(numbered(n), `Task ${n}`, "open", null, null)),
      outlineTask(numbered(7), "Done", "completed", null, null),
      outlineTask(numbered(8), "Started", "in progress", null, null),
      outlineTask(numbered(9), "Subtask", "open", null, numbered(1)),
    ];
    open(`/projects/${website}`, withTasks(tasks));
    const list = await tasksList();
    const viewAll = await list.findByRole("link", { name: /View all/ });
    expect(rowTitles(list)).toEqual([
      "Started",
      "Task 1",
      "Task 2",
      "Task 3",
      "Task 4",
      "View all (7)",
    ]);
    expect(viewAll.getAttribute("href")).toBe(`/projects/${website}/website`);
  });

  it("leaves View all out with five or fewer", async () => {
    const tasks = [1, 2, 3, 4, 5].map((n) =>
      outlineTask(numbered(n), `Task ${n}`, "open", null, null),
    );
    open(`/projects/${website}`, withTasks(tasks));
    const list = await tasksList();
    await list.findByRole("link", { name: /Task 5/ });
    expect(list.queryByRole("link", { name: /View all/ })).toBeNull();
  });

  const tree = [
    outlineTask(mockups, "Draw mockups", "in progress", null, null),
    outlineTask(numbered(2), "Old sketch", "completed", null, mockups),
    outlineTask(colours, "Pick colours", "open", null, mockups),
    outlineTask(numbered(1), "Mix paint", "open", null, colours),
    outlineTask(triage, "Triage the inbox", "open", null, null),
  ];
  const subtasksButton = (list: Awaited<ReturnType<typeof tasksList>>, title: string) =>
    list.getByRole("button", { name: `Subtasks of ${title}` });
  const rowOf = (list: Awaited<ReturnType<typeof tasksList>>, title: string) => {
    const row = list.getByRole("link", { name: new RegExp(title) }).closest("li");
    if (row === null) throw new Error(`${title} isn't in a list item`);
    return row;
  };

  it("nests subtasks of any depth behind a chevron, completed ones last and muted", async () => {
    const user = userEvent.setup();
    open(`/projects/${website}`, withTasks(tree));
    const list = await tasksList();
    await list.findByRole("link", { name: /Draw mockups/ });
    expect(rowTitles(list)).toEqual(["Draw mockups", "Triage the inbox"]);
    expect(list.queryByRole("button", { name: "Subtasks of Triage the inbox" })).toBeNull();
    const chevron = subtasksButton(list, "Draw mockups");
    expect(chevron.getAttribute("aria-expanded")).toBe("false");

    await user.click(chevron);
    expect(chevron.getAttribute("aria-expanded")).toBe("true");
    expect(rowTitles(list)).toEqual([
      "Draw mockups",
      "Pick colours",
      "Old sketch",
      "Triage the inbox",
    ]);
    const subtasks = within(rowOf(list, "Draw mockups")).getByRole("list");
    expect(within(subtasks).getByRole("link", { name: /Pick colours/ })).toBeTruthy();
    expect(within(subtasks).getByText("Old sketch").className).toContain("text-muted-foreground");
    expect(within(subtasks).getByText("Pick colours").className).not.toContain(
      "text-muted-foreground",
    );

    await user.click(subtasksButton(list, "Pick colours"));
    expect(within(subtasks).getByRole("link", { name: /Mix paint/ })).toBeTruthy();
  });

  const activeTitles = (list: Awaited<ReturnType<typeof tasksList>>) =>
    list
      .getAllByRole("link")
      .filter((link) => link.hasAttribute("data-active"))
      .map((link) => link.textContent);

  it("starts with the open task's branch expanded and marks the open task", async () => {
    open(`/tasks/${numbered(1)}`, withTasks(tree));
    const list = await tasksList();
    expect(await list.findByRole("link", { name: /Mix paint/ })).toBeTruthy();
    expect(subtasksButton(list, "Draw mockups").getAttribute("aria-expanded")).toBe("true");
    expect(subtasksButton(list, "Pick colours").getAttribute("aria-expanded")).toBe("true");
    expect(activeTitles(list)).toEqual(["Mix paint"]);
  });

  it("starts with the open task's own subtasks collapsed", async () => {
    open(`/tasks/${mockups}`, withTasks(tree));
    const list = await tasksList();
    await list.findByRole("link", { name: /Draw mockups/ });
    expect(subtasksButton(list, "Draw mockups").getAttribute("aria-expanded")).toBe("false");
    expect(activeTitles(list)).toEqual(["Draw mockups"]);
  });

  it("keeps branches as the user left them when another task opens, expanding its ancestors", async () => {
    const user = userEvent.setup();
    const tasks = [
      ...tree,
      outlineTask(numbered(5), "Book the venue", "open", null, null),
      outlineTask(numbered(6), "Call the venue", "open", null, numbered(5)),
    ];
    const history = createMemoryHistory({ initialEntries: [`/tasks/${numbered(1)}`] });
    render(<App reads={withTasks(tasks)} history={history} />);
    const list = await tasksList();
    await list.findByRole("link", { name: /Mix paint/ });
    await user.click(subtasksButton(list, "Book the venue"));
    await user.click(subtasksButton(list, "Pick colours"));

    await user.click(list.getByRole("link", { name: /Triage the inbox/ }));
    await waitFor(() => expect(activeTitles(list)).toEqual(["Triage the inbox"]));
    expect(subtasksButton(list, "Book the venue").getAttribute("aria-expanded")).toBe("true");
    expect(subtasksButton(list, "Draw mockups").getAttribute("aria-expanded")).toBe("true");
    expect(subtasksButton(list, "Pick colours").getAttribute("aria-expanded")).toBe("false");

    await user.click(subtasksButton(list, "Draw mockups"));
    await user.click(list.getByRole("link", { name: /Call the venue/ }));
    await waitFor(() => expect(activeTitles(list)).toEqual(["Call the venue"]));
    expect(subtasksButton(list, "Draw mockups").getAttribute("aria-expanded")).toBe("false");

    act(() => history.go(-2));
    await waitFor(() => expect(activeTitles(list)).toEqual(["Mix paint"]));
    expect(subtasksButton(list, "Draw mockups").getAttribute("aria-expanded")).toBe("true");
    expect(subtasksButton(list, "Pick colours").getAttribute("aria-expanded")).toBe("true");
    expect(subtasksButton(list, "Book the venue").getAttribute("aria-expanded")).toBe("true");
  });

  it("marks nothing when the open task isn't under one of the tasks shown", async () => {
    const tasks = [
      ...tree,
      outlineTask(numbered(3), "Shipped", "completed", null, null),
      outlineTask(numbered(4), "Write notes", "open", null, numbered(3)),
    ];
    open(`/tasks/${numbered(4)}`, withTasks(tasks));
    const list = await tasksList();
    await list.findByRole("link", { name: /Draw mockups/ });
    expect(rowTitles(list)).toEqual(["Draw mockups", "Triage the inbox"]);
    expect(activeTitles(list)).toEqual([]);
  });

  it("shows a skeleton row on a task page while the task's context loads", async () => {
    open(`/tasks/${mockups}`, fakeReads({ TaskContext: () => Effect.never }));
    const list = await tasksList();
    expect(list.getByLabelText("Loading tasks")).toBeTruthy();
    expect(list.queryAllByRole("link")).toEqual([]);
  });

  it("shows a skeleton row while the outline loads", async () => {
    open(`/tasks/${mockups}`, fakeReads({ ProjectOutline: () => Effect.never }));
    const list = await tasksList();
    expect(list.getByLabelText("Loading tasks")).toBeTruthy();
    expect(list.queryAllByRole("link")).toEqual([]);
  });

  it("hides the Tasks group when the outline doesn't load", async () => {
    open(`/tasks/${mockups}`, fakeReads({ ProjectOutline: () => Effect.fail(offline()) }));
    await (await page()).findByRole("heading", { name: "Draw mockups" });
    const nav = await sidebar();
    await waitFor(() => expect(nav.queryByRole("list", { name: "Tasks" })).toBeNull());
  });

  const part = (slot: string) => {
    const element = document.querySelector<HTMLElement>(`[data-slot=sidebar] [data-slot=${slot}]`);
    if (element === null) throw new Error(`No ${slot} in the sidebar`);
    return element;
  };

  it("puts Tasks right under the switcher, and the calendar in the footer above the user menu", async () => {
    open(`/projects/${website}`, fakeReads());
    await tasksList();
    const content = within(part("sidebar-content"));
    expect(content.getByRole("list", { name: "Tasks" })).toBeTruthy();
    expect(content.queryByRole("grid")).toBeNull();
    const footer = within(part("sidebar-footer"));
    const grid = footer.getByRole("grid");
    const userMenu = footer.getByRole("button", { name: /Signed in/ });
    expect(grid.compareDocumentPosition(userMenu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(part("sidebar-header")).getByRole("button", { name: "Website" })).toBeTruthy();
  });

  it("shows only the switcher and the user menu in icon mode", async () => {
    const user = userEvent.setup();
    open(`/projects/${website}`, fakeReads());
    await tasksList();
    await user.click((await page()).getByRole("button", { name: "Toggle Sidebar" }));
    const nav = await sidebar();
    expect(nav.queryByRole("list", { name: "Tasks" })).toBeNull();
    expect(nav.queryByRole("grid")).toBeNull();
    expect(nav.getByRole("button", { name: "Website" })).toBeTruthy();
    expect(nav.getByRole("button", { name: /Signed in/ })).toBeTruthy();
  });

  it("shows Tasks and the calendar in the mobile sheet even when the desktop sidebar is collapsed", async () => {
    const user = userEvent.setup();
    open(`/projects/${website}`, fakeReads());
    await tasksList();
    await user.click((await page()).getByRole("button", { name: "Toggle Sidebar" }));
    expect((await sidebar()).queryByRole("list", { name: "Tasks" })).toBeNull();
    act(() => setViewportWidth(500));
    await user.click((await page()).getByRole("button", { name: "Toggle Sidebar" }));
    const sheet = within(await screen.findByRole("dialog", { name: "Sidebar" }));
    expect(await sheet.findByRole("list", { name: "Tasks" })).toBeTruthy();
    expect(sheet.getByRole("grid")).toBeTruthy();
  });

  it("neither shows nor marks a task under the sixth top-level task", async () => {
    const tasks = [
      ...[1, 2, 3, 4, 5, 6].map((n) => outlineTask(numbered(n), `Task ${n}`, "open", null, null)),
      outlineTask(numbered(7), "Under the sixth", "open", null, numbered(6)),
    ];
    open(`/tasks/${numbered(7)}`, withTasks(tasks));
    const list = await tasksList();
    await list.findByRole("link", { name: /View all/ });
    expect(rowTitles(list)).toEqual([
      "Task 1",
      "Task 2",
      "Task 3",
      "Task 4",
      "Task 5",
      "View all (6)",
    ]);
    expect(activeTitles(list)).toEqual([]);
  });

  it("shows no Tasks group outside a project", async () => {
    open("/", fakeReads());
    await (await page()).findByRole("link", { name: "Website" });
    expect((await sidebar()).queryByRole("list", { name: "Tasks" })).toBeNull();
  });
});

describe("calendar", () => {
  const browserZone = process.env["TZ"];
  afterEach(() => {
    vi.restoreAllMocks();
    if (browserZone === undefined) delete process.env["TZ"];
    else process.env["TZ"] = browserZone;
  });

  const earlyOnDec27InKiribati = () => {
    process.env["TZ"] = "Pacific/Kiritimati";
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-26T10:30:00Z") });
  };

  const calendar = async () => within(await (await sidebar()).findByRole("grid"));
  const day = (grid: Awaited<ReturnType<typeof calendar>>, name: string) =>
    grid.getByRole("gridcell", { name });

  it("opens today's day page from today's cell, in the browser's time zone", async () => {
    earlyOnDec27InKiribati();
    const user = userEvent.setup();
    open(`/projects/${website}`, fakeReads());
    await user.click(day(await calendar(), "Sunday, December 27, 2026"));
    expect(
      await (await page()).findByRole("heading", { name: "Sunday, December 27, 2026" }),
    ).toBeTruthy();
  });

  it("shows this month with today marked", async () => {
    earlyOnDec27InKiribati();
    open("/", fakeReads());
    const grid = await calendar();
    expect((await sidebar()).getByText("December 2026")).toBeTruthy();
    expect(day(grid, "Sunday, December 27, 2026").getAttribute("aria-current")).toBe("date");
    expect(day(grid, "Saturday, December 26, 2026").getAttribute("aria-current")).toBeNull();
  });

  it("opens a day's page when the day is picked", async () => {
    earlyOnDec27InKiribati();
    const user = userEvent.setup();
    open("/", fakeReads());
    await user.click(day(await calendar(), "Tuesday, December 15, 2026"));
    expect(
      await (await page()).findByRole("heading", { name: "Tuesday, December 15, 2026" }),
    ).toBeTruthy();
    expect(day(await calendar(), "Tuesday, December 15, 2026").getAttribute("aria-selected")).toBe(
      "true",
    );
  });

  it("selects the open day and shows its month, then turns the month", async () => {
    earlyOnDec27InKiribati();
    const user = userEvent.setup();
    open("/days/2027-03-05", fakeReads());
    const nav = await sidebar();
    expect(await nav.findByText("March 2027")).toBeTruthy();
    expect(day(await calendar(), "Friday, March 5, 2027").getAttribute("aria-selected")).toBe(
      "true",
    );
    await user.click(nav.getByRole("button", { name: "Next month" }));
    expect(nav.getByText("April 2027")).toBeTruthy();
    await user.click(nav.getByRole("button", { name: "Previous month" }));
    await user.click(nav.getByRole("button", { name: "Previous month" }));
    expect(nav.getByText("February 2027")).toBeTruthy();
  });

  it("shows today's month again after leaving a day page", async () => {
    earlyOnDec27InKiribati();
    const user = userEvent.setup();
    open("/days/2027-03-05", fakeReads());
    const nav = await sidebar();
    await nav.findByText("March 2027");
    await user.click(nav.getByRole("button", { name: "All projects" }));
    await user.click(
      within(await screen.findByRole("menu")).getByRole("menuitem", { name: "All projects" }),
    );
    expect(await nav.findByText("December 2026")).toBeTruthy();
  });

  it("starts the week on the day the browser's locale starts it", async () => {
    earlyOnDec27InKiribati();
    vi.spyOn(navigator, "language", "get").mockReturnValue("de-DE");
    open("/", fakeReads());
    const headers = (await calendar()).getAllByRole("columnheader");
    expect(headers[0]?.getAttribute("aria-label")).toBe("Monday");
  });

  const activeDaysAsked = () => {
    const asked: Array<{ month: string; timeZone: string }> = [];
    const reads = fakeReads({
      ActiveDays: ({ month, timeZone }) => {
        asked.push({ month, timeZone: DateTime.zoneToString(timeZone) });
        return Effect.succeed({
          days: [
            "2026-11-30",
            "2026-12-03",
            "2026-12-15",
            "2026-12-27",
            "2027-01-02",
            "2027-01-20",
          ],
        });
      },
    });
    return { asked, reads };
  };
  const activeDay = (grid: Awaited<ReturnType<typeof calendar>>, name: string) =>
    grid.queryByRole("gridcell", { name, description: "Active day" });

  it("marks the shown month's active days from ActiveDays, asked in the browser's time zone", async () => {
    earlyOnDec27InKiribati();
    const { asked, reads } = activeDaysAsked();
    open("/", reads);
    const grid = await calendar();
    await waitFor(() => expect(activeDay(grid, "Thursday, December 3, 2026")).not.toBeNull());
    expect(asked).toEqual([{ month: "2026-12", timeZone: "Pacific/Kiritimati" }]);
    const today = activeDay(grid, "Sunday, December 27, 2026");
    expect(today).not.toBeNull();
    expect(today?.getAttribute("aria-current")).toBe("date");
    expect(activeDay(grid, "Friday, December 4, 2026")).toBeNull();
    expect(day(grid, "Monday, November 30, 2026")).toBeTruthy();
    expect(activeDay(grid, "Monday, November 30, 2026")).toBeNull();
    expect(day(grid, "Saturday, January 2, 2027")).toBeTruthy();
    expect(activeDay(grid, "Saturday, January 2, 2027")).toBeNull();
  });

  it("marks the selected day when it is active", async () => {
    earlyOnDec27InKiribati();
    open("/days/2026-12-15", activeDaysAsked().reads);
    const grid = await calendar();
    await waitFor(() => expect(activeDay(grid, "Tuesday, December 15, 2026")).not.toBeNull());
    expect(day(grid, "Tuesday, December 15, 2026").getAttribute("aria-selected")).toBe("true");
  });

  it("asks ActiveDays again when the month changes, and marks that month's days", async () => {
    earlyOnDec27InKiribati();
    const user = userEvent.setup();
    const { asked, reads } = activeDaysAsked();
    open("/", reads);
    const nav = await sidebar();
    await waitFor(() => expect(asked).toHaveLength(1));
    await user.click(nav.getByRole("button", { name: "Next month" }));
    const grid = await calendar();
    await waitFor(() => expect(activeDay(grid, "Wednesday, January 20, 2027")).not.toBeNull());
    expect(asked).toEqual([
      { month: "2026-12", timeZone: "Pacific/Kiritimati" },
      { month: "2027-01", timeZone: "Pacific/Kiritimati" },
    ]);
    expect(activeDay(grid, "Saturday, January 2, 2027")).not.toBeNull();
    expect(activeDay(grid, "Thursday, December 31, 2026")).toBeNull();
  });

  it("shows no calendar and no marks in icon mode", async () => {
    earlyOnDec27InKiribati();
    const user = userEvent.setup();
    open("/", activeDaysAsked().reads);
    await waitFor(async () =>
      expect(activeDay(await calendar(), "Thursday, December 3, 2026")).not.toBeNull(),
    );
    await user.click((await page()).getByRole("button", { name: "Toggle Sidebar" }));
    const nav = await sidebar();
    expect(nav.queryByRole("grid")).toBeNull();
    expect(screen.queryByText("Active day")).toBeNull();
  });

  it("shows no Calendar item", async () => {
    earlyOnDec27InKiribati();
    open("/", fakeReads());
    await calendar();
    expect((await sidebar()).queryByRole("link", { name: "Calendar" })).toBeNull();
  });
});

describe("day page", () => {
  it("writes the day out as its heading and breadcrumb", async () => {
    open("/days/2026-12-27", fakeReads());
    expect(
      await (await page()).findByRole("heading", { name: "Sunday, December 27, 2026" }),
    ).toBeTruthy();
    expect(trail(await breadcrumb())).toEqual([
      { text: "Sunday, December 27, 2026", href: null, current: true },
    ]);
  });

  it.each(["2026-13-40", "2026-02-30", "tomorrow"])("says %s is not a valid day", async (param) => {
    const asked = vi.fn(() => Effect.succeed(emptyDay));
    open(`/days/${param}`, fakeReads({ Day: asked }));
    expect(await (await page()).findByRole("heading", { name: "Not a valid day" })).toBeTruthy();
    expect(trail(await breadcrumb())).toEqual([
      { text: "Not a valid day", href: null, current: true },
    ]);
    expect(asked).not.toHaveBeenCalled();
  });

  const browserZone = process.env["TZ"];
  afterEach(() => {
    if (browserZone === undefined) delete process.env["TZ"];
    else process.env["TZ"] = browserZone;
  });
  const inBerlin = () => {
    process.env["TZ"] = "Europe/Berlin";
  };

  const at = (iso: string) => DateTime.makeUnsafe(iso);
  const onWebsite = { projectId: website, projectName: "Website" };
  const onErrands = { projectId: errands, projectName: "Errands" };
  const busyDay = {
    tasksCreated: [
      {
        taskId: venue,
        title: "Book the venue",
        ...onErrands,
        status: "completed",
        at: at("2026-12-27T16:05:00Z"),
      },
      {
        taskId: colours,
        title: "Pick colours",
        ...onWebsite,
        status: "in progress",
        at: at("2026-12-27T14:42:00Z"),
      },
      {
        taskId: triage,
        title: "Triage the inbox",
        ...onWebsite,
        status: "open",
        at: at("2026-12-27T08:15:00Z"),
      },
    ],
    tasksCompleted: [
      {
        taskId: ship,
        title: "Ship v1",
        ...onWebsite,
        status: "open",
        resolution: "done",
        at: at("2026-12-27T17:30:00Z"),
      },
      {
        taskId: venue,
        title: "Book the venue",
        ...onErrands,
        status: "completed",
        resolution: "done",
        at: at("2026-12-27T16:20:00Z"),
      },
    ],
    notesAdded: [
      {
        taskId: mockups,
        title: "Draw mockups",
        ...onWebsite,
        noteId: note1,
        body: "Sketched the **home** page.",
        at: at("2026-12-27T10:00:00Z"),
      },
    ],
  } as const;

  const section = (main: Awaited<ReturnType<typeof page>>, name: string) =>
    within(main.getByRole("region", { name }));
  const headingOf = (region: ReturnType<typeof section>) =>
    region.getByRole("heading", { level: 2 }).textContent;
  const groupsIn = (region: ReturnType<typeof section>) =>
    region.getAllByRole("heading", { level: 3 }).map((heading) => ({
      project: heading.textContent,
      href: heading.querySelector("a")?.getAttribute("href") ?? null,
    }));
  const entriesOf = (region: ReturnType<typeof section>, project: string) =>
    within(region.getByRole("list", { name: project }))
      .getAllByRole("listitem")
      .map((item) => {
        const entry = within(item);
        return {
          task: entry.getByRole("link").textContent,
          href: entry.getByRole("link").getAttribute("href"),
          status: entry.queryByRole("img")?.getAttribute("aria-label") ?? null,
          time: item.querySelector("time")?.textContent?.replace(/\s/g, " ") ?? null,
        };
      });

  it("asks Day for the URL's date in the browser's time zone", async () => {
    inBerlin();
    const asked: Array<{ on: string; timeZone: string }> = [];
    open(
      "/days/2026-12-27",
      fakeReads({
        Day: ({ on, timeZone }) => {
          asked.push({ on, timeZone: DateTime.zoneToString(timeZone) });
          return Effect.succeed(busyDay);
        },
      }),
    );
    await (await page()).findByRole("region", { name: "Created" });
    expect(asked).toEqual([{ on: "2026-12-27", timeZone: "Europe/Berlin" }]);
  });

  it("shows Created, Completed and Notes, each grouped under project links, newest project first", async () => {
    inBerlin();
    open("/days/2026-12-27", fakeReads({ Day: () => Effect.succeed(busyDay) }));
    const main = await page();
    await main.findByRole("region", { name: "Created" });
    expect(
      main.getAllByRole("region").map((region) => region.getAttribute("aria-labelledby")),
    ).toEqual(["created", "completed", "notes"]);
    const created = section(main, "Created");
    expect(headingOf(created)).toBe("Created · 3");
    expect(groupsIn(created)).toEqual([
      { project: "Errands", href: `/projects/${errands}/errands` },
      { project: "Website", href: `/projects/${website}/website` },
    ]);
    expect(entriesOf(created, "Errands")).toEqual([
      {
        task: "Book the venue",
        href: `/tasks/${venue}/book-the-venue`,
        status: "Completed",
        time: "5:05 PM",
      },
    ]);
    expect(entriesOf(created, "Website")).toEqual([
      {
        task: "Pick colours",
        href: `/tasks/${colours}/pick-colours`,
        status: "In progress",
        time: "3:42 PM",
      },
      {
        task: "Triage the inbox",
        href: `/tasks/${triage}/triage-the-inbox`,
        status: "Open",
        time: "9:15 AM",
      },
    ]);
    const completed = section(main, "Completed");
    expect(headingOf(completed)).toBe("Completed · 2");
    expect(groupsIn(completed).map(({ project }) => project)).toEqual(["Website", "Errands"]);
    const notes = section(main, "Notes");
    expect(headingOf(notes)).toBe("Notes · 1");
    expect(entriesOf(notes, "Website")).toEqual([
      {
        task: "Draw mockups",
        href: `/tasks/${mockups}/draw-mockups`,
        status: null,
        time: "11:00 AM",
      },
    ]);
  });

  it("shows a completion's current status, so a reopened task has the open icon", async () => {
    inBerlin();
    open("/days/2026-12-27", fakeReads({ Day: () => Effect.succeed(busyDay) }));
    const completed = within(await (await page()).findByRole("region", { name: "Completed" }));
    expect(entriesOf(completed, "Website")[0]?.status).toBe("Open");
    expect(entriesOf(completed, "Errands")[0]?.status).toBe("Completed");
  });

  it("renders note bodies as Markdown", async () => {
    inBerlin();
    open("/days/2026-12-27", fakeReads({ Day: () => Effect.succeed(busyDay) }));
    const notes = await (await page()).findByRole("region", { name: "Notes" });
    expect(within(notes).getByText("home").tagName).toBe("STRONG");
  });

  it("leaves out empty sections", async () => {
    inBerlin();
    open(
      "/days/2026-12-27",
      fakeReads({ Day: () => Effect.succeed({ ...busyDay, tasksCreated: [], notesAdded: [] }) }),
    );
    const main = await page();
    await main.findByRole("region", { name: "Completed" });
    expect(main.queryByRole("region", { name: "Created" })).toBeNull();
    expect(main.queryByRole("region", { name: "Notes" })).toBeNull();
    expect(main.queryByText("Nothing happened on this day")).toBeNull();
  });

  it("says nothing happened on a day with no entries", async () => {
    open("/days/2026-12-27", fakeReads({ Day: () => Effect.succeed(emptyDay) }));
    const main = await page();
    expect(await main.findByText("Nothing happened on this day")).toBeTruthy();
    expect(main.queryAllByRole("region")).toEqual([]);
  });

  it("shows a skeleton while Day loads", async () => {
    open("/days/2026-12-27", fakeReads({ Day: () => Effect.never }));
    expect(await (await page()).findByLabelText("Loading day")).toBeTruthy();
  });

  it("shows a future day as an empty day, asking Day for it", async () => {
    const asked: Array<string> = [];
    open(
      "/days/2099-06-01",
      fakeReads({
        Day: ({ on }) => {
          asked.push(on);
          return Effect.succeed(emptyDay);
        },
      }),
    );
    expect(await (await page()).findByText("Nothing happened on this day")).toBeTruthy();
    expect(asked).toEqual(["2099-06-01"]);
  });

  it("shows the read error when Day fails", async () => {
    open("/days/2026-12-27", fakeReads({ Day: () => Effect.fail(new Unauthorized()) }));
    expect(await (await page()).findByText("You're signed out.")).toBeTruthy();
  });
});

describe("theme", () => {
  const rootClass = () =>
    ["light", "dark"].filter((mode) => document.documentElement.classList.contains(mode));

  const pickTheme = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    const nav = await sidebar();
    await user.click(nav.getByRole("button", { name: /Signed in/ }));
    await user.click(await screen.findByRole("menuitemradio", { name }));
    await user.keyboard("{Escape}");
  };

  it("follows the system by default", async () => {
    setSystemDark(true);
    open("/", fakeReads());
    await sidebar();
    expect(rootClass()).toEqual(["dark"]);
    setSystemDark(false);
    expect(rootClass()).toEqual(["light"]);
  });

  it("applies and saves each mode picked from the user menu", async () => {
    const user = userEvent.setup();
    setSystemDark(true);
    open("/", fakeReads());

    await pickTheme(user, "Light");
    expect(rootClass()).toEqual(["light"]);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    setSystemDark(true);
    expect(rootClass()).toEqual(["light"]);

    await pickTheme(user, "Dark");
    expect(rootClass()).toEqual(["dark"]);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    await pickTheme(user, "System");
    expect(rootClass()).toEqual(["dark"]);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
    setSystemDark(false);
    expect(rootClass()).toEqual(["light"]);
  });

  it("applies the saved mode on load", async () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    open("/", fakeReads());
    await sidebar();
    expect(rootClass()).toEqual(["dark"]);
    const user = userEvent.setup();
    await user.click((await sidebar()).getByRole("button", { name: /Signed in/ }));
    expect(
      (await screen.findByRole("menuitemradio", { name: "Dark" })).getAttribute("aria-checked"),
    ).toBe("true");
  });
});

describe("project tree", () => {
  it("shows sections, tasks and subtasks with their status icon, expanding and collapsing", async () => {
    const user = userEvent.setup();
    open(`/projects/${website}`, fakeReads());
    expect(await screen.findByRole("heading", { name: "Website" })).toBeTruthy();
    expect(screen.getByRole("tree")).toBeTruthy();

    const triageRow = treeItem("Triage the inbox");
    expect(triageRow).toBeDefined();
    expect(within(triageRow!).getByRole("img", { name: "Open" })).toBeTruthy();

    expect(treeItem("Design")).toBeDefined();
    expect(within(treeItem("Later")!).getByText("No tasks")).toBeTruthy();

    const mockupsRow = treeItem("Draw mockups");
    expect(within(mockupsRow!).getByRole("img", { name: "In progress" })).toBeTruthy();
    expect(treeItem("Pick colours")).toBeUndefined();

    await user.click(mockupsRow!.querySelector("[data-slot=tree-indicator]")!);
    const coloursRow = await waitFor(() => {
      const row = treeItem("Pick colours");
      expect(row).toBeDefined();
      return row!;
    });
    expect(within(coloursRow).getByRole("img", { name: "Open" })).toBeTruthy();

    mockupsRow!.focus();
    await user.keyboard("{ArrowLeft}");
    await waitFor(() => expect(treeItem("Pick colours")).toBeUndefined());
    await user.keyboard("{ArrowRight}");
    await waitFor(() => expect(treeItem("Pick colours")).toBeDefined());

    const designRow = treeItem("Design")!;
    await user.click(designRow.querySelector("[data-slot=tree-indicator]")!);
    await waitFor(() => expect(treeItem("Draw mockups")).toBeUndefined());
  });

  it("shows no status badges", async () => {
    open(`/projects/${website}?show=all`, fakeReads());
    await screen.findByRole("tree");
    expect(document.querySelector("[data-slot=badge]")).toBeNull();
    for (const status of ["open", "in progress", "completed"])
      expect(screen.queryByText(status)).toBeNull();
  });

  it("hides completed tasks by default", async () => {
    open(`/projects/${website}`, fakeReads());
    await screen.findByRole("tree");
    expect(treeItem("Book the venue")).toBeUndefined();
  });

  it("keeps a completed task with an open subtask, struck through", async () => {
    const user = userEvent.setup();
    open(`/projects/${website}`, fakeReads());
    await screen.findByRole("tree");
    const shipRow = treeItem("Ship v1")!;
    expect(within(shipRow).getByRole("img", { name: "Completed" })).toBeTruthy();
    expect(within(shipRow).getByText("Ship v1").classList.contains("line-through")).toBe(true);
    expect(treeItem("Write release notes")).toBeDefined();
    await user.click(shipRow.querySelector("[data-slot=tree-indicator]")!);
    await waitFor(() => expect(treeItem("Write release notes")).toBeUndefined());
  });

  it("shows completed tasks from the view menu, remembering it in the URL", async () => {
    const user = userEvent.setup();
    const history = createMemoryHistory({ initialEntries: [`/projects/${website}`] });
    render(<App reads={fakeReads()} history={history} />);
    await screen.findByRole("tree");

    await user.hover(screen.getByRole("button", { name: "View options" }));
    expect((await screen.findByRole("tooltip")).textContent).toBe("View options");
    await user.click(screen.getByRole("button", { name: "View options" }));
    expect(await choicesIn("Show")).toEqual([
      ["Open tasks", true],
      ["Not started", false],
      ["All tasks", false],
    ]);
    await user.click(screen.getByRole("menuitemradio", { name: "All tasks" }));
    await waitFor(() => expect(treeItem("Book the venue")).toBeDefined());
    expect(history.location.search).toBe("?show=all");

    await user.click(screen.getByRole("menuitemradio", { name: "Open tasks" }));
    await waitFor(() => expect(treeItem("Book the venue")).toBeUndefined());
    expect(history.location.search).toBe("");
  });

  it("shows every task, checked in the view menu, when the URL asks for them", async () => {
    const user = userEvent.setup();
    open(`/projects/${website}?show=all`, fakeReads());
    await screen.findByRole("tree");
    expect(treeItem("Book the venue")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "View options" }));
    expect(await choicesIn("Show")).toContainEqual(["All tasks", true]);
  });

  it.each(["completed=show", "show=everything"])(
    "opens the default view for a link with ?%s",
    async (search) => {
      open(`/projects/${website}?${search}`, fakeReads());
      await screen.findByRole("tree");
      expect(treeItem("Draw mockups")).toBeDefined();
      expect(treeItem("Book the venue")).toBeUndefined();
    },
  );

  it("opens a task from the tree", async () => {
    const user = userEvent.setup();
    const asked: Array<unknown> = [];
    const history = createMemoryHistory({ initialEntries: [`/projects/${website}`] });
    render(
      <App
        reads={fakeReads({
          ProjectOutline: (input) => {
            asked.push(input);
            return fakeReads().ProjectOutline(input);
          },
          TaskContext: (input) => {
            asked.push(input);
            return fakeReads().TaskContext(input);
          },
          TaskActivityLog: () => Effect.succeed({ entries: [], cursor: null }),
        })}
        history={history}
      />,
    );
    await screen.findByRole("tree");
    await user.click((await page()).getByText("Draw mockups"));
    expect(await screen.findByRole("heading", { name: "Draw mockups" })).toBeTruthy();
    expect(history.location.pathname).toBe(`/tasks/${mockups}/draw-mockups`);
    // React Query refetches a stale query when an observer subscribes to it again.
    await waitFor(() =>
      expect(asked).toEqual([{ projectId: website }, { taskId: mockups }, { projectId: website }]),
    );
  });

  const projectAt = (path: string) => {
    const history = createMemoryHistory({ initialEntries: [path] });
    render(<App reads={fakeReads()} history={history} />);
    return history;
  };

  const toggle = async (user: ReturnType<typeof userEvent.setup>, name: string) =>
    user.click(treeItem(name)!.querySelector("[data-slot=tree-indicator]")!);

  it("restores expanded and collapsed tasks when going back from a task", async () => {
    const user = userEvent.setup();
    const history = projectAt(`/projects/${website}`);
    await screen.findByRole("tree");
    await toggle(user, "Draw mockups");
    await waitFor(() => expect(treeItem("Pick colours")).toBeDefined());
    await toggle(user, "Launch");
    await waitFor(() => expect(treeItem("Ship v1")).toBeUndefined());

    await user.click((await page()).getByText("Triage the inbox"));
    await waitFor(() => expect(screen.queryByRole("tree")).toBeNull());
    act(() => history.back());

    await screen.findByRole("tree");
    expect(treeItem("Pick colours")).toBeDefined();
    expect(treeItem("Ship v1")).toBeUndefined();
    expect(treeItem("Draw mockups")).toBeDefined();
  });

  it("starts a new visit with only the sections expanded", async () => {
    const user = userEvent.setup();
    projectAt(`/projects/${website}`);
    await screen.findByRole("tree");
    await toggle(user, "Draw mockups");
    await waitFor(() => expect(treeItem("Pick colours")).toBeDefined());
    await toggle(user, "Launch");
    await waitFor(() => expect(treeItem("Ship v1")).toBeUndefined());

    await user.click((await sidebar()).getByRole("button", { name: "Website" }));
    await user.click(
      await within(await screen.findByRole("menu")).findByRole("menuitem", { name: "Website" }),
    );
    await waitFor(() => expect(treeItem("Ship v1")).toBeDefined());
    expect(treeItem("Pick colours")).toBeUndefined();
  });

  it("keeps expanded tasks when showing all tasks, and going back", async () => {
    const user = userEvent.setup();
    const history = projectAt(`/projects/${website}`);
    await screen.findByRole("tree");
    await toggle(user, "Draw mockups");
    await waitFor(() => expect(treeItem("Pick colours")).toBeDefined());

    await user.click(screen.getByRole("button", { name: "View options" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "All tasks" }));
    await waitFor(() => expect(treeItem("Book the venue")).toBeDefined());
    expect(treeItem("Pick colours")).toBeDefined();

    await user.keyboard("{Escape}");
    await toggle(user, "Draw mockups");
    await waitFor(() => expect(treeItem("Pick colours")).toBeUndefined());
    act(() => history.back());
    await waitFor(() => expect(treeItem("Book the venue")).toBeUndefined());
    expect(treeItem("Pick colours")).toBeDefined();
  });

  it("moves to the project's current address without a new history entry", async () => {
    for (const path of [`/projects/${website}`, `/projects/${website}/old-name`]) {
      const history = createMemoryHistory({ initialEntries: [path] });
      render(<App reads={fakeReads()} history={history} />);
      expect(await screen.findByRole("heading", { name: "Website" })).toBeTruthy();
      await waitFor(() => expect(history.location.pathname).toBe(`/projects/${website}/website`));
      expect(history.length).toBe(1);
      cleanup();
    }
  });

  it("says when a project has nothing in it", async () => {
    open(
      `/projects/${website}`,
      fakeReads({
        ProjectOutline: () =>
          Effect.succeed({
            project: { id: website, name: "Website" },
            sections: [],
            tasks: [],
            labels: [],
            completedLeftOut: 0,
          }),
      }),
    );
    expect(await screen.findByText("No sections or tasks yet")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "View options" })).toBeNull();
  });

  it("says when every task is completed and hidden, with a button that shows them", async () => {
    const user = userEvent.setup();
    const history = createMemoryHistory({ initialEntries: [`/projects/${website}`] });
    render(
      <App
        history={history}
        reads={fakeReads({
          ProjectOutline: () =>
            Effect.succeed({
              project: { id: website, name: "Website" },
              sections: [],
              tasks: [outlineTask(mockups, "Ship mockups", "completed", null, null)],
              labels: [],
              completedLeftOut: 0,
            }),
        })}
      />,
    );
    const empty = (await screen.findByText("All tasks completed")).closest("[data-slot=empty]");
    expect(empty).not.toBeNull();
    expect(screen.queryByRole("treeitem", { name: /Ship mockups/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Show all tasks" }));
    await waitFor(() => expect(treeItem("Ship mockups")).toBeDefined());
    expect(history.location.search).toBe("?show=all");
    expect(screen.queryByText("All tasks completed")).toBeNull();
  });

  it("says when a project doesn't exist", async () => {
    open(
      `/projects/${website}`,
      fakeReads({
        ProjectOutline: ({ projectId }) => Effect.fail(new NoSuchProject({ projectId })),
      }),
    );
    expect(await screen.findByText("This project doesn't exist.")).toBeTruthy();
  });
});

describe("project tree order", () => {
  const looseReady = numbered(1);
  const fonts = numbered(5);
  const outline = {
    project: { id: website, name: "Website" },
    sections: [
      { id: design, name: "Design" },
      { id: launch, name: "Launch" },
    ],
    tasks: [
      numberedTask(1, "Loose ready"),
      numberedTask(2, "Loose started", { status: "in progress" }),
      numberedTask(3, "Draft copy", { sectionId: design, blockedBy: [looseReady] }),
      numberedTask(4, "Sketch logo", { sectionId: design, waitingOn: waitingOnReply }),
      numberedTask(5, "Pick fonts", { sectionId: design, priority: "p1" }),
      numberedTask(6, "Review", { sectionId: design, priority: "untriaged" }),
      numberedTask(7, "Done design", { sectionId: design, status: "completed", priority: "p1" }),
      numberedTask(8, "Book venue", { sectionId: launch }),
      numberedTask(9, "Rehearse", { sectionId: launch, status: "in progress" }),
      numberedTask(10, "Font A", { parentId: fonts, blockedBy: [looseReady] }),
      numberedTask(11, "Font B", { parentId: fonts }),
      numberedTask(12, "Font C", { parentId: fonts, status: "in progress" }),
      numberedTask(13, "Font D", { parentId: fonts, status: "completed" }),
    ],
    labels: [],
    completedLeftOut: 0,
  };
  const reads = fakeReads({ ProjectOutline: () => Effect.succeed(outline) });
  const rows = () =>
    screen
      .getAllByRole("treeitem")
      .map((item) => item.querySelector("[data-slot=tree-label]")?.textContent);

  it("sorts top-level tasks within each section by what can move now, keeping the sections' order", async () => {
    open(`/projects/${website}`, reads);
    await screen.findByRole("tree");
    expect(rows()).toEqual([
      "Loose started",
      "Loose ready",
      "Design",
      "Pick fonts",
      "Review",
      "Sketch logo",
      "Draft copy",
      "Launch",
      "Rehearse",
      "Book venue",
    ]);
  });

  it("sorts subtasks under their parent, and puts shown completed tasks last", async () => {
    const user = userEvent.setup();
    open(`/projects/${website}?show=all`, reads);
    await screen.findByRole("tree");
    await user.click(treeItem("Pick fonts")!.querySelector("[data-slot=tree-indicator]")!);
    await waitFor(() => expect(treeItem("Font A")).toBeDefined());
    expect(rows()).toEqual([
      "Loose started",
      "Loose ready",
      "Design",
      "Pick fonts",
      "Font C",
      "Font B",
      "Font A",
      "Font D",
      "Review",
      "Sketch logo",
      "Draft copy",
      "Done design",
      "Launch",
      "Rehearse",
      "Book venue",
    ]);
  });
});

describe("project tree markers", () => {
  const blocker = numbered(1);
  const reads = fakeReads({
    ProjectOutline: () =>
      Effect.succeed({
        project: { id: website, name: "Website" },
        sections: [],
        tasks: [
          numberedTask(1, "Blocker"),
          numberedTask(2, "Blocked", { blockedBy: [blocker] }),
          numberedTask(3, "Waiting", { waitingOn: waitingOnReply }),
          numberedTask(4, "Blocked and waiting", {
            blockedBy: [blocker],
            waitingOn: waitingOnReply,
          }),
          numberedTask(5, "Forced start", { status: "in progress", blockedBy: [blocker] }),
          numberedTask(6, "Done", {
            status: "completed",
            blockedBy: [blocker],
            waitingOn: waitingOnReply,
          }),
        ],
        labels: [],
        completedLeftOut: 0,
      }),
  });
  const icons = (title: string) =>
    within(treeItem(title)!)
      .queryAllByRole("img")
      .map((icon) => icon.getAttribute("aria-label"));

  it("marks blocked and waiting tasks, showing only the lock for a task that is both", async () => {
    open(`/projects/${website}?show=all`, reads);
    await screen.findByRole("tree");
    expect(icons("Blocker")).toEqual(["Open"]);
    expect(icons("Blocked")).toEqual(["Open", "Blocked"]);
    expect(icons("Waiting")).toEqual(["Open", "Waiting on"]);
    expect(icons("Blocked and waiting")).toEqual(["Open", "Blocked"]);
    expect(icons("Forced start")).toEqual(["In progress", "Blocked"]);
    expect(icons("Done")).toEqual(["Completed"]);
    const lock = within(treeItem("Blocked")!).getByRole("img", { name: "Blocked" });
    expect(lock.getAttribute("class")).toContain("text-muted-foreground");
  });

  it("puts the marker after the title", async () => {
    open(`/projects/${website}`, reads);
    await screen.findByRole("tree");
    const row = within(treeItem("Waiting")!);
    const title = row.getByText("Waiting");
    const hourglass = row.getByRole("img", { name: "Waiting on" });
    expect(
      title.compareDocumentPosition(hourglass) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

describe("tasks not started", () => {
  const readsOf = (
    tasks: ReadonlyArray<(typeof Outline.Type)["tasks"][number]>,
    sections: (typeof Outline.Type)["sections"] = [],
  ) =>
    fakeReads({
      ProjectOutline: () =>
        Effect.succeed({
          project: { id: website, name: "Website" },
          sections,
          tasks,
          labels: [],
          completedLeftOut: 0,
        }),
    });
  const rows = () =>
    screen
      .getAllByRole("treeitem")
      .map((item) => item.querySelector("[data-slot=tree-label]")?.textContent);

  it("shows open tasks, blocked and waiting ones too, and the parents they sit under", async () => {
    const user = userEvent.setup();
    const [blocker, parent, donePart] = [numbered(1), numbered(4), numbered(7)];
    open(
      `/projects/${website}`,
      readsOf([
        numberedTask(1, "Ready"),
        numberedTask(2, "Blocked", { blockedBy: [blocker] }),
        numberedTask(3, "Waiting", { waitingOn: waitingOnReply }),
        numberedTask(4, "Started parent", { status: "in progress" }),
        numberedTask(5, "Open part", { parentId: parent }),
        numberedTask(6, "Started part", { parentId: parent, status: "in progress" }),
        numberedTask(7, "Finished parent", { status: "completed" }),
        numberedTask(8, "Left over", { parentId: donePart }),
        numberedTask(9, "Started alone", { status: "in progress" }),
        numberedTask(10, "Finished alone", { status: "completed" }),
      ]),
    );
    await screen.findByRole("tree");
    await user.click(screen.getByRole("button", { name: "View options" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Not started" }));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(treeItem("Started alone")).toBeUndefined());
    expect(rows()).toEqual([
      "Started parent",
      "Open part",
      "Ready",
      "Waiting",
      "Blocked",
      "Finished parent",
      "Left over",
    ]);
  });

  const nested = [
    numberedTask(1, "Launch plan", { status: "in progress" }),
    numberedTask(2, "Venue", { status: "in progress", parentId: numbered(1) }),
    numberedTask(3, "Call the venue", { parentId: numbered(2) }),
    numberedTask(4, "Write copy"),
    numberedTask(5, "Write the headline", { parentId: numbered(4) }),
  ];
  const toggle = (user: ReturnType<typeof userEvent.setup>, name: string) =>
    user.click(treeItem(name)!.querySelector("[data-slot=tree-indicator]")!);
  const show = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    await user.click(screen.getByRole("button", { name: "View options" }));
    await user.click(await screen.findByRole("menuitemradio", { name }));
    await user.keyboard("{Escape}");
  };

  it("opens with every parent that is only there for a subtask expanded, and no other", async () => {
    const user = userEvent.setup();
    open(`/projects/${website}?show=not-started`, readsOf(nested));
    await screen.findByRole("tree");
    expect(rows()).toEqual(["Launch plan", "Venue", "Call the venue", "Write copy"]);
    await toggle(user, "Venue");
    await waitFor(() => expect(rows()).toEqual(["Launch plan", "Venue", "Write copy"]));
  });

  it("expands those parents when Show changes, keeping what the user expanded", async () => {
    const user = userEvent.setup();
    open(`/projects/${website}`, readsOf(nested));
    await screen.findByRole("tree");
    await toggle(user, "Write copy");
    await waitFor(() =>
      expect(rows()).toEqual(["Launch plan", "Write copy", "Write the headline"]),
    );
    await show(user, "Not started");
    const everyMatch = [
      "Launch plan",
      "Venue",
      "Call the venue",
      "Write copy",
      "Write the headline",
    ];
    await waitFor(() => expect(rows()).toEqual(everyMatch));
  });

  it("keeps a parent the user collapsed when only the sort changes", async () => {
    const user = userEvent.setup();
    open(`/projects/${website}?show=not-started`, readsOf(nested));
    await screen.findByRole("tree");
    await toggle(user, "Launch plan");
    await waitFor(() => expect(rows()).toEqual(["Launch plan", "Write copy"]));
    await show(user, "Created: oldest first");
    await (await page()).findByRole("link", { name: "Call the venue" });
    await show(user, "What can move now");
    await screen.findByRole("tree");
    expect(rows()).toEqual(["Launch plan", "Write copy"]);
  });

  it.each([
    ["Open tasks", "", { status: "completed" }],
    ["Not started", "?show=not-started", { status: "in progress" }],
  ] as const)(
    "tells a section whose tasks %s hides from one without tasks",
    async (_, search, hidden) => {
      open(
        `/projects/${website}${search}`,
        readsOf(
          [numberedTask(1, "Ready"), numberedTask(2, "Hidden", { ...hidden, sectionId: design })],
          [
            { id: design, name: "Design" },
            { id: later, name: "Later" },
          ],
        ),
      );
      await screen.findByRole("tree");
      expect(within(treeItem("Design")!).getByText("No tasks shown")).toBeTruthy();
      expect(within(treeItem("Later")!).getByText("No tasks")).toBeTruthy();
    },
  );

  it("says when no task is left to start, with a button that shows open tasks", async () => {
    const user = userEvent.setup();
    const history = createMemoryHistory({
      initialEntries: [`/projects/${website}?show=not-started`],
    });
    render(
      <App
        history={history}
        reads={readsOf(
          [
            numberedTask(1, "Started", { status: "in progress", sectionId: design }),
            numberedTask(2, "Finished", { status: "completed" }),
          ],
          [{ id: design, name: "Design" }],
        )}
      />,
    );
    expect(await screen.findByText("No tasks left to start")).toBeTruthy();
    expect(screen.queryByRole("tree")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Show open tasks" }));
    await waitFor(() => expect(treeItem("Started")).toBeDefined());
    expect(history.location.search).toBe("");
    expect(screen.queryByText("No tasks left to start")).toBeNull();
  });
});

describe("tasks by creation date", () => {
  const now = Date.parse("2026-06-10T12:00:00.000Z");
  const createdOn = (day: string) => DateTime.makeUnsafe(`${day}T12:00:00.000Z`);
  const browserZone = process.env["TZ"];
  beforeEach(() => {
    process.env["TZ"] = "Europe/Berlin";
    vi.useFakeTimers({ toFake: ["Date"], now });
  });
  afterEach(() => {
    if (browserZone === undefined) delete process.env["TZ"];
    else process.env["TZ"] = browserZone;
  });
  const [plan, logo] = [numbered(1), numbered(3)];
  const outline: typeof Outline.Type = {
    project: { id: website, name: "Website" },
    sections: [
      { id: design, name: "Design" },
      { id: launch, name: "Launch" },
    ],
    tasks: [
      numberedTask(1, "Plan the launch", {
        sectionId: launch,
        status: "in progress",
        createdAt: createdOn("2026-03-12"),
      }),
      numberedTask(2, "Old venue", {
        sectionId: launch,
        status: "completed",
        createdAt: createdOn("2026-03-13"),
      }),
      numberedTask(3, "Sketch a logo", {
        sectionId: design,
        priority: "p3",
        createdAt: createdOn("2026-04-10"),
      }),
      numberedTask(4, "Invite guests", {
        parentId: plan,
        sectionId: launch,
        blockedBy: [logo],
        createdAt: createdOn("2026-05-01"),
      }),
      numberedTask(5, "Loose end", {
        priority: "p1",
        waitingOn: waitingOnReply,
        createdAt: null,
      }),
    ],
    labels: [],
    completedLeftOut: 0,
  };
  const readsOf = (changes: Partial<typeof Outline.Type> = {}) =>
    fakeReads({ ProjectOutline: () => Effect.succeed({ ...outline, ...changes }) });
  const at = (search: string, reads = readsOf()) => {
    const history = createMemoryHistory({ initialEntries: [`/projects/${website}${search}`] });
    render(<App reads={reads} history={history} />);
    return history;
  };
  const daysShown = async () => {
    const main = await page();
    const headings = await main.findAllByRole("heading", { level: 2 });
    return headings.map((heading) => {
      const [date, age] = (heading.textContent ?? "").split(" · ");
      const list = main
        .queryAllByRole("list")
        .find((candidate) => candidate.getAttribute("aria-labelledby") === heading.id);
      return {
        date,
        age,
        tasks:
          list === undefined
            ? []
            : within(list)
                .getAllByRole("link")
                .map((link) => link.textContent),
      };
    });
  };
  const datesAndTasks = async () => (await daysShown()).map(({ date, tasks }) => [date, tasks]);
  const titlesShown = async () => (await daysShown()).flatMap(({ tasks }) => tasks);
  const rowOf = async (title: string) =>
    within(
      found(
        (await (await page()).findByRole("link", { name: title })).closest("li"),
        `list item for ${title}`,
      ),
    );
  const pick = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    await user.click(screen.getByRole("button", { name: "View options" }));
    await user.click(await screen.findByRole("menuitemradio", { name }));
    await user.keyboard("{Escape}");
  };

  it("offers the sorts in the view menu, saying that the created ones group tasks by day", async () => {
    const user = userEvent.setup();
    at("");
    await screen.findByRole("tree");
    await user.click(screen.getByRole("button", { name: "View options" }));
    expect(await choicesIn("Sort")).toEqual([
      ["What can move now", true],
      ["Created: oldest first", false],
      ["Created: newest first", false],
    ]);
    expect(
      screen.getByRole("group", {
        name: "Sort",
        description: "The created sorts group tasks by day.",
      }),
    ).toBeTruthy();
  });

  it("groups tasks by the day they were created, in both created sorts", async () => {
    const user = userEvent.setup();
    const tasks = [
      numberedTask(1, "Plan", { sectionId: launch, createdAt: createdOn("2026-03-12") }),
      numberedTask(2, "Sketch", { sectionId: design, createdAt: createdOn("2026-03-12") }),
      numberedTask(3, "Invite", { parentId: plan, createdAt: createdOn("2026-05-01") }),
    ];
    at("?sort=oldest", readsOf({ tasks }));
    expect(await datesAndTasks()).toEqual([
      ["Thursday, March 12, 2026", ["Plan", "Sketch"]],
      ["Friday, May 1, 2026", ["Invite"]],
    ]);
    await pick(user, "Created: newest first");
    await waitFor(async () =>
      expect(await datesAndTasks()).toEqual([
        ["Friday, May 1, 2026", ["Invite"]],
        ["Thursday, March 12, 2026", ["Sketch", "Plan"]],
      ]),
    );
  });

  it("puts tasks with an unknown date under their own heading, in their place", async () => {
    const user = userEvent.setup();
    const tasks = [
      numberedTask(1, "First", { createdAt: createdOn("2026-03-12") }),
      numberedTask(2, "Unknown one", { createdAt: null }),
      numberedTask(3, "Unknown two", { createdAt: null }),
      numberedTask(4, "Last", { createdAt: createdOn("2026-05-01") }),
    ];
    at("?sort=oldest", readsOf({ tasks }));
    const oldestFirst = [
      ["Thursday, March 12, 2026", ["First"]],
      ["Date not known yet", ["Unknown one", "Unknown two"]],
      ["Friday, May 1, 2026", ["Last"]],
    ];
    expect(await datesAndTasks()).toEqual(oldestFirst);
    await pick(user, "Created: newest first");
    await waitFor(async () =>
      expect(await datesAndTasks()).toEqual([
        ["Friday, May 1, 2026", ["Last"]],
        ["Date not known yet", ["Unknown two", "Unknown one"]],
        ["Thursday, March 12, 2026", ["First"]],
      ]),
    );
  });

  it("keeps a day whole when an unknown date falls among its tasks", async () => {
    const tasks = [
      numberedTask(1, "Morning", { createdAt: createdOn("2026-03-12") }),
      numberedTask(2, "Unknown one", { createdAt: null }),
      numberedTask(3, "Evening", { createdAt: createdOn("2026-03-12") }),
      numberedTask(4, "Unknown two", { createdAt: null }),
      numberedTask(5, "Next day", { createdAt: createdOn("2026-03-13") }),
    ];
    at("?sort=oldest", readsOf({ tasks }));
    expect(await datesAndTasks()).toEqual([
      ["Thursday, March 12, 2026", ["Morning", "Evening"]],
      ["Date not known yet", ["Unknown one", "Unknown two"]],
      ["Friday, March 13, 2026", ["Next day"]],
    ]);
  });

  it.each([
    ["Pacific/Kiritimati", [["Thursday, March 12, 2026", ["Before", "After"]]]],
    [
      "Europe/Berlin",
      [
        ["Wednesday, March 11, 2026", ["Before"]],
        ["Thursday, March 12, 2026", ["After"]],
      ],
    ],
    ["America/New_York", [["Wednesday, March 11, 2026", ["Before", "After"]]]],
  ])("starts a new day at midnight in the browser's time zone, in %s", async (zone, expected) => {
    process.env["TZ"] = zone;
    const tasks = [
      numberedTask(1, "Before", { createdAt: DateTime.makeUnsafe("2026-03-11T22:59:00.000Z") }),
      numberedTask(2, "After", { createdAt: DateTime.makeUnsafe("2026-03-11T23:01:00.000Z") }),
    ];
    at("?sort=oldest", readsOf({ tasks }));
    expect(await datesAndTasks()).toEqual(expected);
  });

  it("says how many calendar days ago each day was, in larger units for older days", async () => {
    vi.setSystemTime(Date.parse("2026-06-09T22:30:00.000Z"));
    const days = [
      "2025-04-01",
      "2026-04-10",
      "2026-05-11",
      "2026-05-12",
      "2026-05-30",
      "2026-06-08",
      "2026-06-09",
      "2026-06-10",
    ];
    const tasks = days.map((day, index) =>
      numberedTask(index + 1, day, {
        createdAt: DateTime.makeUnsafe(
          new Date(`${day}T${day === "2026-06-10" ? "00:10" : "23:50"}:00`),
        ),
      }),
    );
    at("?sort=oldest", readsOf({ tasks: [...tasks, numberedTask(9, "Unknown")] }));
    expect((await daysShown()).map(({ age }) => age)).toEqual([
      "1 year ago",
      "2 months ago",
      "1 month ago",
      "29 days ago",
      "11 days ago",
      "2 days ago",
      "yesterday",
      "today",
      undefined,
    ]);
  });

  it("has no heading for a day whose tasks the Show choice hides", async () => {
    const user = userEvent.setup();
    at("?sort=oldest");
    const dates = async () => (await daysShown()).map(({ date }) => date);
    const shownWhenOpen = [
      "Thursday, March 12, 2026",
      "Friday, April 10, 2026",
      "Friday, May 1, 2026",
      "Date not known yet",
    ];
    expect(await dates()).toEqual(shownWhenOpen);
    await pick(user, "All tasks");
    await waitFor(async () =>
      expect(await dates()).toEqual(shownWhenOpen.toSpliced(1, 0, "Friday, March 13, 2026")),
    );
    await pick(user, "Not started");
    await waitFor(async () => expect(await dates()).toEqual(shownWhenOpen.slice(1)));
  });

  const expandedDays = async () => {
    const headings = await (await page()).findAllByRole("heading", { level: 2 });
    return headings.map((heading) => [
      (heading.textContent ?? "").split(" · ")[0],
      within(heading).getByRole("button").getAttribute("aria-expanded") === "true",
    ]);
  };

  const dayToggle = async (name: RegExp) =>
    within(await (await page()).findByRole("heading", { level: 2, name })).getByRole("button");

  it("starts with every day expanded, and collapses and expands one from its heading", async () => {
    const user = userEvent.setup();
    at("?sort=oldest");
    const toggle = await dayToggle(/April 10, 2026/);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const everyTitle = ["Plan the launch", "Sketch a logo", "Invite guests", "Loose end"];
    expect(await titlesShown()).toEqual(everyTitle);

    await user.click(toggle);
    await waitFor(async () => expect(await titlesShown()).toEqual(everyTitle.toSpliced(1, 1)));
    expect((await dayToggle(/April 10, 2026/)).getAttribute("aria-expanded")).toBe("false");

    (await dayToggle(/April 10, 2026/)).focus();
    await user.keyboard("{Enter}");
    await waitFor(async () => expect(await titlesShown()).toEqual(everyTitle));
  });

  it("remembers a collapsed day when going back from a task, and across Show and the sorts", async () => {
    const user = userEvent.setup();
    const history = at("?sort=oldest");
    const flags = async () => (await expandedDays()).map(([, expanded]) => expanded);
    await user.click(await dayToggle(/April 10, 2026/));
    await waitFor(async () => expect(await flags()).toEqual([true, false, true, true]));
    expect(history.length).toBe(1);

    await user.click((await rowOf("Invite guests")).getByRole("link"));
    await waitFor(() => expect(history.location.pathname).toContain("/tasks/"));
    act(() => history.back());
    await waitFor(async () => expect(await flags()).toEqual([true, false, true, true]));

    await pick(user, "All tasks");
    await waitFor(async () => expect(await flags()).toEqual([true, true, false, true, true]));
    await pick(user, "What can move now");
    await screen.findByRole("tree");
    await pick(user, "Created: newest first");
    await waitFor(async () => expect(await flags()).toEqual([true, true, false, true, true]));
  });

  it("keeps unknown dates collapsed when Show reveals or hides the day before them", async () => {
    const user = userEvent.setup();
    const tasks = [
      numberedTask(1, "Finished", { status: "completed", createdAt: createdOn("2026-03-12") }),
      numberedTask(2, "Unknown", { createdAt: null }),
      numberedTask(3, "Last", { createdAt: createdOn("2026-05-01") }),
    ];
    at("?sort=oldest", readsOf({ tasks }));
    await user.click(await dayToggle(/Date not known yet/));
    const whenHidden = [
      ["Date not known yet", false],
      ["Friday, May 1, 2026", true],
    ];
    await waitFor(async () => expect(await expandedDays()).toEqual(whenHidden));
    await pick(user, "All tasks");
    await waitFor(async () =>
      expect(await expandedDays()).toEqual([["Thursday, March 12, 2026", true], ...whenHidden]),
    );
    await pick(user, "Open tasks");
    await waitFor(async () => expect(await expandedDays()).toEqual(whenHidden));
  });

  it("shows unknown dates under one heading when Show hides the day between them", async () => {
    const user = userEvent.setup();
    const tasks = [
      numberedTask(1, "Unknown one", { createdAt: null }),
      numberedTask(2, "Finished", { status: "completed", createdAt: createdOn("2026-03-12") }),
      numberedTask(3, "Unknown two", { createdAt: null }),
    ];
    at("?sort=oldest", readsOf({ tasks }));
    expect(await datesAndTasks()).toEqual([["Date not known yet", ["Unknown one", "Unknown two"]]]);
    await user.click(await dayToggle(/Date not known yet/));
    await waitFor(async () =>
      expect(await expandedDays()).toEqual([["Date not known yet", false]]),
    );
    await pick(user, "All tasks");
    await waitFor(async () =>
      expect(await expandedDays()).toEqual([
        ["Date not known yet", false],
        ["Thursday, March 12, 2026", true],
        ["Date not known yet", false],
      ]),
    );
  });

  it("turns today into yesterday on a page left open past midnight", async () => {
    vi.useFakeTimers({
      toFake: ["Date", "setInterval", "clearInterval"],
      now: new Date(2026, 5, 10, 23, 59, 50),
    });
    const createdAt = DateTime.makeUnsafe(new Date(2026, 5, 10, 12));
    at("?sort=oldest", readsOf({ tasks: [numberedTask(1, "Fresh", { createdAt })] }));
    const ages = async () => (await daysShown()).map(({ age }) => age);
    expect(await ages()).toEqual(["today"]);
    act(() => vi.advanceTimersByTime(30_000));
    expect(await ages()).toEqual(["yesterday"]);
  });

  it("lists tasks and subtasks across sections, oldest or newest first, remembering it in the URL", async () => {
    const user = userEvent.setup();
    const history = at("");
    await screen.findByRole("tree");
    await pick(user, "Created: oldest first");
    const oldestFirst = ["Plan the launch", "Sketch a logo", "Invite guests", "Loose end"];
    expect(await titlesShown()).toEqual(oldestFirst);
    expect(screen.queryByRole("tree")).toBeNull();
    expect(history.location.search).toBe("?sort=oldest");

    await pick(user, "Created: newest first");
    await waitFor(() => expect(history.location.search).toBe("?sort=newest"));
    expect(await titlesShown()).toEqual(oldestFirst.toReversed());

    await pick(user, "What can move now");
    expect(await screen.findByRole("tree")).toBeTruthy();
    expect(history.location.search).toBe("");
  });

  it("keeps the sort when Show changes, and Show when the sort changes", async () => {
    const user = userEvent.setup();
    const history = at("?sort=newest");
    await daysShown();
    await pick(user, "All tasks");
    await waitFor(() => expect(history.location.search).toBe("?sort=newest&show=all"));
    expect(await titlesShown()).toContain("Old venue");
    await pick(user, "Not started");
    await waitFor(() => expect(history.location.search).toBe("?sort=newest&show=not-started"));
    expect(await titlesShown()).toEqual(["Loose end", "Invite guests", "Sketch a logo"]);
    await pick(user, "What can move now");
    await screen.findByRole("tree");
    expect(history.location.search).toBe("?show=not-started");
  });

  it("shows each task's status, section, parent, and marker, with no date", async () => {
    at("?sort=oldest");
    const guests = await rowOf("Invite guests");
    expect(guests.getAllByRole("img").map((icon) => icon.getAttribute("aria-label"))).toEqual([
      "Open",
      "Blocked",
    ]);
    expect(guests.getByText("Launch")).toBeTruthy();
    expect(guests.getByText("Subtask of Plan the launch")).toBeTruthy();
    expect(guests.queryByRole("button")).toBeNull();
    expect(guests.queryByRole("time")).toBeNull();
    expect(guests.getByRole("link").getAttribute("href")).toBe(
      `/tasks/${numbered(4)}/invite-guests`,
    );

    const sketch = await rowOf("Sketch a logo");
    expect(sketch.getByText("Design")).toBeTruthy();
    expect(sketch.queryByText(/Subtask of/)).toBeNull();
  });

  it("leaves out what a task doesn't have", async () => {
    at("?sort=oldest");
    const loose = await rowOf("Loose end");
    expect(loose.getByRole("img", { name: "Waiting on" })).toBeTruthy();
    expect(loose.queryByText(/Design|Launch|Subtask of/)).toBeNull();
  });

  it("has no day headings in the default sort", async () => {
    at("?show=all");
    await screen.findByRole("tree");
    expect((await page()).queryAllByRole("heading", { level: 2 })).toEqual([]);
  });

  it("names the choices that aren't the default, and resets them", async () => {
    const user = userEvent.setup();
    const history = at("");
    await screen.findByRole("tree");
    expect(screen.queryByRole("list", { name: "Active view options" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull();

    const active = () =>
      within(screen.getByRole("list", { name: "Active view options" }))
        .getAllByRole("listitem")
        .map((item) => item.textContent);
    await pick(user, "Not started");
    await waitFor(() => expect(active()).toEqual(["Not started"]));
    await pick(user, "Created: oldest first");
    await waitFor(() => expect(active()).toEqual(["Created: oldest first", "Not started"]));

    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(await screen.findByRole("tree")).toBeTruthy();
    expect(history.location.search).toBe("");
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull();
  });

  it("keeps expanded tasks across a created sort and a reset", async () => {
    const user = userEvent.setup();
    at("");
    await screen.findByRole("tree");
    await user.click(treeItem("Plan the launch")!.querySelector("[data-slot=tree-indicator]")!);
    await waitFor(() => expect(treeItem("Invite guests")).toBeDefined());
    await pick(user, "Created: oldest first");
    await daysShown();
    await user.click(screen.getByRole("button", { name: "Reset" }));
    await screen.findByRole("tree");
    expect(treeItem("Invite guests")).toBeDefined();
  });

  it("returns to the same list when going back from a task", async () => {
    const user = userEvent.setup();
    const history = at("?sort=newest&show=not-started");
    await user.click((await rowOf("Sketch a logo")).getByRole("link"));
    await waitFor(() => expect(history.location.pathname).toContain("/tasks/"));
    act(() => history.back());
    expect(await titlesShown()).toEqual(["Loose end", "Invite guests", "Sketch a logo"]);
  });

  it("keeps the sidebar's order", async () => {
    at("?sort=newest&show=not-started");
    await daysShown();
    const list = within(await (await sidebar()).findByRole("list", { name: "Tasks" }));
    expect(list.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Plan the launch",
      "Sketch a logo",
      "Loose end",
    ]);
  });

  it("says when every task is completed, even in a project with sections", async () => {
    const user = userEvent.setup();
    const history = at(
      "?sort=oldest",
      readsOf({ tasks: [numberedTask(1, "Old venue", { status: "completed" })] }),
    );
    expect(await screen.findByText("All tasks completed")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Show all tasks" }));
    expect(await titlesShown()).toEqual(["Old venue"]);
    expect(history.location.search).toBe("?sort=oldest&show=all");
  });

  it("says when a project with sections has no tasks", async () => {
    at("?sort=oldest", readsOf({ tasks: [] }));
    expect(await (await page()).findByText("No tasks")).toBeTruthy();
    expect(screen.queryByText("All tasks completed")).toBeNull();
  });
});

describe("task page labels", () => {
  const bug: Label = {
    labelId: LabelId.make("6f0d8f0e-3a55-4a0e-8f0b-0c5a1f6f7a01"),
    name: "Bug",
    description: "Something works wrongly",
    colour: "red",
    group: null,
    retired: false,
  };
  const old: Label = {
    labelId: LabelId.make("6f0d8f0e-3a55-4a0e-8f0b-0c5a1f6f7a02"),
    name: "Old",
    description: "Used before the redesign",
    colour: "grey",
    group: null,
    retired: true,
  };
  const withLabels = (labels: ReadonlyArray<Label>) => {
    const context = mockupsContext("", []);
    return fakeReads({
      TaskContext: () => Effect.succeed({ ...context, task: { ...context.task, labels } }),
    });
  };

  it("lists the task's labels in its header, in the task's order", async () => {
    open(`/tasks/${mockups}`, withLabels([old, bug]));
    const title = await screen.findByRole("heading", { name: "Draw mockups" });
    const header = within(found(title.closest("header"), "header"));
    expect(
      within(header.getByRole("list", { name: "Labels" }))
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Old", "Bug"]);
  });

  it("shows no labels for the tasks listed in Details", async () => {
    const context = mockupsContext("", []);
    open(
      `/tasks/${mockups}`,
      fakeReads({
        TaskContext: () =>
          Effect.succeed({
            ...context,
            siblings: [
              {
                taskId: colours,
                title: "Pick colours",
                status: "open",
                priority: "p2",
                sectionId: design,
                parentId: null,
                labels: ["Bug"],
              },
            ],
          }),
      }),
    );
    const details = within(await screen.findByRole("complementary", { name: "Details" }));
    expect(details.getByText("Pick colours")).toBeTruthy();
    expect(details.queryByText("Bug")).toBeNull();
  });

  it("has no Labels list when the task has none", async () => {
    open(`/tasks/${mockups}`, withLabels([]));
    await screen.findByRole("heading", { name: "Draw mockups" });
    expect(screen.queryByRole("list", { name: "Labels" })).toBeNull();
  });

  it.each<
    [string, (user: ReturnType<typeof userEvent.setup>, label: HTMLElement) => Promise<void>]
  >([
    ["hovering over", (user, label) => user.hover(label)],
    [
      "focusing",
      async (user, label) => {
        while (document.activeElement !== label) await user.tab();
      },
    ],
    ["tapping", (user, label) => user.pointer({ keys: "[TouchA]", target: label })],
  ])("shows a label's description by %s it", async (_, reach) => {
    const user = userEvent.setup();
    open(`/tasks/${mockups}`, withLabels([bug]));
    await reach(user, await screen.findByRole("button", { name: "Bug" }));
    expect((await screen.findByRole("tooltip")).textContent).toBe("Something works wrongly");
  });

  it("says in the description when a label is retired", async () => {
    const user = userEvent.setup();
    open(`/tasks/${mockups}`, withLabels([old]));
    await user.hover(await screen.findByRole("button", { name: "Old" }));
    expect((await screen.findByRole("tooltip")).textContent).toBe(
      "Used before the redesign (retired)",
    );
  });
});

describe("project labels", () => {
  type OutlineLabel = (typeof Outline.Type)["labels"][number];
  const labelId = (n: number) =>
    LabelId.make(`00000000-0000-4000-9000-${String(n).padStart(12, "0")}`);
  const label = (n: number, name: string, details: Partial<OutlineLabel> = {}): OutlineLabel => ({
    id: labelId(n),
    name,
    description: `About ${name}`,
    colour: "blue",
    group: null,
    retired: false,
    ...details,
  });
  const bug = label(1, "Bug", { description: "Something works wrongly", colour: "red" });
  const ready = label(2, "Ready");
  const old = label(3, "Old", { description: "Used before the redesign", retired: true });
  const at = (
    search: string,
    tasks: ReadonlyArray<(typeof Outline.Type)["tasks"][number]>,
    {
      labels = [bug, ready, old],
      sections = [],
    }: Partial<Pick<typeof Outline.Type, "labels" | "sections">> = {},
  ) => {
    const history = createMemoryHistory({ initialEntries: [`/projects/${website}${search}`] });
    render(
      <App
        history={history}
        reads={fakeReads({
          ProjectOutline: () =>
            Effect.succeed({
              project: { id: website, name: "Website" },
              sections,
              tasks,
              labels,
              completedLeftOut: 0,
            }),
          TaskContext: () => Effect.succeed(mockupsContext("", [])),
        })}
      />,
    );
    return history;
  };
  const rowOf = async (title: string) => {
    const text = await (await page()).findByText(title);
    return found(text.closest<HTMLElement>("li, [role=treeitem]"), `row for ${title}`);
  };
  const everySort = ["", "?sort=oldest", "?sort=newest"];

  it.each(everySort)("shows each task's labels in its row, with %j", async (search) => {
    at(search, [
      numberedTask(1, "Fix login", { labels: ["Ready", "Bug"] }),
      numberedTask(2, "Plain task"),
    ]);
    const list = within(await rowOf("Fix login")).getByRole("list", { name: "Labels" });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Ready", "Bug"]);
    expect(within(await rowOf("Plain task")).queryByRole("list", { name: "Labels" })).toBeNull();
  });

  it.each(everySort)(
    "shows a label's description on hover only, and opens the task from it, with %j",
    async (search) => {
      const user = userEvent.setup();
      const history = at(search, [
        { ...outlineTask(mockups, "Fix login", "open", null, null), labels: ["Old"] },
      ]);
      const name = within(await rowOf("Fix login")).getByText("Old");
      for (let step = 0; step < 40; step += 1) {
        await user.tab();
        expect(document.activeElement?.textContent).not.toBe("Old");
      }
      await user.hover(name);
      expect((await screen.findByRole("tooltip")).textContent).toBe(
        "Used before the redesign (retired)",
      );
      await user.click(name);
      await waitFor(() => expect(history.location.pathname).toContain(`/tasks/${mockups}`));
    },
  );

  it("names a row by its task, and describes it by its labels", async () => {
    const task = numberedTask(1, "Fix login", { labels: ["Ready", "Bug"] });
    at("", [{ ...task, waitingOn: waitingOnReply }]);
    expect(
      await screen.findByRole("treeitem", {
        name: "Open Fix login Waiting on",
        description: "Ready Bug",
      }),
    ).toBeTruthy();
    cleanup();
    at("?sort=oldest", [task]);
    expect(
      await (
        await page()
      ).findByRole("link", {
        name: "Fix login",
        description: "Ready Bug",
      }),
    ).toBeTruthy();
  });

  it("leaves labels out of the sidebar", async () => {
    at("", [numberedTask(1, "Fix login", { labels: ["Ready"] })]);
    await rowOf("Fix login");
    const nav = await sidebar();
    expect(await nav.findByText("Fix login")).toBeTruthy();
    expect(nav.queryByText("Ready")).toBeNull();
  });

  const openOptions = async (user: ReturnType<typeof userEvent.setup>) =>
    user.click(await screen.findByRole("button", { name: "View options" }));
  const pick = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    await openOptions(user);
    await user.click(await screen.findByRole("menuitemradio", { name }));
    await user.keyboard("{Escape}");
  };
  const active = () =>
    within(screen.getByRole("list", { name: "Active view options" }))
      .getAllByRole("listitem")
      .map((item) => item.textContent);
  const titlesShown = () => {
    const main = within(screen.getByRole("main"));
    return ["Bug one", "Bug two", "Bug done", "Ready one", "Plain"].filter(
      (title) => main.queryByText(title) !== null,
    );
  };
  const mixed = [
    numberedTask(1, "Bug one", { labels: ["Bug"] }),
    numberedTask(2, "Bug two", { labels: ["Ready", "Bug"], status: "in progress" }),
    numberedTask(3, "Bug done", { labels: ["Bug"], status: "completed" }),
    numberedTask(4, "Ready one", { labels: ["Ready"] }),
    numberedTask(5, "Plain"),
  ];

  it("offers any label, the project's labels in their order, and no labels", async () => {
    const user = userEvent.setup();
    at("", mixed);
    await openOptions(user);
    expect(await choicesIn("Label")).toEqual([
      ["Any label", true],
      ["Bug", false],
      ["Ready", false],
      ["No labels", false],
    ]);
  });

  it.each(everySort)("shows only the tasks with the picked label, with %j", async (search) => {
    const user = userEvent.setup();
    at(search, mixed);
    await pick(user, "Bug");
    await waitFor(() => expect(titlesShown()).toEqual(["Bug one", "Bug two"]));
    await pick(user, "No labels");
    await waitFor(() => expect(titlesShown()).toEqual(["Plain"]));
    await pick(user, "Any label");
    await waitFor(() =>
      expect(titlesShown()).toEqual(["Bug one", "Bug two", "Ready one", "Plain"]),
    );
  });

  it("keeps the label in the URL by its id, names it in the active choices, and resets it", async () => {
    const user = userEvent.setup();
    const history = at("", mixed);
    await pick(user, "Bug");
    await waitFor(() =>
      expect(history.location.search).toBe("?label=00000000-0000-4000-9000-000000000001"),
    );
    expect(active()).toEqual(["Bug"]);
    await pick(user, "No labels");
    await waitFor(() => expect(history.location.search).toBe("?label=none"));
    expect(active()).toEqual(["No labels"]);
    await pick(user, "All tasks");
    await waitFor(() => expect(history.location.search).toBe("?show=all&label=none"));
    expect(active()).toEqual(["All tasks", "No labels"]);
    await user.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(history.location.search).toBe(""));
    expect(titlesShown()).toEqual(["Bug one", "Bug two", "Ready one", "Plain"]);
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull();
  });

  it("leaves Any label out of the URL", async () => {
    const user = userEvent.setup();
    const history = at("?label=none", mixed);
    await pick(user, "Any label");
    await waitFor(() => expect(history.location.search).toBe(""));
  });

  it("offers a retired label, marked retired, while a task still has it, even a completed one", async () => {
    const user = userEvent.setup();
    const history = at("", [
      ...mixed,
      numberedTask(6, "Past", { labels: ["Old"], status: "completed" }),
    ]);
    await openOptions(user);
    expect(await choicesIn("Label")).toEqual([
      ["Any label", true],
      ["Bug", false],
      ["Ready", false],
      ["Old (retired)", false],
      ["No labels", false],
    ]);
    await user.click(screen.getByRole("menuitemradio", { name: "Old (retired)" }));
    await waitFor(() =>
      expect(history.location.search).toBe("?label=00000000-0000-4000-9000-000000000003"),
    );
    expect(active()).toEqual(["Old"]);
  });

  it.each([
    ["the project's only label is retired and unused", [old]],
    ["the project has no labels", []],
  ])("leaves the Label choices out when %s", async (_, labels) => {
    const user = userEvent.setup();
    at("?label=none", [numberedTask(5, "Plain")], { labels });
    await openOptions(user);
    await screen.findByRole("group", { name: "Show" });
    expect(screen.queryByRole("group", { name: "Label" })).toBeNull();
    expect(screen.queryByRole("list", { name: "Active view options" })).toBeNull();
    expect(titlesShown()).toEqual(["Plain"]);
  });

  it.each([
    ["isn't a label's id", "bug"],
    ["is no label of the project", "00000000-0000-4000-9000-000000000009"],
    ["is a retired label no task has", "00000000-0000-4000-9000-000000000003"],
  ])("counts a label in the URL that %s as any label", async (_, id) => {
    const user = userEvent.setup();
    at(`?label=${id}`, mixed);
    await openOptions(user);
    expect(await choicesIn("Label")).toContainEqual(["Any label", true]);
    expect(screen.queryByRole("list", { name: "Active view options" })).toBeNull();
    expect(titlesShown()).toEqual(["Bug one", "Bug two", "Ready one", "Plain"]);
  });

  it.each([
    ["shows every task", "a retired label", old, ["Bug one", "Plain"], null],
    ["says no task matches", "a label", ready, [], "No matching tasks"],
  ])("%s when %s picked in the URL loses its last task", async (_, __, picked, titles, message) => {
    const labelled = { taskLabels: [picked.name] };
    render(
      <App
        history={createMemoryHistory({
          initialEntries: [`/projects/${website}?label=${picked.id}`],
        })}
        reads={fakeReads({
          ProjectOutline: () =>
            Effect.sync(() => ({
              project: { id: website, name: "Website" },
              sections: [],
              tasks: [
                numberedTask(1, "Bug one", { labels: labelled.taskLabels }),
                numberedTask(5, "Plain"),
              ],
              labels: [bug, ready, old],
              completedLeftOut: 0,
            })),
        })}
      />,
    );
    await screen.findByRole("tree");
    expect(titlesShown()).toEqual(["Bug one"]);
    labelled.taskLabels = [];
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    await waitFor(() => expect(titlesShown()).toEqual(titles));
    expect(screen.queryByText("No matching tasks")?.textContent ?? null).toBe(message);
  });

  it("gives today's empty page for a label that isn't offered", async () => {
    at("?label=00000000-0000-4000-9000-000000000009", [
      numberedTask(1, "Bug done", { labels: ["Bug"], status: "completed" }),
    ]);
    expect(await screen.findByText("All tasks completed")).toBeTruthy();
  });

  it("shows only tasks that match both Label and Show", async () => {
    at(`?show=not-started&label=${labelId(1)}`, mixed);
    await screen.findByRole("tree");
    expect(titlesShown()).toEqual(["Bug one"]);
    cleanup();
    at(`?sort=newest&show=all&label=${labelId(1)}`, mixed);
    await (await page()).findAllByRole("link");
    expect(titlesShown()).toEqual(["Bug one", "Bug two", "Bug done"]);
  });

  const nested = [
    numberedTask(1, "Launch plan"),
    numberedTask(2, "Venue", { parentId: numbered(1), labels: ["Ready"] }),
    numberedTask(3, "Call the venue", { parentId: numbered(2), labels: ["Bug"] }),
    numberedTask(4, "Write copy", { labels: ["Bug"] }),
    numberedTask(5, "Write the headline", { parentId: numbered(4), labels: ["Bug"] }),
  ];
  const treeRows = () =>
    nested
      .map(({ title }) => title)
      .filter((title) => screen.queryByRole("treeitem", { name: `Open ${title}` }) !== null);
  const toggle = (user: ReturnType<typeof userEvent.setup>, name: string) =>
    user.click(found(treeItem(name)?.querySelector("[data-slot=tree-indicator]"), "indicator"));

  it("opens with the parents of matching subtasks expanded, and no other", async () => {
    at(`?label=${labelId(1)}`, nested);
    await screen.findByRole("tree");
    expect(treeRows()).toEqual(["Launch plan", "Venue", "Call the venue", "Write copy"]);
  });

  it("expands those parents when the label changes, keeping what the user expanded", async () => {
    const user = userEvent.setup();
    at("", nested);
    await screen.findByRole("tree");
    await toggle(user, "Write copy");
    await waitFor(() =>
      expect(treeRows()).toEqual(["Launch plan", "Write copy", "Write the headline"]),
    );
    await pick(user, "Bug");
    await waitFor(() =>
      expect(treeRows()).toEqual([
        "Launch plan",
        "Venue",
        "Call the venue",
        "Write copy",
        "Write the headline",
      ]),
    );
  });

  it.each([
    ["", ""],
    ["sort=oldest&", "?sort=oldest"],
    ["sort=newest&show=not-started&", "?sort=newest&show=not-started"],
  ])(
    "says when no task matches the label, with a button that shows any label, with %j",
    async (choices, search) => {
      const user = userEvent.setup();
      const history = at(
        `?${choices}label=${labelId(1)}`,
        [
          numberedTask(3, "Bug done", { labels: ["Bug"], status: "completed", sectionId: design }),
          numberedTask(5, "Plain", { sectionId: design }),
        ],
        { sections: [{ id: design, name: "Design" }] },
      );
      expect(await screen.findByText("No matching tasks")).toBeTruthy();
      expect(screen.queryByRole("tree")).toBeNull();
      await user.click(screen.getByRole("button", { name: "Any label" }));
      await waitFor(() => expect(titlesShown()).toEqual(["Plain"]));
      expect(history.location.search).toBe(search);
      expect(screen.queryByText("No matching tasks")).toBeNull();
    },
  );

  it.each([
    ["All tasks completed", "", "Show all tasks"],
    ["No tasks left to start", "show=not-started&", "Show open tasks"],
  ])("says %j when any label would show nothing either", async (message, choices, action) => {
    at(`?${choices}label=${labelId(1)}`, [
      numberedTask(3, "Bug done", { labels: ["Bug"], status: "completed" }),
    ]);
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.getByRole("button", { name: action })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Any label" })).toBeNull();
  });
});

describe("breadcrumb", () => {
  const ancestor = (id: string, title: string, parentId: TaskId | null) => ({
    taskId: TaskId.make(id),
    title,
    status: "open" as const,
    priority: "p2" as const,
    sectionId: design,
    parentId,
    labels: [],
  });
  const withAncestors = (ancestors: TaskContextResult["ancestors"]) =>
    fakeReads({
      TaskContext: () => Effect.succeed({ ...mockupsContext("", []), ancestors }),
    });

  it("shows Projects as the current page on the projects list", async () => {
    open("/", fakeReads());
    const nav = await breadcrumb();
    expect(trail(nav)).toEqual([{ text: "Projects", href: null, current: true }]);
  });

  it("links back to Projects from a project", async () => {
    open(`/projects/${website}`, fakeReads());
    const nav = await breadcrumb();
    await nav.findByText("Website");
    expect(trail(nav)).toEqual([
      { text: "Projects", href: "/", current: false },
      { text: "Website", href: null, current: true },
    ]);
  });

  it("links to the project and each ancestor task from a task", async () => {
    open(
      `/tasks/${mockups}`,
      withAncestors([
        ancestor(site, "Build the site", null),
        ancestor(pages, "Design the pages", site),
      ]),
    );
    const nav = await breadcrumb();
    await nav.findByText("Draw mockups");
    expect(trail(nav)).toEqual([
      { text: "Projects", href: "/", current: false },
      { text: "Website", href: `/projects/${website}/website`, current: false },
      {
        text: "Build the site",
        href: `/tasks/${site}/build-the-site`,
        current: false,
      },
      {
        text: "Design the pages",
        href: `/tasks/${pages}/design-the-pages`,
        current: false,
      },
      { text: "Draw mockups", href: null, current: true },
    ]);
  });

  it("collapses the middle of more than three ancestors into a menu of links", async () => {
    const user = userEvent.setup();
    open(
      `/tasks/${mockups}`,
      withAncestors([
        ancestor(aTask, "Launch", null),
        ancestor(bTask, "Build the site", aTask),
        ancestor(cTask, "Design the pages", bTask),
        ancestor(dTask, "Home page", cTask),
      ]),
    );
    const nav = await breadcrumb();
    await nav.findByText("Draw mockups");
    expect(trail(nav).map((crumb) => crumb.text)).toEqual([
      "Projects",
      "Website",
      "Launch",
      "More",
      "Home page",
      "Draw mockups",
    ]);
    await user.click(nav.getByRole("button", { name: "More tasks" }));
    const menu = within(await screen.findByRole("menu"));
    const items = menu.getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Build the site", "Design the pages"]);
    expect(items.map((item) => item.getAttribute("href"))).toEqual([
      `/tasks/${bTask}/build-the-site`,
      `/tasks/${cTask}/design-the-pages`,
    ]);
  });

  it("shows only the last two crumbs when the header is narrow", async () => {
    open(`/tasks/${mockups}`, fakeReads());
    const nav = await breadcrumb();
    await nav.findByText("Draw mockups");
    const hiddenOnMobile = nav
      .getAllByRole("listitem")
      .map((item) => item.classList.contains("hidden"));
    expect(hiddenOnMobile).toEqual([true, false, false]);
  });
});

describe("task page", () => {
  const summary = (
    taskId: TaskId,
    title: string,
    parentId: TaskId | null,
    status: TaskStatus = "open",
  ): typeof TaskSummary.Type => ({
    taskId,
    title,
    status,
    priority: "p2",
    sectionId: design,
    parentId,
    labels: [],
  });
  const withFamily = (
    family: Pick<TaskContextResult, "ancestors" | "subtree" | "siblings">,
    taskOf: (taskId: TaskIdOrShort) => Partial<TaskContextResult["task"]> = () => ({}),
  ) =>
    fakeReads({
      TaskContext: ({ taskId }) => {
        const context = mockupsContext("", []);
        return Effect.succeed({
          ...context,
          ...family,
          task: { ...context.task, ...taskOf(taskId) },
        });
      },
    });
  const pane = async () => within(await screen.findByRole("complementary", { name: "Details" }));
  const linksIn = (list: HTMLElement) =>
    within(list)
      .getAllByRole("link")
      .map((link) => ({ name: link.getAttribute("aria-label"), href: link.getAttribute("href") }));
  const groupLabels = (scope: Awaited<ReturnType<typeof pane>>) =>
    scope.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);

  const mockupsShortId = TaskIdOrShort.make("179c66d7");
  const expectNoTaskAround = async () => {
    expect(trail(await breadcrumb())).toEqual([{ text: "Projects", href: "/", current: false }]);
    const nav = await sidebar();
    expect(await nav.findByRole("button", { name: "Project didn't load" })).toBeTruthy();
    expect(nav.queryByRole("list", { name: "Tasks" })).toBeNull();
  };

  it("lists the ancestors, top-level first, under Parent and the siblings under Siblings", async () => {
    open(
      `/tasks/${mockups}`,
      withFamily(
        {
          ancestors: [summary(aTask, "Launch", null), summary(bTask, "Build the site", aTask)],
          subtree: [],
          siblings: [
            summary(colours, "Pick colours", bTask),
            summary(ship, "Ship v1", bTask, "completed"),
          ],
        },
        () => ({ parentId: bTask }),
      ),
    );
    const connections = await pane();
    expect(linksIn(connections.getByRole("list", { name: "Parent" }))).toEqual([
      { name: "Ancestor task: Launch, open", href: `/tasks/${aTask}/launch` },
      { name: "Parent task: Build the site, open", href: `/tasks/${bTask}/build-the-site` },
    ]);
    expect(linksIn(connections.getByRole("list", { name: "Siblings" }))).toEqual([
      { name: "Sibling task: Pick colours, open", href: `/tasks/${colours}/pick-colours` },
      { name: "Sibling task: Ship v1, completed", href: `/tasks/${ship}/ship-v1` },
    ]);
    expect(groupLabels(connections)).toEqual(["Parent", "Siblings"]);
  });

  it("orders the subtasks the way the project tree does", async () => {
    const subtask = (
      n: number,
      title: string,
      details: Partial<(typeof Outline.Type)["tasks"][number]> = {},
    ) => numberedTask(n, title, { sectionId: design, parentId: mockups, ...details });
    const outlineTasks = [
      outlineTask(mockups, "Draw mockups", "in progress", design, null),
      subtask(1, "Write copy"),
      subtask(2, "Check links", { blockedBy: [numbered(1)] }),
      subtask(3, "Pick colours", { status: "in progress" }),
      subtask(4, "Old sketch", { status: "completed", priority: "p1" }),
      subtask(5, "Ask for a logo", { waitingOn: waitingOnReply }),
      subtask(6, "Fix the favicon", { priority: "p1" }),
    ];
    open(`/tasks/${mockups}`, {
      ...withFamily({
        ancestors: [],
        subtree: outlineTasks
          .slice(1)
          .map((task) => summary(task.id, task.title, mockups, task.status)),
        siblings: [],
      }),
      ProjectOutline: () =>
        Effect.succeed({
          project: { id: website, name: "Website" },
          sections: [],
          tasks: outlineTasks,
          labels: [],
          completedLeftOut: 0,
        }),
    });
    const subtasks = within((await pane()).getByRole("list", { name: "Subtasks" }));
    await waitFor(() =>
      expect(subtasks.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
        "Pick colours",
        "Fix the favicon",
        "Write copy",
        "Ask for a logo",
        "Check links",
        "Old sketch",
      ]),
    );
  });

  it("lists the task's direct subtasks, counting deeper ones as +N", async () => {
    open(
      `/tasks/${mockups}`,
      withFamily({
        ancestors: [],
        subtree: [
          summary(colours, "Pick colours", mockups),
          summary(releaseNotes, "Write release notes", colours),
          summary(ship, "Ship v1", releaseNotes, "completed"),
          summary(venue, "Book the venue", mockups, "completed"),
        ],
        siblings: [],
      }),
    );
    const connections = await pane();
    expect(groupLabels(connections)).toEqual(["Subtasks"]);
    const subtasks = connections.getByRole("list", { name: "Subtasks" });
    expect(linksIn(subtasks)).toEqual([
      { name: "Subtask: Pick colours, open, 2 more below", href: `/tasks/${colours}/pick-colours` },
      { name: "Subtask: Book the venue, completed", href: `/tasks/${venue}/book-the-venue` },
    ]);
    const rows = within(subtasks).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual(["Pick colours+2", "Book the venue"]);
    expect(within(subtasks).getByText("+2").className).toContain("text-muted-foreground");
    expect(
      within(subtasks).getByRole("link", { name: /^Subtask: Book the venue/ }).className,
    ).toContain("text-muted-foreground");
    expect(within(subtasks).queryByText("Draw mockups")).toBeNull();
    expect(connections.queryByRole("group", { name: "Subtasks" })).toBeNull();
  });

  it("shows only the family groups the task has", async () => {
    open(
      `/tasks/${mockups}`,
      withFamily(
        { ancestors: [summary(bTask, "Build the site", null)], subtree: [], siblings: [] },
        () => ({ parentId: bTask }),
      ),
    );
    expect(groupLabels(await pane())).toEqual(["Parent"]);
  });

  it("shows the family in the Details pane on a wide screen, keeping the main view to the task", async () => {
    open(
      `/tasks/${mockups}`,
      withFamily(
        {
          ancestors: [summary(bTask, "Build the site", null)],
          subtree: [],
          siblings: [summary(colours, "Pick colours", bTask)],
        },
        () => ({ parentId: bTask }),
      ),
    );
    expect((await pane()).getByRole("list", { name: "Siblings" })).toBeTruthy();
    const main = await page();
    expect(
      main.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(["Activity"]);
    expect(main.queryByRole("heading", { level: 3 })).toBeNull();
    expect(main.queryByRole("link", { name: /^Sibling task/ })).toBeNull();
    expect(main.queryByRole("button", { name: "Details" })).toBeNull();
  });

  it("opens the family in the Details sheet from the task header on a narrow screen", async () => {
    screenSize.wide = false;
    const user = userEvent.setup();
    open(
      `/tasks/${mockups}`,
      withFamily(
        {
          ancestors: [summary(bTask, "Build the site", null)],
          subtree: [],
          siblings: [summary(colours, "Pick colours", bTask)],
        },
        () => ({ parentId: bTask }),
      ),
    );
    await user.click(await (await page()).findByRole("button", { name: "Details" }));
    const sheet = within(await screen.findByRole("dialog", { name: "Details" }));
    expect(linksIn(sheet.getByRole("list", { name: "Siblings" }))).toEqual([
      { name: "Sibling task: Pick colours, open", href: `/tasks/${colours}/pick-colours` },
    ]);
    expect(screen.queryByRole("complementary", { name: "Details" })).toBeNull();
  });

  it.each([
    ["wide", true],
    ["narrow", false],
  ])(
    "shows neither the Details pane nor its button for a task without family or relations, on a %s screen",
    async (_, wide) => {
      screenSize.wide = wide;
      open(`/tasks/${mockups}`, withFamily({ ancestors: [], subtree: [], siblings: [] }));
      expect(await screen.findByRole("heading", { level: 1, name: "Draw mockups" })).toBeTruthy();
      expect(screen.getByRole("heading", { name: "Activity" })).toBeTruthy();
      expect(screen.queryByRole("complementary", { name: "Details" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Details" })).toBeNull();
      expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
    },
  );

  it("opens a task from the Siblings list", async () => {
    const user = userEvent.setup();
    const history = createMemoryHistory({ initialEntries: [`/tasks/${mockups}/draw-mockups`] });
    render(
      <App
        reads={withFamily(
          {
            ancestors: [summary(bTask, "Build the site", null)],
            subtree: [],
            siblings: [summary(colours, "Pick colours", bTask)],
          },
          (taskId) =>
            taskId === colours
              ? { taskId: colours, title: "Pick colours", parentId: bTask }
              : { parentId: bTask },
        )}
        history={history}
      />,
    );
    await user.click(
      (await pane()).getByRole("link", { name: "Sibling task: Pick colours, open" }),
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Pick colours" })).toBeTruthy();
    expect(history.location.pathname).toBe(`/tasks/${colours}/pick-colours`);
  });

  it("shows the task's description and notes", async () => {
    open(`/tasks/${mockups}`, fakeReads());
    const main = await page();
    expect(await main.findByRole("heading", { name: "Draw mockups" })).toBeTruthy();
    expect(main.getByRole("img", { name: "In progress" })).toBeTruthy();
    expect(screen.queryByText("in progress")).toBeNull();
    expect(screen.getByText("home").closest("p")?.textContent).toBe("Sketch the home page first.");
    expect(screen.getByText("Shared the first sketch with the team.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "View options" })).toBeNull();
    expect((await page()).getByRole("link", { name: "Website" }).getAttribute("href")).toBe(
      `/projects/${website}/website`,
    );
  });

  it("renders the description, notes, FYIs and outcome as Markdown, and keeps the title plain", async () => {
    const shownNote = (
      noteId: NoteId,
      body: string,
      fyi: TaskContextResult["notes"][number]["fyi"],
    ) => ({
      noteId,
      body,
      late: false,
      attachments: [],
      fyi,
      replacedBy: null,
      addedAt: null,
      editedAt: null,
    });
    open(
      `/tasks/${mockups}`,
      fakeReads({
        TaskContext: () => {
          const context = mockupsContext("## Scope\n\n- Home page\n- Menu", [
            shownNote(note1, "Shared the **first** sketch.", null),
            shownNote(blue, "The client prefers `#1d4ed8`.", { to: [customer], status: "open" }),
          ]);
          return Effect.succeed({
            ...context,
            task: {
              ...context.task,
              title: "Draw *mockups*",
              status: "completed",
              completion: {
                at: null,
                outcome: "Sent:\n\n1. Home\n2. Menu",
                revisitOn: null,
                resolution: "done",
              },
            },
          });
        },
      }),
    );
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("Draw *mockups*");
    const main = await page();
    const section = (name: string) => within(main.getByRole("region", { name }));
    const items = (region: ReturnType<typeof section>) =>
      region.getAllByRole("listitem").map((item) => item.textContent);
    const description = section("Description");
    expect(description.getByRole("heading", { name: "Scope" })).toBeTruthy();
    expect(items(description)).toEqual(["Home page", "Menu"]);
    const activity = section("Activity");
    expect(await activity.findByText("first")).toBeTruthy();
    expect(activity.getByText("first").tagName).toBe("STRONG");
    expect(activity.getByText("#1d4ed8").tagName).toBe("CODE");
    expect(items(section("Outcome"))).toEqual(["Home", "Menu"]);
  });

  it("hides the description's label and mutes the Activity label", async () => {
    open(
      `/tasks/${mockups}`,
      fakeReads({ TaskContext: () => Effect.succeed(mockupsContext("## Scope", [])) }),
    );
    const main = await page();
    await main.findByRole("heading", { name: "Scope" });
    const label = (name: string) => main.getByRole("heading", { level: 2, name });
    expect(label("Description").className).toContain("sr-only");
    expect(label("Activity").className).toContain("text-muted-foreground");
  });

  it("puts the title on the left and the copy id and view options buttons together on the right", async () => {
    open(
      `/tasks/${mockups}`,
      fakeReads({
        TaskContext: () =>
          Effect.succeed({
            ...mockupsContext("", []),
            references: [
              {
                referenceId: ReferenceId.make("7050698c-d478-4a00-ad20-c2cd8e558dff"),
                title: "Old brand guide",
                url: null,
                body: null,
                files: [],
                late: false,
                removed: true,
              },
            ],
          }),
      }),
    );
    const title = await screen.findByRole("heading", { name: "Draw mockups" });
    const header = title.closest("header");
    expect(header?.classList).toContain("justify-between");
    expect(header?.firstElementChild?.contains(title)).toBe(true);
    const right = header?.querySelector<HTMLElement>(":scope > :last-child");
    expect(
      within(right!)
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual(["Copy task", "View options"]);
  });

  it("copies the task for an agent or as a Markdown link, from the Copy task menu", async () => {
    const user = userEvent.setup();
    open(
      `/tasks/${mockups}`,
      fakeReads({
        TaskContext: () => {
          const context = mockupsContext("", []);
          return Effect.succeed({
            ...context,
            task: { ...context.task, title: String.raw`Fix [beta] C:\temp` },
          });
        },
      }),
    );
    const copy = await screen.findByRole("button", { name: "Copy task" });
    await user.click(copy);
    const menu = within(await screen.findByRole("menu"));
    expect(menu.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "For an agent",
      "In Markdown",
    ]);
    await user.click(menu.getByRole("menuitem", { name: "In Markdown" }));
    expect(await navigator.clipboard.readText()).toBe(
      String.raw`[Fix \[beta\] C:\\temp]` + `(${window.location.origin}/tasks/${mockups})`,
    );
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await user.click(copy);
    await user.click(await screen.findByRole("menuitem", { name: "For an agent" }));
    expect(await navigator.clipboard.readText()).toBe(
      String.raw`Task "Fix [beta] C:\temp" in project "Website"` +
        `\n(projectId: ${website}, taskId: ${mockups})`,
    );
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  const attachment = (attachmentId: string, fileName: string, contentType: string) => ({
    attachmentId: AttachmentId.make(attachmentId),
    fileName,
    contentType,
    size: 1024,
    deleted: false,
  });

  it("shows image attachments as thumbnails that link to the original, and PDFs as links", async () => {
    open(
      `/tasks/${mockups}`,
      fakeReads({
        TaskContext: () =>
          Effect.succeed(
            mockupsContext("", [
              {
                noteId: note1,
                body: "Mockups and the quote",
                late: false,
                attachments: [
                  attachment(homeAttachment, "home.png", "image/png"),
                  attachment(menuAttachment, "menu.jpg", "image/jpeg"),
                  attachment(quoteAttachment, "quote.pdf", "application/pdf"),
                  { ...attachment(oldAttachment, "old.png", "image/png"), deleted: true },
                ],
                fyi: null,
                replacedBy: null,
                addedAt: null,
                editedAt: null,
              },
            ]),
          ),
      }),
    );
    const main = await page();
    await main.findByText("Mockups and the quote");
    const images = within(main.getByRole("list", { name: "Images" }));
    expect(
      images.getAllByRole("img").map((img) => [img.getAttribute("alt"), img.getAttribute("src")]),
    ).toEqual([
      ["home.png", `/attachments/u-ana/${website}/${mockups}/${homeAttachment}`],
      ["menu.jpg", `/attachments/u-ana/${website}/${mockups}/${menuAttachment}`],
    ]);
    const fullSize = images.getByRole("link", { name: "View home.png" });
    expect(fullSize.getAttribute("href")).toBe(
      `/attachments/u-ana/${website}/${mockups}/${homeAttachment}`,
    );
    expect(fullSize.getAttribute("target")).toBe("_blank");
    const files = within(main.getByRole("list", { name: "Files" }));
    expect(files.queryByRole("img")).toBeNull();
    const quote = files.getByRole("link", { name: "quote.pdf" });
    expect(quote.getAttribute("href")).toBe(
      `/attachments/u-ana/${website}/${mockups}/${quoteAttachment}`,
    );
    expect(quote.getAttribute("target")).toBe("_blank");
    expect(main.queryByText("old.png")).toBeNull();
    expect(main.queryByRole("img", { name: "old.png" })).toBeNull();
  });

  describe("image dialog", () => {
    const pathOf = (attachmentId: string) =>
      `/attachments/u-ana/${website}/${mockups}/${attachmentId}`;
    const contextWith = (attachments: ReadonlyArray<ReturnType<typeof attachment>>) =>
      mockupsContext("", [
        {
          noteId: note1,
          body: "Mockups",
          late: false,
          attachments,
          fyi: null,
          replacedBy: null,
          addedAt: null,
          editedAt: null,
        },
      ]);
    const noteWith = (attachments: ReadonlyArray<ReturnType<typeof attachment>>) =>
      fakeReads({ TaskContext: () => Effect.succeed(contextWith(attachments)) });
    const home = attachment(homeAttachment, "home.png", "image/png");
    const twoImages = [home, attachment(menuAttachment, "menu.jpg", "image/jpeg")];

    it("opens a clicked thumbnail in a dialog titled with its file name, its position below the image and a link to the original", async () => {
      const user = userEvent.setup();
      open(`/tasks/${mockups}`, noteWith(twoImages));
      const main = await page();
      await user.click(await main.findByRole("link", { name: "View home.png" }));
      const dialog = within(await screen.findByRole("dialog", { name: "home.png" }));
      const image = dialog.getByRole("img", { name: "home.png" });
      expect(image.getAttribute("src")).toBe(pathOf(homeAttachment));
      const position = dialog.getByText("1 / 2");
      expect(
        image.compareDocumentPosition(position) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(position.closest("[data-slot=dialog-header]")).toBeNull();
      expect(dialog.getByText("Image 1 of 2").closest("[aria-live=polite]")).not.toBeNull();
      const original = dialog.getByRole("link", { name: "Open original" });
      const close = dialog.getByRole("button", { name: "Close" });
      const header = original.closest("[data-slot=dialog-header]");
      expect(header).not.toBeNull();
      expect(close.closest("[data-slot=dialog-header]")).toBe(header);
      expect(
        original.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(original.getAttribute("href")).toBe(pathOf(homeAttachment));
      expect(original.getAttribute("target")).toBe("_blank");
    });

    it("moves between the note's images with previous, next and the arrow keys, without wrapping", async () => {
      const user = userEvent.setup();
      open(
        `/tasks/${mockups}`,
        noteWith([...twoImages, attachment(quoteAttachment, "quote.png", "image/png")]),
      );
      const main = await page();
      await user.click(await main.findByRole("link", { name: "View home.png" }));
      const shown = async (fileName: string, position: string) => {
        const dialog = within(await screen.findByRole("dialog", { name: fileName }));
        expect(dialog.getByText(position)).toBeTruthy();
        const [at, of] = position.split(" / ");
        expect(dialog.getByText(`Image ${at} of ${of}`)).toBeTruthy();
        return dialog;
      };
      const button = (dialog: ReturnType<typeof within>, name: string) =>
        dialog.getByRole("button", { name });
      const disabled = (dialog: ReturnType<typeof within>, name: string) =>
        button(dialog, name).matches(":disabled");
      const first = await shown("home.png", "1 / 3");
      expect(disabled(first, "Previous image")).toBe(true);
      await user.keyboard("{ArrowLeft}");
      await shown("home.png", "1 / 3");
      await user.click(button(first, "Next image"));
      const second = await shown("menu.jpg", "2 / 3");
      expect(disabled(second, "Previous image")).toBe(false);
      await user.keyboard("{ArrowRight}");
      const last = await shown("quote.png", "3 / 3");
      expect(disabled(last, "Next image")).toBe(true);
      await user.keyboard("{ArrowRight}");
      await shown("quote.png", "3 / 3");
      await user.keyboard("{ArrowLeft}");
      const back = await shown("menu.jpg", "2 / 3");
      await user.click(button(back, "Previous image"));
      await shown("home.png", "1 / 3");
    });

    it("hides the position, previous and next for a single image", async () => {
      const user = userEvent.setup();
      open(`/tasks/${mockups}`, noteWith([home]));
      await user.click(await (await page()).findByRole("link", { name: "View home.png" }));
      const dialog = within(await screen.findByRole("dialog", { name: "home.png" }));
      expect(dialog.queryByText("1 / 1")).toBeNull();
      expect(dialog.queryByText("Image 1 of 1")).toBeNull();
      expect(dialog.queryByRole("button", { name: "Previous image" })).toBeNull();
      expect(dialog.queryByRole("button", { name: "Next image" })).toBeNull();
    });

    it("closes when a refresh removes the image it shows, and stays closed when it comes back", async () => {
      const user = userEvent.setup();
      let attachments = twoImages;
      open(
        `/tasks/${mockups}`,
        fakeReads({ TaskContext: () => Effect.sync(() => contextWith(attachments)) }),
      );
      await user.click(await (await page()).findByRole("link", { name: "View menu.jpg" }));
      await screen.findByRole("dialog", { name: "menu.jpg" });
      const refresh = async (next: typeof attachments) => {
        attachments = next;
        act(() => {
          focusManager.setFocused(false);
          focusManager.setFocused(true);
        });
        await waitFor(() =>
          expect(screen.getByRole("main").querySelectorAll("[aria-label='Images'] li").length).toBe(
            next.length,
          ),
        );
      };
      await refresh([home]);
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await refresh(twoImages);
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("closes on Esc", async () => {
      const user = userEvent.setup();
      open(`/tasks/${mockups}`, noteWith(twoImages));
      await user.click(await (await page()).findByRole("link", { name: "View home.png" }));
      await screen.findByRole("dialog", { name: "home.png" });
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("leaves a Ctrl- or Cmd-click to the link, so the browser opens it in a new tab", async () => {
      const user = userEvent.setup();
      open(`/tasks/${mockups}`, noteWith(twoImages));
      const main = await page();
      const thumbnail = await main.findByRole("link", { name: "View home.png" });
      const prevented: Array<boolean> = [];
      const record = (event: Event) => void prevented.push(event.defaultPrevented);
      window.addEventListener("click", record);
      for (const key of ["Control", "Meta"]) {
        await user.keyboard(`{${key}>}`);
        await user.click(thumbnail);
        await user.keyboard(`{/${key}}`);
      }
      await user.click(main.getByRole("link", { name: "View menu.jpg" }));
      window.removeEventListener("click", record);
      expect(prevented).toEqual([false, false, true]);
      expect(await screen.findByRole("dialog", { name: "menu.jpg" })).toBeTruthy();
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
    });
  });

  it("shows the task under its own project, in the breadcrumb and attachment links", async () => {
    open(
      `/tasks/${mockups}`,
      fakeReads({
        TaskContext: () =>
          Effect.succeed({
            ...mockupsContext("", [
              {
                noteId: note1,
                body: "The home mockup",
                late: false,
                attachments: [
                  {
                    attachmentId: homeAttachment,
                    fileName: "home.png",
                    contentType: "image/png",
                    size: 1024,
                    deleted: false,
                  },
                ],
                fyi: null,
                replacedBy: null,
                addedAt: null,
                editedAt: null,
              },
            ]),
            project: { projectId: errands, name: "Errands" },
          }),
      }),
    );
    const nav = await breadcrumb();
    await nav.findByText("Draw mockups");
    expect(trail(nav)).toEqual([
      { text: "Projects", href: "/", current: false },
      { text: "Errands", href: `/projects/${errands}/errands`, current: false },
      { text: "Draw mockups", href: null, current: true },
    ]);
    const main = await page();
    expect(main.getByRole("link", { name: "View home.png" }).getAttribute("href")).toBe(
      `/attachments/u-ana/${errands}/${mockups}/${homeAttachment}`,
    );
  });

  it("leaves out the description when a task has none", async () => {
    open(
      `/tasks/${mockups}`,
      fakeReads({ TaskContext: () => Effect.succeed(mockupsContext("", [])) }),
    );
    await screen.findByRole("list", { name: "Activity" });
    expect(screen.queryByRole("heading", { name: "Description" })).toBeNull();
    expect(screen.queryByText("No description")).toBeNull();
    expect(screen.queryByText("No notes yet.")).toBeNull();
  });

  it("moves to the task's current address without a new history entry", async () => {
    for (const path of [`/tasks/${mockups}`, `/tasks/${mockups}/old-title`]) {
      const history = createMemoryHistory({ initialEntries: [path] });
      render(<App reads={fakeReads()} history={history} />);
      expect(await screen.findByRole("heading", { name: "Draw mockups" })).toBeTruthy();
      await waitFor(() => expect(history.location.pathname).toBe(`/tasks/${mockups}/draw-mockups`));
      expect(history.length).toBe(1);
      cleanup();
    }
  });

  it("opens a task from its short id, moving to its full address without a new history entry", async () => {
    const history = createMemoryHistory({
      initialEntries: [`/tasks/${mockupsShortId}?removed=show`],
    });
    render(
      <App
        history={history}
        reads={fakeReads({
          TaskContext: ({ taskId }) =>
            taskId === mockupsShortId ? Effect.succeed(mockupsContext("", [])) : Effect.never,
        })}
      />,
    );
    expect(await screen.findByRole("heading", { name: "Draw mockups" })).toBeTruthy();
    await waitFor(() => expect(history.location.pathname).toBe(`/tasks/${mockups}/draw-mockups`));
    expect(history.location.search).toBe("?removed=show");
    expect(history.length).toBe(1);

    expect(screen.getByRole("heading", { name: "Draw mockups" })).toBeTruthy();
    expect(screen.queryByLabelText("Loading task")).toBeNull();
    expect(trail(await breadcrumb()).at(-1)).toMatchObject({ text: "Draw mockups", current: true });
    const row = await (await sidebar()).findByRole("link", { name: /Draw mockups/ });
    await waitFor(() => expect(row.hasAttribute("data-active")).toBe(true));
  });

  it("keeps the newer task on the page when a slower read by its short id answers", async () => {
    const context = mockupsContext("", []);
    const slow = Deferred.makeUnsafe<TaskContextResult>();
    let shortReads = 0;
    const history = createMemoryHistory({ initialEntries: [`/tasks/${mockupsShortId}`] });
    render(
      <App
        history={history}
        reads={fakeReads({
          TaskContext: ({ taskId }) => {
            if (taskId !== mockupsShortId)
              return Effect.succeed({
                ...context,
                task: { ...context.task, title: "Draw final mockups" },
              });
            shortReads += 1;
            return shortReads === 1 ? Effect.succeed(context) : Deferred.await(slow);
          },
        })}
      />,
    );
    expect(await screen.findByRole("heading", { name: "Draw final mockups" })).toBeTruthy();
    act(() => history.push(`/tasks/${mockupsShortId}`));
    await waitFor(() => expect(shortReads).toBe(2));
    expect(await screen.findByRole("heading", { name: "Draw final mockups" })).toBeTruthy();
    await act(async () => {
      await Effect.runPromise(Deferred.succeed(slow, context));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(screen.getByRole("heading", { name: "Draw final mockups" })).toBeTruthy();
  });

  it("lists the tasks a short id matches, each linking to its page", async () => {
    const sent = TaskIdOrShort.make("1a2b3c4d");
    open(
      `/tasks/${sent}`,
      fakeReads({
        TaskContext: () =>
          Effect.fail(
            new ManyTasksMatch({
              taskId: sent,
              tasks: [
                { taskId: colours, title: "Pick colours" },
                { taskId: triage, title: "Triage the inbox" },
              ],
            }),
          ),
      }),
    );
    const list = within(await screen.findByRole("list", { name: "Several tasks match 1a2b3c4d." }));
    expect(
      list
        .getAllByRole("listitem")
        .map((item) => within(item).getByRole("link"))
        .map((link) => ({ name: link.textContent, href: link.getAttribute("href") })),
    ).toEqual([
      { name: "Pick colours", href: `/tasks/${colours}/pick-colours` },
      { name: "Triage the inbox", href: `/tasks/${triage}/triage-the-inbox` },
    ]);
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    await expectNoTaskAround();
  });

  it.each([
    ["an address that isn't a task id", "/tasks/homepage"],
    ["a short id that matches nothing", "/tasks/1a2b3c4d"],
  ])("says the task doesn't exist for %s", async (_, path) => {
    open(path, fakeReads({ TaskContext: ({ taskId }) => Effect.fail(new NoSuchTask({ taskId })) }));
    expect(await (await page()).findByText("This task doesn't exist.")).toBeTruthy();
    await expectNoTaskAround();
  });

  it("moves to the new address when the task is renamed while it's open", async () => {
    let title = "Draw mockups";
    const history = createMemoryHistory({ initialEntries: [`/tasks/${mockups}/draw-mockups`] });
    render(
      <App
        reads={fakeReads({
          TaskContext: () => {
            const context = mockupsContext("", []);
            return Effect.succeed({ ...context, task: { ...context.task, title } });
          },
        })}
        history={history}
      />,
    );
    expect(await screen.findByRole("heading", { name: "Draw mockups" })).toBeTruthy();
    title = "Draw the mobile mockups";
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(await screen.findByRole("heading", { name: "Draw the mobile mockups" })).toBeTruthy();
    await waitFor(() =>
      expect(history.location.pathname).toBe(`/tasks/${mockups}/draw-the-mobile-mockups`),
    );
    expect(history.length).toBe(1);
  });

  it("keeps a task whose title makes no address words at its bare address", async () => {
    const untitled = fakeReads({
      TaskContext: () => {
        const context = mockupsContext("", []);
        return Effect.succeed({ ...context, task: { ...context.task, title: "日本語" } });
      },
    });
    for (const path of [`/tasks/${mockups}`, `/tasks/${mockups}/old-title`]) {
      const history = createMemoryHistory({ initialEntries: [path] });
      render(<App reads={untitled} history={history} />);
      expect(await screen.findByRole("heading", { name: "日本語" })).toBeTruthy();
      await waitFor(() => expect(history.location.pathname).toBe(`/tasks/${mockups}`));
      expect(history.length).toBe(1);
      cleanup();
    }
  });

  it("says when the task didn't load", async () => {
    open(`/tasks/${mockups}`, fakeReads({ TaskContext: () => Effect.fail(offline()) }));
    expect(await screen.findByText("This didn't load.")).toBeTruthy();
  });
});

describe("activity", () => {
  type Entry = typeof ShownActivityEntry.Type;
  type Event = Extract<Entry["outcome"], { _tag: "Applied" }>["event"];
  const now = Date.parse("2027-03-10T12:00:00Z");
  const you = { userId: ana, client: null };
  const applied = (event: Event, more: Partial<Entry> = {}): Entry => ({
    at: DateTime.makeUnsafe(now - 60 * 60 * 1000),
    commandId: null,
    actor: you,
    outcome: { _tag: "Applied", event },
    ...more,
  });
  const created: Event = {
    _tag: "TaskCreated",
    taskId: mockups,
    title: "Draw mockups",
    description: "",
    sectionId: design,
    parentId: null,
  };
  const withLog = (
    pages: ReadonlyArray<ReadonlyArray<Entry>>,
    context: Partial<TaskContextResult> = {},
  ) =>
    fakeReads({
      TaskContext: () => Effect.succeed({ ...mockupsContext("", []), ...context }),
      TaskActivityLog: (_input, options) => {
        const index = options?.after === undefined ? 0 : Number(options.after);
        return Effect.succeed({
          entries: pages[index] ?? [],
          cursor: index + 1 < pages.length ? String(index + 1) : null,
        });
      },
    });
  const activity = async () => within(await screen.findByRole("list", { name: "Activity" }));
  const showAll = async () => {
    await activity();
    const button = screen.queryByRole("button", { name: /^Show all/ });
    if (button !== null) await userEvent.click(button);
  };
  const titles = async () =>
    (await activity())
      .getAllByRole("listitem")
      .map((item) => item.querySelector("[data-slot=timeline-title]")?.textContent);

  it("lists the task's activity below its description, newest first, with Created last", async () => {
    open(
      `/tasks/${mockups}`,
      withLog(
        [
          [
            applied(created),
            applied({ _tag: "TaskStarted", taskId: mockups }),
            applied({ _tag: "TaskStopped", taskId: mockups }),
          ],
        ],
        mockupsContext("Sketch the home page first.", []),
      ),
    );
    expect(await titles()).toEqual(["Stopped", "Started", "Created"]);
    expect(
      (await page()).getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(["Description", "Activity"]);
  });

  const shownNote = (
    noteId: NoteId,
    body: string,
    details: Partial<TaskContextResult["notes"][number]> = {},
  ): TaskContextResult["notes"][number] => ({
    noteId,
    body,
    late: false,
    attachments: [],
    fyi: null,
    replacedBy: null,
    addedAt: null,
    editedAt: null,
    ...details,
  });
  const noteAdded = (noteId: NoteId, body: string): Event => ({
    _tag: "NoteAdded",
    taskId: mockups,
    noteId,
    body,
  });
  const itemTitled = async (title: string) => {
    const item = (await activity())
      .getAllByRole("listitem")
      .find((each) => each.querySelector("[data-slot=timeline-title]")?.textContent === title);
    return found(item, `entry titled ${title}`);
  };
  const titleLineOf = (item: HTMLElement) =>
    found(item.querySelector<HTMLElement>("[data-slot=entry-heading]"), "title line");
  const timesOf = (item: HTMLElement) =>
    found(titleLineOf(item).querySelector<HTMLElement>("[data-slot=entry-times]"), "times");

  it("marks off what came after completion, just above the Completed row", async () => {
    const start = applied({ _tag: "TaskStarted", taskId: mockups });
    const completed = applied({ _tag: "TaskCompleted", taskId: mockups });
    const note = applied(noteAdded(note1, "Sent the files."));
    open(`/tasks/${mockups}`, withLog([[applied(created), start, completed, note, note]]));
    const items = (await activity()).getAllByRole("listitem");
    expect(items.map((item) => within(item).queryByText("After completion") !== null)).toEqual([
      false,
      true,
      false,
      false,
      false,
    ]);
    cleanup();
    open(`/tasks/${mockups}`, withLog([[applied(created), note, completed]]));
    await activity();
    expect(screen.queryByText("After completion")).toBeNull();
  });

  it("holds back the completion mark until the Completed row is shown", async () => {
    const completed = applied({ _tag: "TaskCompleted", taskId: mockups });
    const note = applied(noteAdded(note1, "Sent the files."));
    open(
      `/tasks/${mockups}`,
      withLog([[applied(created), completed, note, note, note, note, note]]),
    );
    await activity();
    expect(screen.queryByText("After completion")).toBeNull();
    await showAll();
    expect(screen.getByText("After completion")).toBeTruthy();
  });

  it("shows each note as a card at its entry, with its badges and attachments, after the title line", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now });
    open(
      `/tasks/${mockups}`,
      withLog(
        [
          [
            applied(created),
            applied(noteAdded(note1, "Shared the **first** sketch.")),
            applied({
              _tag: "FyiAdded",
              taskId: mockups,
              noteId: blue,
              body: "The client prefers `#1d4ed8`.",
              to: [customer],
            }),
          ],
        ],
        {
          notes: [
            shownNote(note1, "Shared the **first** sketch.", {
              late: true,
              editedAt: DateTime.makeUnsafe(now - 20 * 60 * 1000),
              attachments: [
                {
                  attachmentId: homeAttachment,
                  fileName: "home.png",
                  contentType: "image/png",
                  size: 1024,
                  deleted: false,
                },
              ],
            }),
            shownNote(blue, "The client prefers `#1d4ed8`.", {
              fyi: { to: [customer], status: "open" },
            }),
          ],
        },
      ),
    );
    const sketchItem = await itemTitled("Note added");
    const sketch = within(sketchItem);
    expect(sketch.getByText("first").tagName).toBe("STRONG");
    expect(sketch.queryByText("after completion")).toBeNull();
    expect(sketch.getByRole("link", { name: "View home.png" })).toBeTruthy();
    expect(timesOf(sketchItem).textContent).toBe("1 hour ago·edited 20 minutes ago");
    const sketchCard = found(sketchItem.querySelector("[data-slot=card]"), "note card");
    expect(
      titleLineOf(sketchItem).compareDocumentPosition(sketchCard) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(sketchItem.lastElementChild?.contains(sketchCard)).toBe(true);
    const fyiItem = await itemTitled("FYI added");
    const fyi = within(fyiItem);
    expect(fyi.getByText("#1d4ed8").tagName).toBe("CODE");
    expect(fyi.getByText("FYI open")).toBeTruthy();
    expect(timesOf(fyiItem).textContent).toBe("1 hour ago");
    expect(
      fyiItem.lastElementChild?.contains(
        found(fyiItem.querySelector("[data-slot=card]"), "FYI card"),
      ),
    ).toBe(true);
    const main = await page();
    expect(main.queryByRole("region", { name: "Notes" })).toBeNull();
    expect(
      main.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(["Activity"]);
  });

  it("offers only as many more as are left", async () => {
    const flips = Array.from({ length: 6 }, () => [
      applied({ _tag: "TaskStarted", taskId: mockups }),
      applied({ _tag: "TaskStopped", taskId: mockups }),
    ]).flat();
    open(`/tasks/${mockups}`, withLog([[applied(created), ...flips]]));
    await activity();
    expect(screen.getByRole("button", { name: "Show 8 more" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Show all (8)" })).toBeTruthy();
  });

  it("shows the 5 latest entries, then 10 more or all of them, moving focus to the first new one and saying how many", async () => {
    const user = userEvent.setup();
    const flips = Array.from({ length: 7 }, () => [
      applied({ _tag: "TaskStarted", taskId: mockups }),
      applied({ _tag: "TaskStopped", taskId: mockups }),
    ]).flat();
    const history = createMemoryHistory({
      initialEntries: [`/tasks/${mockups}/draw-mockups?removed=show`],
    });
    render(
      <App
        reads={withLog([[applied(created), applied(noteAdded(note1, "First sketch")), ...flips]], {
          notes: [shownNote(note1, "First sketch")],
        })}
        history={history}
      />,
    );
    const list = await activity();
    const items = () => list.getAllByRole("listitem");
    expect(await titles()).toEqual(["Stopped", "Started", "Stopped", "Started", "Stopped"]);
    const status = (await page()).getByRole("status");
    expect(status.textContent).toBe("");

    expect(screen.getByRole("button", { name: "Show all (11)" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Show 10 more" }));
    expect(items()).toHaveLength(15);
    await waitFor(() => expect(document.activeElement).toBe(items()[5]));
    expect(status.textContent).toBe("10 more entries shown");
    expect(history.location.search).toBe("?removed=show");
    expect(items()[14]?.textContent).toContain("First sketch");

    expect(screen.queryByRole("button", { name: "Show 10 more" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Show all" }));
    expect(items()).toHaveLength(16);
    await waitFor(() => expect(document.activeElement).toBe(items()[15]));
    expect(status.textContent).toBe("1 more entry shown");
    expect(history.location.search).toBe("?removed=show");
    expect(history.length).toBe(1);
    expect(screen.queryByRole("button", { name: "Show 10 more" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Show all/ })).toBeNull();
  });

  it.each([
    ["smoothly", false, "smooth"],
    ["at once with reduced motion", true, "auto"],
  ])(
    "jumps from a replacement to either note's card %s, showing and expanding it first, then focusing and highlighting it",
    async (_, reduced, behavior) => {
      motion.reduced = reduced;
      const user = userEvent.setup();
      const flips = Array.from({ length: 3 }, () => [
        applied({ _tag: "TaskStarted", taskId: mockups }),
        applied({ _tag: "TaskStopped", taskId: mockups }),
      ]).flat();
      open(
        `/tasks/${mockups}`,
        withLog(
          [
            [
              applied(created),
              applied(noteAdded(blue, "Use the blue palette")),
              ...flips,
              applied(noteAdded(green, "Use the green palette")),
              applied({ _tag: "NoteReplaced", taskId: mockups, noteId: blue, replacedBy: green }),
            ],
          ],
          {
            notes: [
              shownNote(blue, "Use the blue palette", { replacedBy: green }),
              shownNote(green, "Use the green palette"),
            ],
          },
        ),
      );
      const list = await activity();
      const replaced = within(
        await itemTitled("Note replaced: “Use the blue palette” → “Use the green palette”"),
      );
      expect(list.getAllByRole("listitem")).toHaveLength(5);
      expect(list.queryByText("Replaced note")).toBeNull();

      await user.click(replaced.getByRole("link", { name: "Use the blue palette" }));
      const items = list.getAllByRole("listitem");
      expect(items).toHaveLength(9);
      const card = found(items[8], "ninth entry");
      expect(within(card).getByText("Use the blue palette")).toBeTruthy();
      expect(within(card).getByRole("button", { name: "Hide" })).toBeTruthy();
      expect(scrolledIntoView.mock.contexts).toEqual([card]);
      expect(scrolledIntoView.mock.calls).toEqual([[{ behavior, block: "center" }]]);
      expect(document.activeElement).toBe(card);
      expect(card.querySelector("[data-slot=card]")?.hasAttribute("data-highlighted")).toBe(true);

      await user.click(replaced.getByRole("link", { name: "Use the green palette" }));
      expect(scrolledIntoView.mock.contexts.at(-1)).toBe(items[1]);
      expect(document.activeElement).toBe(items[1]);
    },
  );

  it("clears a jumped-to card's highlight after 2 seconds", async () => {
    open(
      `/tasks/${mockups}`,
      withLog(
        [
          [
            applied(created),
            applied(noteAdded(green, "Use the green palette")),
            applied({ _tag: "NoteReplaced", taskId: mockups, noteId: blue, replacedBy: green }),
          ],
        ],
        { notes: [shownNote(green, "Use the green palette")] },
      ),
    );
    const replaced = await itemTitled("Note replaced: a note → “Use the green palette”");
    const card = found(
      (await itemTitled("Note added")).querySelector("[data-slot=card]"),
      "green card",
    );
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.click(within(replaced).getByRole("link", { name: "Use the green palette" }));
    expect(card.hasAttribute("data-highlighted")).toBe(true);
    act(() => vi.advanceTimersByTime(1999));
    expect(card.hasAttribute("data-highlighted")).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(card.hasAttribute("data-highlighted")).toBe(false);
  });

  it("shows priority changes from their previous value, and keeps each rename's titles behind a toggle", async () => {
    const user = userEvent.setup();
    open(
      `/tasks/${mockups}`,
      withLog([
        [
          applied({ ...created, title: "Sketch pages" }),
          applied({ _tag: "TaskPrioritySet", taskId: mockups, level: "p3" }),
          applied({ _tag: "TaskRetitled", taskId: mockups, title: "Sketch the pages" }),
          applied({ _tag: "TaskPrioritySet", taskId: mockups, level: "p1" }),
          applied({ _tag: "TaskRetitled", taskId: mockups, title: "Draw mockups" }),
        ],
      ]),
    );
    expect(await titles()).toEqual([
      "Title renamed",
      "Priority: P3 → P1",
      "Title renamed",
      "Priority: Untriaged → P3",
      "Created",
    ]);
    const list = await activity();
    expect(list.queryByText("Sketch pages")).toBeNull();
    const [, earlier] = list.getAllByRole("button", { name: "Show changes" });
    if (earlier === undefined) throw new Error("the earlier rename has no toggle");
    await user.click(earlier);
    expect(list.getByText("Sketch pages")).toBeTruthy();
    expect(list.getByText("Sketch the pages")).toBeTruthy();
    expect(list.queryByText("Draw mockups")).toBeNull();
  });

  it.each<[string, Event, string]>([
    [
      "description",
      {
        _tag: "TaskDescriptionEdited",
        taskId: mockups,
        description: "Start with the home page.",
        previousDescription: "Sketch every page.",
      },
      "Description edited",
    ],
    [
      "note",
      {
        _tag: "NoteEdited",
        taskId: mockups,
        noteId: note1,
        body: "Start with the home page.",
        previousBody: "Sketch every page.",
      },
      "Note edited",
    ],
  ])("keeps a %s edit's new and previous text behind a toggle", async (_, edit, title) => {
    const user = userEvent.setup();
    open(`/tasks/${mockups}`, withLog([[applied(created), applied(edit)]]));
    expect(await titles()).toEqual([title, "Created"]);
    const list = await activity();
    expect(list.queryByText("Start with the home page.")).toBeNull();
    expect(list.queryByText("Sketch every page.")).toBeNull();
    const toggle = list.getByRole("button", { name: "Show changes" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    await user.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(list.getByText("Start with the home page.")).toBeTruthy();
    expect(list.getByText("Sketch every page.")).toBeTruthy();
  });

  it("leaves the outcome to its section, keeping an earlier completion's outcome in the activity", async () => {
    const context = mockupsContext("", []);
    open(
      `/tasks/${mockups}`,
      withLog(
        [
          [
            applied(created),
            applied({ _tag: "TaskCompleted", taskId: mockups, outcome: "Sent a draft" }),
            applied({ _tag: "TaskReopened", taskId: mockups }),
            applied({ _tag: "TaskCompleted", taskId: mockups, outcome: "Sent to the client" }),
          ],
        ],
        {
          task: {
            ...context.task,
            status: "completed",
            completion: {
              at: null,
              outcome: "Sent to the client",
              revisitOn: null,
              resolution: "done",
            },
          },
        },
      ),
    );
    expect(await titles()).toEqual(["Completed", "Reopened", "Completed: Sent a draft", "Created"]);
    expect(screen.getAllByText("Sent to the client")).toHaveLength(1);
  });

  it("gives each status change and relation change one line", async () => {
    const related = (taskId: TaskId, title: string) => ({ taskId, title, status: "open" as const });
    open(
      `/tasks/${mockups}`,
      withLog(
        [
          [
            applied(created),
            applied({ _tag: "TaskStarted", taskId: mockups }),
            applied({ _tag: "TaskStopped", taskId: mockups }),
            applied({ _tag: "TaskCompleted", taskId: mockups, outcome: "Sent to the client" }),
            applied({ _tag: "TaskReopened", taskId: mockups }),
            applied({ _tag: "BlockerAdded", taskId: mockups, blockerId: aTask }),
            applied({ _tag: "BlockerAdded", taskId: colours, blockerId: mockups }),
            applied({ _tag: "BlockerRemoved", taskId: mockups, blockerId: ship }),
            applied({ _tag: "FollowUpOfAdded", taskId: mockups, of: bTask, kind: "split" }),
            applied({ _tag: "FollowUpOfRemoved", taskId: mockups, of: ship }),
            applied({ _tag: "FollowUpOfAdded", taskId: triage, of: mockups, kind: "side effect" }),
            applied({ _tag: "FollowUpOfRemoved", taskId: ship, of: mockups }),
            applied({
              _tag: "RelatesToAdded",
              taskId: mockups,
              related: { projectId: errands, taskId: cTask },
            }),
            applied({
              _tag: "RelatesToRemoved",
              taskId: ship,
              related: { projectId: website, taskId: mockups },
            }),
            applied({
              _tag: "WaitingOnAdded",
              taskId: mockups,
              on: { _tag: "Person", personId: customer },
              followUpOn: null,
            }),
            applied({
              _tag: "WaitingOnAdded",
              taskId: mockups,
              on: { _tag: "Text", text: "the logo files" },
              followUpOn: null,
            }),
            applied({
              _tag: "WaitingOnCleared",
              taskId: mockups,
              on: { _tag: "Person", personId: customer },
            }),
          ],
        ],
        {
          siblings: [
            {
              taskId: ship,
              title: "Ship v1",
              status: "completed",
              priority: "p2",
              sectionId: design,
              parentId: null,
              labels: [],
            },
          ],
          relations: {
            blockedBy: [related(aTask, "Order fonts")],
            blocks: [related(colours, "Pick colours")],
            followUpOf: [{ ...related(bTask, "Build the site"), kind: "split" }],
            followedUpBy: [{ ...related(triage, "Triage the inbox"), kind: "side effect" }],
            relatesTo: [{ ...related(cTask, "Buy paint"), projectId: errands }],
            waitingOn: [],
          },
        },
      ),
    );
    await showAll();
    expect((await titles()).toReversed()).toEqual([
      "Created",
      "Started",
      "Stopped",
      "Completed: Sent to the client",
      "Reopened",
      "Blocked by Order fonts",
      "Blocks Pick colours",
      "No longer blocked by Ship v1",
      "Follow-up of Build the site",
      "No longer a follow-up of Ship v1",
      "Followed up by Triage the inbox",
      "No longer followed up by Ship v1",
      "Relates to Buy paint",
      "No longer relates to Ship v1",
      "Waiting on a person",
      "Waiting on the logo files",
      "No longer waiting on a person",
    ]);
    const list = await activity();
    expect(list.getByRole("link", { name: "Order fonts" }).getAttribute("href")).toBe(
      `/tasks/${aTask}/order-fonts`,
    );
    expect(list.getByRole("link", { name: "Buy paint" }).getAttribute("href")).toBe(
      `/tasks/${cTask}/buy-paint`,
    );
  });

  it("names a task the page has no title for as a task, linked to its page", async () => {
    open(
      `/tasks/${mockups}`,
      withLog([
        [
          applied(created),
          applied({ _tag: "BlockerAdded", taskId: mockups, blockerId: venue }),
          applied({ _tag: "BlockerRemoved", taskId: mockups, blockerId: venue }),
        ],
      ]),
    );
    expect(await titles()).toEqual(["No longer blocked by a task", "Blocked by a task", "Created"]);
    expect(
      (await activity())
        .getAllByRole("link", { name: "a task" })
        .map((link) => link.getAttribute("href")),
    ).toEqual([`/tasks/${venue}`, `/tasks/${venue}`]);
  });

  it("shows events for notes the task no longer lists as one line each, without the body", async () => {
    const file = (attachmentId: AttachmentId, fileName: string) => ({
      attachmentId,
      fileName,
      contentType: "image/png",
      size: 2048,
    });
    open(
      `/tasks/${mockups}`,
      withLog([
        [
          applied(created),
          applied({
            _tag: "NoteAdded",
            taskId: mockups,
            noteId: note1,
            body: "First sketch is up.",
          }),
          applied({
            _tag: "NoteEdited",
            taskId: mockups,
            noteId: note1,
            body: "First sketch is done.",
            previousBody: "First sketch is up.",
          }),
          applied({ _tag: "NoteReplaced", taskId: mockups, noteId: note1, replacedBy: note2 }),
          applied({
            _tag: "FyiAdded",
            taskId: mockups,
            noteId: blue,
            body: "The client prefers blue.",
            to: [customer],
          }),
          applied({ _tag: "FyiResolved", taskId: mockups, noteId: blue }),
          applied({
            _tag: "FilesAttached",
            taskId: mockups,
            noteId: note2,
            attachments: [file(homeAttachment, "home.png"), file(menuAttachment, "menu.png")],
          }),
          applied({
            _tag: "AttachmentDeleted",
            taskId: mockups,
            noteId: note2,
            attachmentId: menuAttachment,
          }),
        ],
      ]),
    );
    await showAll();
    expect((await titles()).toReversed()).toEqual([
      "Created",
      "Note added",
      "Note edited",
      "Note replaced: a note → a note",
      "FYI added",
      "FYI resolved",
      "2 files attached",
      "Attachment deleted",
    ]);
    const list = await activity();
    expect(list.queryByText(/sketch is/)).toBeNull();
    expect(list.queryByText(/prefers blue/)).toBeNull();
  });

  it("leaves out rejected writes and reads", async () => {
    const rejected = (command: string, rejection: string): Entry => ({
      ...applied(created),
      outcome: { _tag: "Rejected", command, rejection: { _tag: rejection } },
    });
    open(
      `/tasks/${mockups}`,
      withLog([
        [
          applied(created),
          rejected("StartTask", "TaskIsBlocked"),
          rejected("LogRead", "SourceNotLinkedToProject"),
          applied({ _tag: "TaskStarted", taskId: mockups }),
        ],
      ]),
    );
    expect(await titles()).toEqual(["Started", "Created"]);
  });

  const ago = (minutes: number) => DateTime.makeUnsafe(now - minutes * 60 * 1000);
  const provenanceLog = () =>
    withLog([
      [
        applied(created, { at: ago(3 * 60) }),
        applied(
          { _tag: "TaskStarted", taskId: mockups },
          {
            at: ago(20),
            actor: { userId: ana, client: { id: "claude-code", name: "Claude Code" } },
            reason: "The client confirmed the brief",
            source: {
              _tag: "Cited",
              sourceId: clientChat,
              name: "Client chat",
              kind: { _tag: "whatsapp" },
            },
          },
        ),
      ],
    ]);

  it("puts an entry's reason on its own line under the title, in full", async () => {
    open(`/tasks/${mockups}`, provenanceLog());
    const started = await itemTitled("Started");
    const title = found(started.querySelector("[data-slot=timeline-title]"), "entry title");
    const reason = found(
      started.querySelector("[data-slot=timeline-description]"),
      "entry description",
    );
    expect(reason.textContent).toBe("The client confirmed the brief");
    expect(title.parentElement).toBe(titleLineOf(started));
    expect(titleLineOf(started).nextElementSibling).toBe(reason);
    expect(titleLineOf(started).textContent).not.toContain("The client confirmed the brief");
    const created = await itemTitled("Created");
    expect(created.querySelector("[data-slot=timeline-description]")).toBeNull();
  });

  const from = Date.parse("2026-12-20T11:30:00.000Z");
  const to = Date.parse("2026-12-20T11:36:00.000Z");
  const fullDate = (at: number) =>
    new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeStyle: "short" }).format(at);
  const chat: Extract<Entry["source"], { _tag: "Cited" }> = {
    _tag: "Cited",
    sourceId: clientChat,
    name: "Client chat",
    kind: { _tag: "whatsapp" },
  };
  const timesLog = () =>
    withLog(
      [
        [
          applied(created, {
            at: ago(3 * 60),
            source: { _tag: "Relayed", text: "Phone call with Ana" },
          }),
          applied(noteAdded(note1, "Shared the first sketch."), {
            at: ago(60),
            source: { ...chat, from: DateTime.makeUnsafe(from), to: DateTime.makeUnsafe(to) },
          }),
          applied(
            { _tag: "TaskStarted", taskId: mockups },
            {
              at: ago(20),
              actor: { userId: ana, client: { id: "claude-code", name: "Claude Code" } },
              reason: "The client confirmed the brief",
              source: chat,
            },
          ),
        ],
      ],
      { notes: [shownNote(note1, "Shared the first sketch.", { editedAt: ago(5) })] },
    );

  it("lays out the title line as the title, then the times, in one row", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now });
    open(`/tasks/${mockups}`, timesLog());
    for (const title of ["Started", "Note added", "Created"]) {
      const item = await itemTitled(title);
      expect(Array.from(titleLineOf(item).children)).toEqual([
        item.querySelector("[data-slot=timeline-title]"),
        timesOf(item),
      ]);
    }
  });

  it("puts the time at the end of the title line, with no icons and without the actor or source", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now });
    open(`/tasks/${mockups}`, timesLog());
    const started = await itemTitled("Started");
    expect(timesOf(started).textContent).toBe("20 minutes ago");
    expect(iconsIn(titleLineOf(started))).toEqual([]);
    expect(within(started).queryByText("Claude Code")).toBeNull();
    expect(within(started).queryByText(/Client chat/)).toBeNull();
    expect(within(started).getByText("The client confirmed the brief")).toBeTruthy();

    const noted = await itemTitled("Note added");
    expect(timesOf(noted).textContent).toBe("1 hour ago·edited 5 minutes ago");
    expect(iconsIn(titleLineOf(noted))).toEqual([]);

    const createdItem = await itemTitled("Created");
    expect(timesOf(createdItem).textContent).toBe("3 hours ago");
    expect(within(createdItem).queryByText("Phone call with Ana")).toBeNull();
    for (const item of [started, noted, createdItem])
      expect(within(item).queryAllByRole("img")).toEqual([]);
  });

  it.each<[string, (user: ReturnType<typeof userEvent.setup>, time: HTMLElement) => Promise<void>]>(
    [
      ["hovering", (user, time) => user.hover(time)],
      [
        "tabbing to",
        async (user, time) => {
          act(() => timelineItemOf(time).focus());
          await user.tab();
          expect(document.activeElement).toBe(time);
        },
      ],
      ["clicking", (user, time) => user.click(time)],
    ],
  )("shows only the full date and time by %s the time", async (_, openWith) => {
    vi.useFakeTimers({ toFake: ["Date"], now });
    const user = userEvent.setup();
    open(`/tasks/${mockups}`, timesLog());
    const time = within(await itemTitled("Note added")).getByRole("button", {
      name: "1 hour ago",
    });
    await openWith(user, time);
    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip.textContent).toBe(fullDate(now - 60 * 60 * 1000));
    expect(iconsIn(tooltip)).toEqual([]);
  });

  it("gives an edited note's edited time its own full-date tooltip", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now });
    const user = userEvent.setup();
    open(`/tasks/${mockups}`, timesLog());
    const edited = within(await itemTitled("Note added")).getByRole("button", {
      name: "edited 5 minutes ago",
    });
    await user.click(edited);
    expect((await screen.findByRole("tooltip")).textContent).toBe(fullDate(now - 5 * 60 * 1000));
  });

  it("shows no actor or source on the page, not even in a time's tooltip", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now });
    const user = userEvent.setup();
    open(`/tasks/${mockups}`, timesLog());
    await user.hover(
      within(await itemTitled("Note added")).getByRole("button", { name: "1 hour ago" }),
    );
    await screen.findByRole("tooltip");
    const text = document.body.textContent ?? "";
    for (const shown of [
      "Claude Code",
      "Client chat",
      "WhatsApp",
      "Phone call with Ana",
      "Dec 20",
      "December 20",
    ])
      expect(text).not.toContain(shown);
    expect(document.querySelector("svg[viewBox='0 0 240 300']")).toBeNull();
  });

  it("loads every page of the log", async () => {
    open(
      `/tasks/${mockups}`,
      withLog([
        [applied(created), applied({ _tag: "TaskStarted", taskId: mockups })],
        [applied({ _tag: "TaskStopped", taskId: mockups })],
      ]),
    );
    expect(await titles()).toEqual(["Stopped", "Started", "Created"]);
  });

  it("shows requested-by, revisit and move changes from their previous value", async () => {
    open(
      `/tasks/${mockups}`,
      withLog(
        [
          [
            applied(created),
            applied({ _tag: "RequestedBySet", taskId: mockups, requestedBy: [customer] }),
            applied({ _tag: "RequestedBySet", taskId: mockups, requestedBy: [customer, supplier] }),
            applied({ _tag: "TaskRevisitSet", taskId: mockups, revisitOn: "2027-04-01" }),
            applied({ _tag: "TaskRevisitSet", taskId: mockups, revisitOn: null }),
            applied({ _tag: "TaskMoved", taskId: mockups, sectionId: design, parentId: bTask }),
            applied({ _tag: "TaskMoved", taskId: mockups, sectionId: launch, parentId: bTask }),
          ],
        ],
        {
          ancestors: [
            {
              taskId: bTask,
              title: "Build the site",
              status: "open",
              priority: "p2",
              sectionId: design,
              parentId: null,
              labels: [],
            },
          ],
        },
      ),
    );
    await showAll();
    expect((await titles()).toReversed()).toEqual([
      "Created",
      "Requested by: nobody → a person",
      "Requested by: a person → 2 people",
      "Revisit: none → 2027-04-01",
      "Revisit: 2027-04-01 → none",
      "Parent: none → Build the site",
      "Moved to another section",
    ]);
  });

  const markers = async () =>
    (await activity()).getAllByRole("listitem").map((item) => {
      const marker = item.querySelector("[data-slot=timeline-marker]");
      return {
        icon: [...(marker?.querySelector("svg")?.classList ?? [])]
          .find((name) => name.startsWith("tabler-icon-"))
          ?.replace("tabler-icon-", ""),
        muted: marker?.hasAttribute("data-muted") ?? false,
      };
    });

  it("marks each kind of entry with its own icon, reusing the status icons", async () => {
    open(
      `/tasks/${mockups}`,
      withLog([
        [
          applied(created),
          applied({ _tag: "TaskStarted", taskId: mockups }),
          applied({ _tag: "TaskPrioritySet", taskId: mockups, level: "p1" }),
          applied({ _tag: "BlockerAdded", taskId: mockups, blockerId: venue }),
          applied({ _tag: "NoteAdded", taskId: mockups, noteId: note1, body: "First sketch." }),
          applied({ _tag: "TaskCompleted", taskId: mockups }),
        ],
      ]),
    );
    await showAll();
    expect((await markers()).map(({ icon }) => icon).toReversed()).toEqual([
      "plus",
      "circle-half-2",
      "flag",
      "lock",
      "message",
      "circle-check",
    ]);
  });

  const bugLabel = LabelId.make("6f0d8f0e-3a55-4a0e-8f0b-0c5a1f6f7a01");

  it("marks a removal or clear with its add's icon, muted", async () => {
    open(
      `/tasks/${mockups}`,
      withLog([
        [
          applied(created),
          applied({ _tag: "BlockerAdded", taskId: mockups, blockerId: venue }),
          applied({ _tag: "BlockerRemoved", taskId: mockups, blockerId: venue }),
          applied({
            _tag: "FyiAdded",
            taskId: mockups,
            noteId: blue,
            body: "The client prefers blue.",
            to: [customer],
          }),
          applied({ _tag: "FyiResolved", taskId: mockups, noteId: blue }),
          applied({ _tag: "LabelAdded", taskId: mockups, labelId: bugLabel, name: "Bug" }),
          applied({ _tag: "LabelRemoved", taskId: mockups, labelId: bugLabel, name: "Bug" }),
        ],
      ]),
    );
    await showAll();
    expect((await markers()).toReversed()).toEqual([
      { icon: "plus", muted: false },
      { icon: "lock", muted: false },
      { icon: "lock", muted: true },
      { icon: "info-circle", muted: false },
      { icon: "info-circle", muted: true },
      { icon: "tag", muted: false },
      { icon: "tag", muted: true },
    ]);
  });
});

describe("relations", () => {
  type Relations = TaskContextResult["relations"];
  const noRelations: Relations = {
    blockedBy: [],
    blocks: [],
    followUpOf: [],
    followedUpBy: [],
    relatesTo: [],
    waitingOn: [],
  };
  const related = (taskId: TaskId, title: string, status: TaskStatus = "open") => ({
    taskId,
    title,
    status,
  });
  const withRelations = (
    relations: Partial<Relations>,
    task: Partial<TaskContextResult["task"]> = {},
  ) =>
    fakeReads({
      TaskContext: () => {
        const context = mockupsContext("", []);
        return Effect.succeed({
          ...context,
          task: { ...context.task, ...task },
          relations: { ...noRelations, ...relations },
        });
      },
    });
  const connections = async () =>
    within(await screen.findByRole("complementary", { name: "Details" }));
  const group = async (name: string) => (await connections()).getByRole("group", { name });
  const linksIn = (scope: HTMLElement) =>
    within(scope)
      .getAllByRole("link")
      .map((link) => ({ name: link.getAttribute("aria-label"), href: link.getAttribute("href") }));
  const lines = (scope: HTMLElement) =>
    [...scope.querySelectorAll("svg g")].map((line) => ({
      dash: line.querySelector("path")?.getAttribute("stroke-dasharray") ?? null,
      muted: line.classList.toString().includes("muted"),
      red: line.classList.toString().includes("destructive"),
      arrow: line.querySelector("polygon") !== null,
    }));
  const solid = { dash: null, muted: false, red: false, arrow: true };

  it("draws blockers above the task and blocked tasks below, naming each link by its relation", async () => {
    open(
      `/tasks/${mockups}`,
      withRelations({
        blockedBy: [
          related(aTask, "Order fonts"),
          related(bTask, "Approve the brief", "completed"),
        ],
        blocks: [related(cTask, "Build the pages", "in progress")],
      }),
    );
    const blocking = await group("Blocking");
    expect(linksIn(blocking)).toEqual([
      { name: "Blocked by: Order fonts, open", href: `/tasks/${aTask}/order-fonts` },
      {
        name: "Blocked by: Approve the brief, completed",
        href: `/tasks/${bTask}/approve-the-brief`,
      },
      { name: "Blocks: Build the pages, in progress", href: `/tasks/${cTask}/build-the-pages` },
    ]);
    expect(within(blocking).getByText("Draw mockups").closest("a")).toBeNull();
    const main = await page();
    expect(
      main.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(["Activity"]);
    expect(main.queryByRole("group", { name: "Blocking" })).toBeNull();
    expect(main.queryByRole("link", { name: /^Blocked by/ })).toBeNull();
  });

  it("dashes and mutes the line from a completed blocker", async () => {
    open(
      `/tasks/${mockups}`,
      withRelations({
        blockedBy: [
          related(aTask, "Order fonts"),
          related(bTask, "Approve the brief", "completed"),
        ],
        blocks: [related(cTask, "Build the pages")],
      }),
    );
    expect(lines(await group("Blocking"))).toEqual([
      solid,
      { dash: "4 3", muted: true, red: false, arrow: true },
      solid,
    ]);
  });

  it("names each follow-up's kind on its link and its line", async () => {
    open(
      `/tasks/${mockups}`,
      withRelations({
        followUpOf: [{ ...related(aTask, "Plan the site", "completed"), kind: "split" }],
        followedUpBy: [
          { ...related(bTask, "Fix the menu"), kind: "side effect" },
          { ...related(cTask, "Redraw mockups"), kind: "replaces" },
        ],
      }),
    );
    const followUps = await group("Follow-ups");
    expect(linksIn(followUps)).toEqual([
      {
        name: "Follow-up of: Plan the site, completed, split",
        href: `/tasks/${aTask}/plan-the-site`,
      },
      {
        name: "Followed up by: Fix the menu, open, side effect",
        href: `/tasks/${bTask}/fix-the-menu`,
      },
      {
        name: "Followed up by: Redraw mockups, open, replaces",
        href: `/tasks/${cTask}/redraw-mockups`,
      },
    ]);
    expect(
      ["split", "side effect", "replaces"].map((kind) =>
        within(followUps).getByText(kind).getAttribute("aria-hidden"),
      ),
    ).toEqual(["true", "true", "true"]);
    expect(lines(followUps)).toEqual([solid, solid, solid]);
  });

  it("joins related tasks with dashed lines, naming another project's task's project", async () => {
    open(
      `/tasks/${mockups}`,
      withRelations({
        relatesTo: [
          { projectId: website, ...related(aTask, "Write the copy") },
          { projectId: errands, ...related(dTask, "Buy a frame", "completed") },
        ],
      }),
    );
    const relatesTo = await group("Relates to");
    expect(linksIn(relatesTo)).toEqual([
      { name: "Relates to: Write the copy, open", href: `/tasks/${aTask}/write-the-copy` },
      {
        name: "Relates to: Buy a frame, completed, in Errands",
        href: `/tasks/${dTask}/buy-a-frame`,
      },
    ]);
    expect(await within(relatesTo).findByText("Errands")).toBeTruthy();
    expect(within(relatesTo).queryByText("Website")).toBeNull();
    expect(lines(relatesTo)).toEqual([
      { dash: "4 3", muted: false, red: false, arrow: false },
      { dash: "4 3", muted: false, red: false, arrow: false },
    ]);
  });

  it("shows who or what it waits on, with a follow-up date button that turns red once the date has passed", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 27, 12) });
    const user = userEvent.setup();
    open(
      `/tasks/${mockups}`,
      withRelations({
        waitingOn: [
          {
            on: { _tag: "Person", personId: customer },
            followUpOn: FollowUpDate.make("2026-12-20"),
          },
          {
            on: { _tag: "Text", text: "The printer's quote" },
            followUpOn: FollowUpDate.make("2027-01-05"),
          },
          { on: { _tag: "Person", personId: stranger }, followUpOn: null },
        ],
      }),
    );
    const waiting = within(await group("Waiting on"));
    expect(await waiting.findByText("Ana")).toBeTruthy();
    expect(waiting.getByText("The printer's quote")).toBeTruthy();
    expect(waiting.getByText("Unknown person").className).toContain("text-muted-foreground");
    expect(waiting.queryAllByRole("link")).toEqual([]);
    const dates = waiting.getAllByRole("button");
    expect(
      dates.map((date) => [
        date.getAttribute("aria-label"),
        date.classList.contains("text-destructive"),
      ]),
    ).toEqual([
      ["Follow-up date: Dec 20", true],
      ["Follow-up date: Jan 5, 2027", false],
    ]);
    expect(lines(await group("Waiting on"))).toEqual([
      { dash: "0.5 3", muted: false, red: true, arrow: true },
      { dash: "0.5 3", muted: false, red: false, arrow: true },
      { dash: "0.5 3", muted: false, red: false, arrow: true },
    ]);
    await user.hover(dates[0]!);
    expect(await screen.findByText("Follow up Dec 20")).toBeTruthy();
  });

  it("keeps waited-on people in the diagram with a placeholder name, and shows no Requested by line, until the people have loaded", async () => {
    open(
      `/tasks/${mockups}`,
      fakeReads({
        ...withRelations(
          {
            waitingOn: [
              { on: { _tag: "Person", personId: customer }, followUpOn: null },
              { on: { _tag: "Text", text: "The printer's quote" }, followUpOn: null },
            ],
          },
          { requestedBy: [customer, supplier] },
        ),
        ListPeople: () => Effect.never,
      }),
    );
    const waiting = await group("Waiting on");
    expect(within(waiting).getByText("The printer's quote")).toBeTruthy();
    expect(lines(waiting)).toHaveLength(2);
    expect(waiting.querySelectorAll("[data-slot=skeleton]")).toHaveLength(1);
    expect(within(waiting).queryByText("Ana")).toBeNull();
    expect(within(waiting).queryByText("Unknown person")).toBeNull();
    expect(screen.queryByText(/Requested by/)).toBeNull();
  });

  it("opens the Details pane for a task that only waits on people, while the people load", async () => {
    open(
      `/tasks/${mockups}`,
      fakeReads({
        ...withRelations({
          waitingOn: [{ on: { _tag: "Person", personId: customer }, followUpOn: null }],
        }),
        ListPeople: () => Effect.never,
      }),
    );
    const waiting = await group("Waiting on");
    expect(lines(waiting)).toHaveLength(1);
    expect(waiting.querySelectorAll("[data-slot=skeleton]")).toHaveLength(1);
  });

  it("names a waited-on person Unknown person when the people can't be loaded", async () => {
    open(
      `/tasks/${mockups}`,
      fakeReads({
        ...withRelations({
          waitingOn: [{ on: { _tag: "Person", personId: customer }, followUpOn: null }],
        }),
        ListPeople: () => Effect.fail(offline()),
      }),
    );
    const waiting = within(await group("Waiting on"));
    expect((await waiting.findByText("Unknown person")).className).toContain(
      "text-muted-foreground",
    );
    expect(waiting.queryByText("Ana")).toBeNull();
  });

  it("labels each group with its icon, in order: Parent, Siblings, Subtasks, Blocking, Follow-ups, Relates to, Waiting on", async () => {
    const summary = (
      taskId: TaskId,
      title: string,
      parentId: TaskId | null,
    ): typeof TaskSummary.Type => ({
      ...related(taskId, title),
      priority: "p2",
      sectionId: design,
      parentId,
      labels: [],
    });
    open(
      `/tasks/${mockups}`,
      fakeReads({
        TaskContext: () => {
          const context = mockupsContext("", []);
          return Effect.succeed({
            ...context,
            task: { ...context.task, parentId: site },
            ancestors: [summary(site, "Build the site", null)],
            siblings: [summary(venue, "Book the venue", site)],
            subtree: [summary(colours, "Pick colours", mockups)],
            relations: {
              blockedBy: [related(aTask, "Order fonts")],
              blocks: [related(bTask, "Build the pages")],
              followUpOf: [{ ...related(cTask, "Plan the site"), kind: "split" }],
              followedUpBy: [{ ...related(dTask, "Fix the menu"), kind: "side effect" }],
              relatesTo: [{ projectId: errands, ...related(pages, "Buy a frame") }],
              waitingOn: [{ on: { _tag: "Text", text: "The printer's quote" }, followUpOn: null }],
            },
          });
        },
      }),
    );
    expect(
      (await connections()).getAllByRole("heading", { level: 3 }).map((heading) => [
        heading.textContent,
        heading
          .querySelector("svg[aria-hidden=true]")
          ?.classList.toString()
          .match(/tabler-icon-[a-z-]+/)?.[0],
      ]),
    ).toEqual([
      ["Parent", "tabler-icon-corner-left-up"],
      ["Siblings", "tabler-icon-arrows-horizontal"],
      ["Subtasks", "tabler-icon-sitemap"],
      ["Blocking", "tabler-icon-lock"],
      ["Follow-ups", "tabler-icon-arrow-forward"],
      ["Relates to", "tabler-icon-link"],
      ["Waiting on", "tabler-icon-hourglass"],
    ]);
  });

  it.each<[string, Partial<Relations>]>([
    ["Blocking", { blockedBy: [related(aTask, "Order fonts")] }],
    ["Blocking", { blocks: [related(aTask, "Build the pages")] }],
    ["Follow-ups", { followUpOf: [{ ...related(aTask, "Plan the site"), kind: "split" }] }],
    ["Follow-ups", { followedUpBy: [{ ...related(aTask, "Fix the menu"), kind: "replaces" }] }],
    ["Relates to", { relatesTo: [{ projectId: website, ...related(aTask, "Write the copy") }] }],
    ["Waiting on", { waitingOn: [{ on: { _tag: "Text", text: "A quote" }, followUpOn: null }] }],
  ])(
    "shows only the %s group, in the Details pane, for a task with just that relation",
    async (label, relations) => {
      open(`/tasks/${mockups}`, withRelations(relations));
      expect(
        (await connections())
          .getAllByRole("heading", { level: 3 })
          .map((heading) => heading.textContent),
      ).toEqual([label]);
    },
  );

  it("opens the relations in the Details sheet on a narrow screen", async () => {
    screenSize.wide = false;
    const user = userEvent.setup();
    open(`/tasks/${mockups}`, withRelations({ blocks: [related(cTask, "Build the pages")] }));
    await user.click(await (await page()).findByRole("button", { name: "Details" }));
    const sheet = within(await screen.findByRole("dialog", { name: "Details" }));
    expect(linksIn(sheet.getByRole("group", { name: "Blocking" }))).toEqual([
      { name: "Blocks: Build the pages, open", href: `/tasks/${cTask}/build-the-pages` },
    ]);
    expect(screen.queryByRole("complementary", { name: "Details" })).toBeNull();
  });

  it("marks a blocked task next to its title", async () => {
    open(
      `/tasks/${mockups}`,
      withRelations({ blockedBy: [related(aTask, "Order fonts")] }, { blocked: true }),
    );
    expect(await (await page()).findByText("Blocked")).toBeTruthy();
  });
  it("leaves the Blocked marker off when the task isn't blocked", async () => {
    open(
      `/tasks/${mockups}`,
      withRelations(
        { blockedBy: [related(aTask, "Order fonts", "completed")] },
        { blocked: false },
      ),
    );
    await (await connections()).findByRole("group", { name: "Blocking" });
    expect(screen.queryByText("Blocked")).toBeNull();
  });
  it("lists who requested the task at the top of the Details pane, not under its title", async () => {
    open(`/tasks/${mockups}`, withRelations({}, { requestedBy: [customer, supplier, stranger] }));
    const details = within(await screen.findByRole("complementary", { name: "Details" }));
    const requested = await details.findByRole("list", { name: "Requested by" });
    expect(
      within(requested)
        .getAllByRole("listitem")
        .map((chip) => chip.textContent),
    ).toEqual(["Ana", "Ben", "Unknown person"]);
    expect(within(requested).getByText("Ana").closest("[data-slot=badge]")).not.toBeNull();
    expect(within(requested).getByText("Unknown person").className).toContain(
      "text-muted-foreground",
    );
    expect(details.getAllByRole("list")[0]).toBe(requested);
    expect((await page()).queryByText(/Requested by/)).toBeNull();
  });
  it("puts Requested by in the Details sheet on a narrow screen", async () => {
    screenSize.wide = false;
    const user = userEvent.setup();
    open(`/tasks/${mockups}`, withRelations({}, { requestedBy: [customer] }));
    await user.click(await (await page()).findByRole("button", { name: "Details" }));
    const sheet = within(await screen.findByRole("dialog", { name: "Details" }));
    const requested = await sheet.findByRole("list", { name: "Requested by" });
    expect(within(requested).getByText("Ana")).toBeTruthy();
    expect(screen.queryByRole("complementary", { name: "Details" })).toBeNull();
  });
  it("leaves Requested by off when nobody requested the task", async () => {
    open(`/tasks/${mockups}`, withRelations({}));
    await screen.findByRole("heading", { level: 1, name: "Draw mockups" });
    expect(screen.queryByText(/Requested by/)).toBeNull();
  });
});

describe("note times", () => {
  const now = Date.parse("2026-06-10T12:00:00.000Z");
  const minutes = (n: number) => n * 60 * 1000;
  const note = (
    id: string,
    body: string,
    fields: Partial<TaskContextResult["notes"][number]> = {},
  ): TaskContextResult["notes"][number] => ({
    noteId: NoteId.make(id),
    body,
    late: false,
    attachments: [],
    fyi: null,
    replacedBy: null,
    addedAt: null,
    editedAt: null,
    ...fields,
  });
  const ago = (ms: number) => DateTime.makeUnsafe(now - ms);
  const openWith = (notes: TaskContextResult["notes"]) =>
    open(
      `/tasks/${mockups}`,
      fakeReads({ TaskContext: () => Effect.succeed(mockupsContext("", notes)) }),
    );
  it("refreshes relative times while the page is open", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"], now });
    openWith([note(note1, "Shared the first sketch", { addedAt: ago(0) })]);
    const main = await page();
    expect(await main.findByText("just now")).toBeTruthy();
    act(() => vi.advanceTimersByTime(minutes(2)));
    expect(main.getByText("2 minutes ago")).toBeTruthy();
  });
});

describe("replaced notes", () => {
  const added = (iso: string) => DateTime.makeUnsafe(iso);
  const version = (
    noteId: NoteId,
    body: string,
    replacedBy: NoteId | null,
    addedAt: string,
  ): TaskContextResult["notes"][number] => ({
    noteId,
    body,
    late: false,
    attachments: [],
    fyi: null,
    replacedBy,
    addedAt: added(addedAt),
    editedAt: null,
  });
  const notes: TaskContextResult["notes"] = [
    version(blue, "Use the blue palette", teal, "2026-06-01T09:00:00.000Z"),
    version(fonts, "Fonts are settled", null, "2026-06-02T09:00:00.000Z"),
    version(teal, "Use the teal palette", green, "2026-06-03T09:00:00.000Z"),
    version(green, "Use the green palette", null, "2026-06-04T09:00:00.000Z"),
  ];
  const reads = () => fakeReads({ TaskContext: () => Effect.succeed(mockupsContext("", notes)) });
  const entryOf = async (text: string) => {
    const list = within(await screen.findByRole("list", { name: "Activity" }));
    return within(timelineItemOf(await list.findByText(text)));
  };

  it("collapses each to a muted line at its own entry, with Show and Hide", async () => {
    const user = userEvent.setup();
    open(`/tasks/${mockups}`, reads());
    const list = within(await screen.findByRole("list", { name: "Activity" }));
    expect(await list.findByText("Use the green palette")).toBeTruthy();
    expect(list.getByText("Fonts are settled")).toBeTruthy();
    expect(list.queryByText("Use the teal palette")).toBeNull();
    expect(list.queryByText("Use the blue palette")).toBeNull();
    const collapsed = list.getAllByText("Replaced note");
    expect(collapsed).toHaveLength(2);
    for (const line of collapsed) expect(line.className).toContain("text-muted-foreground");

    const teal = within(timelineItemOf(found(collapsed[0], "replaced note")));
    const show = teal.getByRole("button", { name: "Show" });
    expect(show.getAttribute("aria-expanded")).toBe("false");
    await user.click(show);
    const body = teal.getByText("Use the teal palette");
    expect(body.closest("[data-slot=card]")?.classList).toContain("text-muted-foreground");
    const hide = teal.getByRole("button", { name: "Hide" });
    expect(hide.getAttribute("aria-expanded")).toBe("true");
    await user.click(hide);
    expect(teal.queryByText("Use the teal palette")).toBeNull();
    expect(
      (await entryOf("Use the green palette")).queryByRole("button", { name: "Show" }),
    ).toBeNull();
  });

  it("has no view option for them, and loads old links that asked for them", async () => {
    open(`/tasks/${mockups}?outdated=show`, reads());
    const list = within(await screen.findByRole("list", { name: "Activity" }));
    await list.findByText("Use the green palette");
    expect(list.getAllByText("Replaced note")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "View options" })).toBeNull();
    expect(screen.queryByRole("list", { name: "Earlier versions" })).toBeNull();
  });
});

describe("references", () => {
  const brandSite = ReferenceId.make("62ced6f1-7164-4816-b31d-0c0b879ed22a");
  const quote = ReferenceId.make("91a0c644-ae9b-4ef9-9faf-13f7c7aa85e8");
  const oldGuide = ReferenceId.make("7050698c-d478-4a00-ad20-c2cd8e558dff");
  const logoShot = AttachmentId.make("bb636218-6a2f-428a-8393-c659cc53fcc1");
  const guidePdf = AttachmentId.make("9b938c6d-a8fd-4292-a3d2-946378b44706");
  const reference = (
    referenceId: ReferenceId,
    title: string,
    details: Partial<Reference> = {},
  ): Reference => ({
    referenceId,
    title,
    url: null,
    body: null,
    files: [],
    late: false,
    removed: false,
    ...details,
  });
  const file = (attachmentId: AttachmentId, fileName: string, contentType: string) => ({
    attachmentId,
    fileName,
    contentType,
    size: 1024,
    deleted: false,
  });
  const brand = reference(brandSite, "Brand website", {
    url: "https://brand.example/about",
    body: "Fresh bread, **baked daily**.",
    files: [
      file(logoShot, "logo.png", "image/png"),
      file(guidePdf, "brand guide.pdf", "application/pdf"),
    ],
  });
  const printerQuote = reference(quote, "Printer's quote", { body: "Total: 1,200", late: true });
  const removed = reference(oldGuide, "Old brand guide", {
    url: "https://brand.example/old-guide",
    body: "Superseded",
    files: [{ ...file(guidePdf, "old guide.pdf", "application/pdf"), deleted: true }],
    removed: true,
  });
  const withReferences = (
    references: ReadonlyArray<Reference>,
    notes: TaskContextResult["notes"] = [],
  ) =>
    fakeReads({
      TaskContext: () =>
        Effect.succeed({ ...mockupsContext("Sketch the home page first.", notes), references }),
    });
  const section = (main: ReturnType<typeof within>) =>
    main.getByRole("region", { name: "References" });
  const cardOf = (text: HTMLElement) => text.closest<HTMLElement>("[data-slot=card]");

  it("opens a reference's image in the dialog, keeping its PDF a plain link", async () => {
    const user = userEvent.setup();
    open(`/tasks/${mockups}`, withReferences([brand]));
    const main = await page();
    await user.click(await main.findByRole("link", { name: "View logo.png" }));
    const dialog = within(await screen.findByRole("dialog", { name: "logo.png" }));
    expect(dialog.getByRole("img", { name: "logo.png" }).getAttribute("src")).toBe(
      `/attachments/u-ana/${website}/${mockups}/${logoShot}`,
    );
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const guide = within(section(main)).getByRole("link", { name: "brand guide.pdf" });
    expect(guide.getAttribute("target")).toBe("_blank");
  });

  it("lists each reference as a card below the description and above the activity", async () => {
    open(`/tasks/${mockups}`, withReferences([brand, printerQuote]));
    const main = await page();
    await main.findByText("Brand website");
    const references = section(main);
    expect(references.querySelector("h2")?.textContent).toBe("References · 2");
    const description = main.getByRole("region", { name: "Description" });
    const activity = main.getByRole("region", { name: "Activity" });
    expect(
      description.compareDocumentPosition(references) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      references.compareDocumentPosition(activity) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const items = Array.from(
      within(references)
        .getByRole("list", { name: "References" })
        .querySelectorAll<HTMLElement>(":scope > li"),
    );
    expect(items).toHaveLength(2);
    const [brandItem, quoteItem] = items.map((item) => within(item));

    const link = brandItem!.getByRole("link", { name: /Brand website/ });
    expect(link.getAttribute("href")).toBe("https://brand.example/about");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener");
    expect(iconsIn(link)).toEqual(["tabler-icon-external-link"]);
    expect(iconsIn(cardOf(link))).toContain("tabler-icon-bookmark");
    expect(brandItem!.getByText("baked daily").tagName).toBe("STRONG");
    expect(
      brandItem!
        .getAllByRole("img")
        .map((img) => [img.getAttribute("alt"), img.getAttribute("src")]),
    ).toEqual([["logo.png", `/attachments/u-ana/${website}/${mockups}/${logoShot}`]]);
    expect(brandItem!.getByRole("link", { name: "brand guide.pdf" }).getAttribute("href")).toBe(
      `/attachments/u-ana/${website}/${mockups}/${guidePdf}`,
    );
    expect(brandItem!.queryByText("after completion")).toBeNull();

    expect(quoteItem!.queryByRole("link")).toBeNull();
    expect(iconsIn(cardOf(quoteItem!.getByText("Printer's quote")))).toEqual([
      "tabler-icon-bookmark",
    ]);
    expect(quoteItem!.getByText("Total: 1,200")).toBeTruthy();
    expect(quoteItem!.getByText("after completion")).toBeTruthy();
    expect(main.queryByRole("button", { name: "Remove reference" })).toBeNull();
  });

  it("hides the section, and View options, when the task has no references to show", async () => {
    open(`/tasks/${mockups}`, withReferences([]));
    const main = await page();
    await main.findByRole("list", { name: "Activity" });
    expect(main.queryByRole("region", { name: "References" })).toBeNull();
    expect(screen.queryByRole("button", { name: "View options" })).toBeNull();
  });

  it("hides removed references by default, and shows them muted from View options, remembering it in the URL", async () => {
    const user = userEvent.setup();
    const history = createMemoryHistory({ initialEntries: [`/tasks/${mockups}`] });
    render(<App reads={withReferences([brand, removed])} history={history} />);
    const main = await page();
    await main.findByText("Brand website");
    expect(section(main).querySelector("h2")?.textContent).toBe("References · 1");
    expect(main.queryByText("Old brand guide")).toBeNull();

    await user.click(screen.getByRole("button", { name: "View options" }));
    expect(screen.queryByRole("menuitemcheckbox", { name: "Show out-of-date notes" })).toBeNull();
    const showRemoved = await screen.findByRole("menuitemcheckbox", {
      name: "Show removed references",
    });
    expect(showRemoved.getAttribute("aria-checked")).toBe("false");
    await user.click(showRemoved);
    const title = await main.findByText("Old brand guide");
    expect(history.location.search).toBe("?removed=show");
    expect(section(main).querySelector("h2")?.textContent).toBe("References · 2");
    const card = cardOf(title);
    expect(card?.classList).toContain("text-muted-foreground");
    expect(within(card!).getByText("removed")).toBeTruthy();
    const link = within(card!).getByRole("link", { name: /Old brand guide/ });
    expect(link.getAttribute("href")).toBe("https://brand.example/old-guide");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(within(card!).queryByRole("link", { name: "old guide.pdf" })).toBeNull();
    expect(cardOf(main.getByText("Brand website"))?.classList).not.toContain(
      "text-muted-foreground",
    );
    expect(within(cardOf(main.getByText("Brand website"))!).queryByText("removed")).toBeNull();
  });

  it("shows only removed references when every one is removed, from View options", async () => {
    const user = userEvent.setup();
    open(`/tasks/${mockups}`, withReferences([removed]));
    const main = await page();
    await main.findByRole("list", { name: "Activity" });
    expect(main.queryByRole("region", { name: "References" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "View options" }));
    await user.click(
      await screen.findByRole("menuitemcheckbox", { name: "Show removed references" }),
    );
    expect(await main.findByText("Old brand guide")).toBeTruthy();
    expect(section(main).querySelector("h2")?.textContent).toBe("References · 1");
  });
});

describe("fresh data", () => {
  it("reads the project again when the window gets focus back", async () => {
    const outline = vi.fn(fakeReads().ProjectOutline);
    open(`/projects/${website}`, fakeReads({ ProjectOutline: outline }));
    expect(await (await page()).findByText("Draw mockups")).toBeTruthy();
    const before = outline.mock.calls.length;
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    await waitFor(() => expect(outline.mock.calls.length).toBeGreaterThan(before));
  });
});
