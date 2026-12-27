#!/usr/bin/env node
import { spawn } from "node:child_process";
import * as Domain from "@alchemy.run/domain";
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as Clock from "effect/Clock";
import * as Console from "effect/Console";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import { apiCommand } from "./api-command.ts";
import { attachCommand } from "./attach-command.ts";
import { referenceCommand } from "./reference-command.ts";
import { readCredentials, removeCredentials, writeCredentials } from "./credential-store.ts";
import { harnessSession, withHarnessSession } from "./harness-session.ts";
import { NodeLoopback } from "./node-loopback.ts";
import { type Http, login, LoginFailed, refresh } from "./oauth-client.ts";

const http: Http = (request) => fetch(request);
const now = Clock.currentTimeMillis;

const RefreshMargin = Duration.minutes(1);

const openBrowser = (url: string) =>
  Effect.gen(function* () {
    yield* Console.log(`Sign in in your browser. If it doesn't open, go to:\n${url}`);
    yield* Effect.sync(() => {
      const opener =
        process.platform === "darwin"
          ? "open"
          : process.platform === "win32"
            ? "explorer"
            : "xdg-open";
      spawn(opener, [url], { detached: true, stdio: "ignore" })
        .on("error", () => {})
        .unref();
    });
  });

const signedIn = readCredentials.pipe(
  Effect.flatMap(
    Option.match({
      onNone: () =>
        Effect.fail(
          new LoginFailed({ message: "Not signed in: run `noteit login --url <server url>`." }),
        ),
      onSome: Effect.succeed,
    }),
  ),
);

const freshCredentials = Effect.gen(function* () {
  const credentials = yield* signedIn;
  if (credentials.expiresAt - Duration.toMillis(RefreshMargin) > (yield* now)) return credentials;
  const refreshed = yield* refresh({ credentials, http, now });
  yield* writeCredentials(refreshed);
  return refreshed;
});

const loginCommand = Command.make(
  "login",
  { url: Flag.String("url").pipe(Flag.withDescription("The noteit server's URL.")) },
  ({ url }) =>
    Effect.gen(function* () {
      const loopback = yield* NodeLoopback;
      const credentials = yield* login({ url, http, loopback, openBrowser, now });
      yield* writeCredentials(credentials);
      yield* Console.log(`Signed in to ${credentials.url}.`);
    }).pipe(Effect.scoped),
).pipe(
  Command.withDescription(
    "Sign in through your browser, as this CLI's own OAuth client. The first sign-in creates your account.",
  ),
);

const logoutCommand = Command.make("logout", {}, () =>
  removeCredentials.pipe(Effect.andThen(Console.log("Signed out."))),
).pipe(Command.withDescription("Forget this machine's sign-in."));

const SignedInHttpClient = Layer.effect(
  HttpClient.HttpClient,
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const { accessToken } = yield* freshCredentials;
    const session = yield* harnessSession;
    return client.pipe(
      HttpClient.mapRequest(HttpClientRequest.bearerToken(accessToken)),
      HttpClient.mapRequest(withHarnessSession(session)),
    );
  }),
).pipe(Layer.provide(FetchHttpClient.layer));

const SignedInProtocol = Layer.unwrap(
  signedIn.pipe(Effect.map(({ url }) => Domain.protocolHttp(`${url}/mcp/rpc`))),
).pipe(Layer.provide(SignedInHttpClient));

const signedInApiCommand = apiCommand.pipe(Command.provide(SignedInProtocol));

const UploadLayers = Layer.mergeAll(
  SignedInProtocol,
  FetchHttpClient.layer,
  SecureRandom.layerWebCrypto,
);

const signedInAttachCommand = attachCommand.pipe(Command.provide(UploadLayers));

const signedInReferenceCommand = referenceCommand.pipe(Command.provide(UploadLayers));

const noteit = Command.make("noteit").pipe(
  Command.withDescription(
    "noteit, from the command line. Start with `noteit login --url <server url>`.",
  ),
  Command.withSubcommands([
    loginCommand,
    logoutCommand,
    signedInApiCommand,
    signedInAttachCommand,
    signedInReferenceCommand,
  ]),
);

Command.run(noteit, { version: "0.0.0" }).pipe(
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain,
);
