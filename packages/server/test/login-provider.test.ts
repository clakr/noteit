import { afterEach, describe, expect, it, vi } from "vitest";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import { GitHubLoginProvider } from "../src/auth/github-login-provider.ts";
import { LoginProviderId } from "../src/auth/login-provider.ts";

describe("LoginProviderId", () => {
  it("takes only characters that are safe in a URL and a form value", () => {
    expect(Schema.is(LoginProviderId)("github")).toBe(true);
    for (const unsafe of ["", "git hub", "a/b", "a?b", "a&b", "a:b"])
      expect(Schema.is(LoginProviderId)(unsafe)).toBe(false);
  });
});

describe("GitHubLoginProvider", () => {
  const github = GitHubLoginProvider({
    clientId: "<client id>",
    clientSecret: Redacted.make("<client secret>"),
  });

  const answering = (user: unknown) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) =>
        String(input).startsWith("https://github.com/")
          ? Response.json({ access_token: "<token>" })
          : Response.json(user),
      ),
    );

  const identify = () =>
    github.identify({ code: "<code>", codeVerifier: "<verifier>", redirectUri: "<callback>" });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("copies the user's GitHub name, login, public email and avatar", async () => {
    answering({
      id: 1001,
      login: "octocat",
      name: "Mona Octocat",
      email: "octocat@example.com",
      avatar_url: "https://avatars.example/u/1001",
    });
    expect(await identify()).toEqual({
      _tag: "SignedIn",
      id: "1001",
      profile: {
        name: "Mona Octocat",
        handle: "octocat",
        email: "octocat@example.com",
        avatarUrl: "https://avatars.example/u/1001",
      },
    });
  });

  it("falls back to the login when the user set no name", async () => {
    for (const name of [null, "", "  "]) {
      answering({
        id: 1001,
        login: "octocat",
        name,
        email: null,
        avatar_url: "https://avatars.example/u/1001",
      });
      expect(await identify()).toEqual({
        _tag: "SignedIn",
        id: "1001",
        profile: {
          name: "octocat",
          handle: "octocat",
          email: null,
          avatarUrl: "https://avatars.example/u/1001",
        },
      });
    }
  });

  it("copies no email when the user keeps theirs private", async () => {
    for (const email of [{ email: null }, {}]) {
      answering({
        id: 1001,
        login: "octocat",
        name: "Mona Octocat",
        avatar_url: "https://avatars.example/u/1001",
        ...email,
      });
      const identity = await identify();
      expect(identity._tag === "SignedIn" && identity.profile.email).toBeNull();
    }
  });

  it("asks GitHub only for the token and the user", async () => {
    answering({
      id: 1001,
      login: "octocat",
      name: null,
      email: null,
      avatar_url: "https://avatars.example/u/1001",
    });
    await identify();
    expect(vi.mocked(fetch).mock.calls.map(([input]) => String(input))).toEqual([
      "https://github.com/login/oauth/access_token",
      "https://api.github.com/user",
    ]);
  });
});
