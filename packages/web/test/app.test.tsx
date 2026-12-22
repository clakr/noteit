import { NoAccess } from "@noteit/domain/project/no-access.rejection";
import { ProjectId } from "@noteit/domain/project/project.id";
import { SectionId } from "@noteit/domain/project/section.id";
import { NoteId } from "@noteit/domain/note/note.id";
import { Unauthorized } from "@noteit/domain/session.middleware";
import type { Outline } from "@noteit/domain/project/project-outline.query";
import type { TaskContextResult } from "@noteit/domain/task/task-context.query";
import { TaskId } from "@noteit/domain/task/task.id";
import type { CopiedProfile } from "@noteit/domain/user/profile";
import { UserId } from "@noteit/domain/user/user.id";
import { createMemoryHistory } from "@tanstack/react-router";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as Effect from "effect/Effect";
import { RpcClientDefect, RpcClientError } from "effect/rpc/RpcClientError";
import { afterEach, describe, expect, it } from "vitest";
import type { NoteitReads } from "../src/noteit-reads.ts";
import { THEME_STORAGE_KEY } from "../src/components/theme-provider.tsx";
import { App } from "../src/router.tsx";

// jsdom has no scrolling; TanStack Router restores scroll after each navigation.
window.scrollTo = () => {};
// jsdom has no media queries; the sidebar reads one to switch to its mobile sheet, and the
// theme follows the system's colour scheme.
const systemColourScheme = Object.assign(new EventTarget(), { dark: false });
const setSystemDark = (dark: boolean) => {
  systemColourScheme.dark = dark;
  systemColourScheme.dispatchEvent(new Event("change"));
};
window.matchMedia = (query) => {
  const colourScheme = query === "(prefers-color-scheme: dark)";
  return {
    get matches() {
      return colourScheme && systemColourScheme.dark;
    },
    media: query,
    onchange: null,
    addEventListener: (type: string, listener: EventListenerOrEventListenerObject | null) => {
      if (colourScheme) systemColourScheme.addEventListener(type, listener);
    },
    removeEventListener: (type: string, listener: EventListenerOrEventListenerObject | null) => {
      systemColourScheme.removeEventListener(type, listener);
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
const website = ProjectId.make("p-website");
const design = SectionId.make("s-design");
const launch = SectionId.make("s-launch");
const mockups = TaskId.make("t-mockups");
const colours = TaskId.make("t-colours");
const triage = TaskId.make("t-triage");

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
  requestedBy: [],
  waitingOn: [],
  blockedBy: [],
  followUpOf: [],
  relatesTo: [],
  revisitOn: null,
});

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
    requestedBy: [],
    blocked: false,
    completion: null,
  },
  ancestors: [],
  subtree: [],
  relations: {
    blockedBy: [],
    blocks: [],
    followUpOf: [],
    followedUpBy: [],
    relatesTo: [],
    waitingOn: [],
  },
  notes,
  openFyis: [],
  activity: { entries: [], cursor: null },
});

const fakeReads = (overrides: Partial<NoteitReads> = {}): NoteitReads => ({
  WhoAmI: () =>
    Effect.succeed({ userId: ana, client: { id: "noteit-web", name: "noteit web app" } }),
  ListProjects: () =>
    Effect.succeed({
      projects: [
        { projectId: website, name: "Website" },
        { projectId: ProjectId.make("p-errands"), name: "Errands" },
      ],
    }),
  ProjectOutline: () =>
    Effect.succeed({
      project: { id: website, name: "Website" },
      sections: [
        { id: design, name: "Design" },
        { id: launch, name: "Launch" },
      ],
      tasks: [
        outlineTask(mockups, "Draw mockups", "in progress", design, null),
        outlineTask(colours, "Pick colours", "completed", design, mockups),
        outlineTask(triage, "Triage the inbox", "open", null, null),
      ],
    }),
  TaskContext: () =>
    Effect.succeed(
      mockupsContext("Sketch the **home** page first.", [
        {
          noteId: NoteId.make("n-1"),
          body: "Shared the first sketch with the team.",
          late: false,
          attachments: [],
          fyi: null,
          replacedBy: null,
        },
      ]),
    ),
  ...overrides,
});

const open = (path: string, reads: NoteitReads) =>
  render(<App reads={reads} history={createMemoryHistory({ initialEntries: [path] })} />);

const treeItem = (name: string) =>
  screen
    .getAllByRole("treeitem")
    .find((item) => item.querySelector("[data-slot=tree-label]")?.textContent?.includes(name));

const page = async () => within(await screen.findByRole("main"));

const sidebar = async () => {
  await screen.findByRole("main");
  const nav = document.querySelector<HTMLElement>("[data-slot=sidebar]");
  expect(nav).not.toBeNull();
  return within(nav!);
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  setSystemDark(false);
});

describe("signed out", () => {
  it("shows only the sign-in page, which returns to the page that was opened", async () => {
    open(
      "/spaces/u-ana/projects/p-website",
      fakeReads({ WhoAmI: () => Effect.fail(new Unauthorized()) }),
    );
    expect(await screen.findByRole("heading", { name: "Sign in to noteit" })).toBeTruthy();
    const signIn = screen.getByRole("link", { name: "Sign in with GitHub" });
    const start = new URL(signIn.getAttribute("href") ?? "", "https://noteit.example");
    expect(start.pathname).toBe("/browser-sign-in");
    expect(start.searchParams.get("provider")).toBe("github");
    expect(start.searchParams.get("returnTo")).toBe("/spaces/u-ana/projects/p-website");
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
      "/spaces/u-ana/projects/p-website",
    );
    expect(main.getByRole("link", { name: "Errands" })).toBeTruthy();
  });

  it("says when there are no projects", async () => {
    open("/", fakeReads({ ListProjects: () => Effect.succeed({ projects: [] }) }));
    expect(await (await page()).findByText("No projects yet")).toBeTruthy();
    expect((await sidebar()).getByText("No projects yet")).toBeTruthy();
  });

  it("says when the projects didn't load, and loads them on retry", async () => {
    let calls = 0;
    open(
      "/",
      fakeReads({
        ListProjects: () =>
          ++calls === 1
            ? Effect.fail(offline())
            : Effect.succeed({ projects: [{ projectId: website, name: "Website" }] }),
      }),
    );
    const main = await page();
    expect(await main.findByText("This didn't load.")).toBeTruthy();
    expect(
      (await sidebar()).getByRole("button", { name: "Projects didn't load. Retry" }),
    ).toBeTruthy();
    await userEvent.click(main.getByRole("button", { name: "Retry" }));
    expect(await main.findByRole("link", { name: "Website" })).toBeTruthy();
    expect((await sidebar()).getByRole("link", { name: "Website" })).toBeTruthy();
  });
});

describe("sidebar", () => {
  it("lists the space's projects, linking to each and marking the open one", async () => {
    open("/spaces/u-ana/projects/p-website", fakeReads());
    const nav = await sidebar();
    await nav.findByRole("link", { name: "Website" });
    expect(nav.getByRole("link", { name: "noteit" }).getAttribute("href")).toBe("/");
    const website = nav.getByRole("link", { name: "Website" });
    const errands = nav.getByRole("link", { name: "Errands" });
    expect(website.getAttribute("href")).toBe("/spaces/u-ana/projects/p-website");
    expect(errands.getAttribute("href")).toBe("/spaces/u-ana/projects/p-errands");
    expect(website.hasAttribute("data-active")).toBe(true);
    expect(errands.hasAttribute("data-active")).toBe(false);
  });

  it("opens a project from the sidebar", async () => {
    const user = userEvent.setup();
    open("/", fakeReads());
    const nav = await sidebar();
    await user.click(await nav.findByRole("link", { name: "Website" }));
    expect(await screen.findByRole("heading", { name: "Website" })).toBeTruthy();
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

  it("shows the signed-in user's handle and email in the user menu, with their initials until the avatar loads", async () => {
    open("/", signedInAs(anaProfile));
    const nav = await sidebar();
    const menu = await nav.findByRole("button", { name: /@ana/ });
    expect(within(menu).getByText("ana@example.com")).toBeTruthy();
    expect(within(menu).getByText("AD")).toBeTruthy();
    expect(within(menu).queryByText("Signed in")).toBeNull();
    expect(within(menu).queryByText("noteit web app")).toBeNull();
  });

  it("shows only the handle when the user has no public email", async () => {
    open("/", signedInAs({ ...anaProfile, email: null }));
    const nav = await sidebar();
    const menu = await nav.findByRole("button", { name: /@ana/ });
    expect(menu.textContent).toBe("AD@ana");
  });

  it("shows the display name for a profile copied before handles", async () => {
    open("/", signedInAs({ name: "Ana Diaz", avatarUrl: null }));
    const nav = await sidebar();
    const menu = await nav.findByRole("button", { name: /Ana Diaz/ });
    expect(within(menu).queryByText("Signed in")).toBeNull();
  });

  it("opens the user menu on the user's name, handle and email", async () => {
    const user = userEvent.setup();
    open("/", signedInAs(anaProfile));
    const nav = await sidebar();
    await user.click(await nav.findByRole("button", { name: /@ana/ }));
    const menu = within(await screen.findByRole("menu"));
    const header = within(menu.getAllByRole("group")[0]!);
    expect(header.getByText("Ana Diaz")).toBeTruthy();
    expect(header.getByText("@ana")).toBeTruthy();
    expect(header.getByText("ana@example.com")).toBeTruthy();
    expect(header.getByText("AD")).toBeTruthy();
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
  it("shows sections, tasks and subtasks with their status, expanding and collapsing", async () => {
    const user = userEvent.setup();
    open("/spaces/u-ana/projects/p-website", fakeReads());
    expect(await screen.findByRole("heading", { name: "Website" })).toBeTruthy();
    expect(screen.getByRole("tree")).toBeTruthy();

    const triageRow = treeItem("Triage the inbox");
    expect(triageRow).toBeDefined();
    expect(within(triageRow!).getByRole("img", { name: "Open" })).toBeTruthy();
    expect(within(triageRow!).getByText("open")).toBeTruthy();

    expect(treeItem("Design")).toBeDefined();
    expect(within(treeItem("Launch")!).getByText("No tasks")).toBeTruthy();

    const mockupsRow = treeItem("Draw mockups");
    expect(within(mockupsRow!).getByText("in progress")).toBeTruthy();
    expect(treeItem("Pick colours")).toBeUndefined();

    await user.click(mockupsRow!.querySelector("[data-slot=tree-indicator]")!);
    const coloursRow = await waitFor(() => {
      const row = treeItem("Pick colours");
      expect(row).toBeDefined();
      return row!;
    });
    expect(within(coloursRow).getByRole("img", { name: "Done" })).toBeTruthy();
    expect(within(coloursRow).getByText("completed")).toBeTruthy();

    mockupsRow!.focus();
    await user.keyboard("{ArrowLeft}");
    await waitFor(() => expect(treeItem("Pick colours")).toBeUndefined());
    await user.keyboard("{ArrowRight}");
    await waitFor(() => expect(treeItem("Pick colours")).toBeDefined());

    const designRow = treeItem("Design")!;
    await user.click(designRow.querySelector("[data-slot=tree-indicator]")!);
    await waitFor(() => expect(treeItem("Draw mockups")).toBeUndefined());
  });

  it("opens a task from the tree", async () => {
    const user = userEvent.setup();
    open("/spaces/u-ana/projects/p-website", fakeReads());
    await screen.findByRole("tree");
    await user.click(screen.getByText("Draw mockups"));
    expect(await screen.findByRole("heading", { name: "Draw mockups" })).toBeTruthy();
  });

  it("says when a project has nothing in it", async () => {
    open(
      "/spaces/u-ana/projects/p-website",
      fakeReads({
        ProjectOutline: () =>
          Effect.succeed({ project: { id: website, name: "Website" }, sections: [], tasks: [] }),
      }),
    );
    expect(await screen.findByText("No sections or tasks yet")).toBeTruthy();
  });

  it("refuses another user's project", async () => {
    open(
      "/spaces/u-ben/projects/p-website",
      fakeReads({
        ProjectOutline: ({ spaceId }) => Effect.fail(new NoAccess({ spaceId, yourUserId: ana })),
      }),
    );
    expect(await screen.findByText("You don't have access to this project.")).toBeTruthy();
  });
});

describe("task page", () => {
  it("shows the task's description and notes", async () => {
    open("/spaces/u-ana/projects/p-website/tasks/t-mockups", fakeReads());
    expect(await screen.findByRole("heading", { name: "Draw mockups" })).toBeTruthy();
    expect(screen.getByText("in progress")).toBeTruthy();
    expect(screen.getByText("Sketch the **home** page first.")).toBeTruthy();
    expect(screen.getByText("Shared the first sketch with the team.")).toBeTruthy();
    expect((await page()).getByRole("link", { name: "Website" }).getAttribute("href")).toBe(
      "/spaces/u-ana/projects/p-website",
    );
  });

  it("says when a task has no description or notes", async () => {
    open(
      "/spaces/u-ana/projects/p-website/tasks/t-mockups",
      fakeReads({ TaskContext: () => Effect.succeed(mockupsContext("", [])) }),
    );
    expect(await screen.findByText("No description.")).toBeTruthy();
    expect(screen.getByText("No notes yet.")).toBeTruthy();
  });

  it("says when the task didn't load", async () => {
    open(
      "/spaces/u-ana/projects/p-website/tasks/t-mockups",
      fakeReads({ TaskContext: () => Effect.fail(offline()) }),
    );
    expect(await screen.findByText("This didn't load.")).toBeTruthy();
  });
});
