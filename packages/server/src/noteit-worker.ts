import * as Cloudflare from "@alchemy.run/cloudflare";
import * as DomainCloudflare from "@alchemy.run/domain/Cloudflare";
import { AgentApi } from "@noteit/domain/agent-api.api";
import { Noteit, NoteitHandlers } from "@noteit/domain/noteit.model";
import { PeopleLookupLive } from "@noteit/domain/people-lookup.middleware";
import { RejectionRecorderLive } from "@noteit/domain/rejection-recorder.middleware";
import { UploadCheckLive } from "@noteit/domain/upload-check.middleware";
import { SignInApi } from "@noteit/domain/sign-in-api.api";
import type { LoginIdentityId } from "@noteit/domain/user/login-identity.id";
import { UserId } from "@noteit/domain/user/user.id";
import * as Model from "@alchemy.run/domain/Model";
import type { RuntimeContext } from "alchemy/RuntimeContext";
import { McpProtocol, McpServer } from "effect/ai";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import type * as Scope from "effect/Scope";
import { AgentMcp } from "./agent-mcp.ts";
import { GitHubLoginProvider } from "./auth/github-login-provider.ts";
import { R2AttachmentFiles, R2UploadStorage } from "./r2-attachments.ts";
import { logRequest } from "./request-log.ts";
import { SessionLive } from "./session.ts";

const NoteitLive = Layer.mergeAll(PeopleLookupLive, RejectionRecorderLive, UploadCheckLive).pipe(
  Layer.provideMerge(Noteit.layer(NoteitHandlers)),
  Layer.provide(DomainCloudflare.layerDurableObjects()),
  Layer.provide(Layer.mergeAll(R2UploadStorage, R2AttachmentFiles)),
  Layer.provide(Cloudflare.R2.ReadWriteBucketBinding),
);

const NoteitMcp = AgentMcp.pipe(
  Layer.provide(
    McpServer.layerHttpRequestScoped({
      name: "noteit",
      version: "0.0.0",
      path: "/mcp",
      protocols: [McpProtocol.v2026_07_28],
    }),
  ),
);

export const OAuthKV = Cloudflare.KV.Namespace("OAuthKV");

/** Sign-in and registration: 30 requests a minute per IP. Cloudflare takes the period in seconds. */
const SignInRateLimit = {
  namespaceId: 3001,
  simple: { limit: 30, period: 60 },
} as const;

export default class NoteitWorker extends Cloudflare.Worker<NoteitWorker>()(
  "NoteitWorker",
  {
    main: import.meta.url,
    workersDev: { enabled: true, previewsEnabled: false },
  },
  Effect.gen(function* () {
    const kv = yield* Cloudflare.KV.ReadWriteNamespace(OAuthKV);
    const signInLimit = yield* Cloudflare.RateLimit("SIGN_IN_RATE_LIMIT", SignInRateLimit);
    const github = GitHubLoginProvider({
      clientId: yield* Config.String("GITHUB_CLIENT_ID"),
      clientSecret: yield* Config.Redacted("GITHUB_CLIENT_SECRET"),
    });
    const mcp = yield* HttpRouter.toHttpEffect(NoteitMcp).pipe(Effect.orDie);
    const rpc = (yield* AgentApi).fetch;
    const modelServices = yield* Effect.context<Model.Internals>();

    return {
      fetch: Effect.gen(function* () {
        const runInRequest = Effect.runPromiseWith(
          yield* Effect.context<
            HttpServerRequest.HttpServerRequest | RuntimeContext | Scope.Scope
          >(),
        );
        const request = yield* HttpServerRequest.HttpServerRequest;
        const web = yield* HttpServerRequest.toWeb(request).pipe(Effect.orDie);
        const path = new URL(web.url).pathname;

        const api = (forwarded: Request) =>
          runInRequest(
            (new URL(forwarded.url).pathname.startsWith("/mcp/rpc") ? rpc : mcp).pipe(
              Effect.provideService(
                HttpServerRequest.HttpServerRequest,
                HttpServerRequest.fromWeb(forwarded),
              ),
              Effect.map((response) => HttpServerResponse.toWeb(response)),
            ),
          );
        const signIn = (loginIdentityId: LoginIdentityId) =>
          runInRequest(
            Effect.gen(function* () {
              const noteit = yield* SignInApi.clientInProcess;
              const { reply } = yield* noteit.SignIn({
                loginIdentityId,
                newUserId: UserId.make(crypto.randomUUID()),
              });
              if (reply.userId === null) return yield* Effect.die("SignIn replied without a user");
              return reply.userId;
            }).pipe(Effect.scoped, Effect.orDie, Effect.provide(modelServices)),
          );
        // A limiter that fails lets the request through: it guards against abuse, not access.
        const rateLimit = (key: string) =>
          runInRequest(
            signInLimit.limit({ key }).pipe(
              Effect.map(({ success }) => success),
              Effect.orElseSucceed(() => true),
            ),
          );

        // Loaded per request, not at the top: the stack module runs in Node, where
        // the provider's `cloudflare:workers` import doesn't resolve.
        const { makeNoteitOAuth } = yield* Effect.promise(() => import("./auth/noteit-oauth.ts"));
        const oauth = makeNoteitOAuth({ loginProviders: [github], signIn, api, rateLimit });
        const body =
          path === "/mcp" && web.method === "POST"
            ? yield* Effect.promise(() => web.clone().text())
            : "";
        const rawKv = yield* kv.raw;
        const response = yield* Effect.promise(() => oauth.fetch(web, { OAUTH_KV: rawKv }));
        yield* logRequest({
          method: web.method,
          path,
          headers: request.headers,
          body,
          status: response.status,
        });
        return HttpServerResponse.fromWeb(response);
      }),
    };
  }).pipe(
    Effect.provide(
      Layer.mergeAll(
        NoteitLive,
        SessionLive,
        Cloudflare.KV.ReadWriteNamespaceBinding,
        Cloudflare.Workers.RateLimitBinding,
      ),
    ),
  ),
) {}
