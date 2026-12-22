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

  it("names the user by their GitHub name, with their avatar", async () => {
    answering({
      id: 1001,
      login: "ana",
      name: "Ana Diaz",
      avatar_url: "https://avatars.example/u/1001",
    });
    expect(await identify()).toEqual({
      _tag: "SignedIn",
      id: "1001",
      profile: { name: "Ana Diaz", avatarUrl: "https://avatars.example/u/1001" },
    });
  });

  it("falls back to the login when the user set no name", async () => {
    for (const name of [null, "", "  "]) {
      answering({ id: 1001, login: "ana", name, avatar_url: "https://avatars.example/u/1001" });
      expect(await identify()).toEqual({
        _tag: "SignedIn",
        id: "1001",
        profile: { name: "ana", avatarUrl: "https://avatars.example/u/1001" },
      });
    }
  });
});
