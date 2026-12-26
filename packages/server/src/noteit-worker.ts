import * as Cloudflare from "@alchemy.run/cloudflare";
import * as DomainCloudflare from "@alchemy.run/domain/Cloudflare";
import { AgentApi } from "@noteit/domain/agent-api.api";
import type { Actor } from "@noteit/domain/current-actor.context";
import { Noteit, NoteitHandlers } from "@noteit/domain/noteit.model";
import { PeopleLookupLive } from "@noteit/domain/people-lookup.middleware";
import { RejectionRecorderLive } from "@noteit/domain/rejection-recorder";
import { HarnessSessionLookupLive } from "@noteit/domain/harness-session.middleware";
import { SourceLookupLive } from "@noteit/domain/source-lookup";
import { UploadCheckLive } from "@noteit/domain/upload-check.middleware";
import { SignInApi } from "@noteit/domain/sign-in-api.api";
import type { LoginIdentityId } from "@noteit/domain/user/login-identity.id";
import type { Profile } from "@noteit/domain/user/profile";
import { UserId } from "@noteit/domain/user/user.id";
import * as Model from "@alchemy.run/domain/Model";
import type { RuntimeContext } from "alchemy/RuntimeContext";
import * as Config from "effect/Config";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import type * as Scope from "effect/Scope";
import { AgentMcpEndpoint } from "./agent-mcp.ts";
import { GitHubLoginProvider } from "./auth/github-login-provider.ts";
import { LocalUploadPath, LocalUploads } from "./local-uploads.ts";
import { serveAttachment } from "./attachment-route.ts";
import {
  R2AttachmentBodies,
  R2AttachmentFiles,
  R2LocalUploads,
  R2UploadStorage,
} from "./r2-attachments.ts";
import { logRequest } from "./request-log.ts";
import { SessionLive } from "./session.ts";
import { admittedOrFailOpen, SignInRateLimit } from "./sign-in-rate-limit.ts";
import { WebAppDirectory, WorkerFirstRoutes } from "./worker-routes.ts";

const LocalUploadsLive = R2LocalUploads.pipe(Layer.provide(Cloudflare.R2.ReadWriteBucketBinding));

const NoteitLive = Layer.mergeAll(
  PeopleLookupLive,
  RejectionRecorderLive,
  SourceLookupLive,
  HarnessSessionLookupLive,
  UploadCheckLive,
).pipe(
  Layer.provideMerge(Noteit.layer(NoteitHandlers)),
  Layer.provide(DomainCloudflare.layerDurableObjects()),
  Layer.provide(Layer.mergeAll(R2UploadStorage, R2AttachmentFiles)),
  Layer.provide(Layer.merge(LocalUploadsLive, Cloudflare.R2.ReadWriteBucketBinding)),
);

export const OAuthKV = Cloudflare.KV.Namespace("OAuthKV");

export default class NoteitWorker extends Cloudflare.Worker<NoteitWorker>()(
  "NoteitWorker",
  {
    main: import.meta.url,
    workersDev: { enabled: true, previewsEnabled: false },
    assets: {
      directory: WebAppDirectory,
      notFoundHandling: "single-page-application",
      runWorkerFirst: WorkerFirstRoutes,
    },
  },
  Effect.gen(function* () {
    const kv = yield* Cloudflare.KV.ReadWriteNamespace(OAuthKV);
    const signInLimit = yield* Cloudflare.RateLimit("SIGN_IN_RATE_LIMIT", SignInRateLimit);
    const github = GitHubLoginProvider({
      clientId: yield* Config.String("GITHUB_CLIENT_ID"),
      clientSecret: yield* Config.Redacted("GITHUB_CLIENT_SECRET"),
    });
    const mcp = yield* AgentMcpEndpoint;
    const rpc = (yield* AgentApi).fetch;
    const modelServices = yield* Effect.context<Model.Internals>();
    const localUploads = yield* LocalUploads;
    const random = yield* SecureRandom.SecureRandom;
    const attachmentServices =
      yield* Effect.context<
        Exclude<Effect.Services<ReturnType<typeof serveAttachment>>, Scope.Scope | RuntimeContext>
      >();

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
        if (path.startsWith(`${LocalUploadPath}/`))
          return HttpServerResponse.fromWeb(yield* localUploads.receive(web));

        const api = (forwarded: Request) =>
          runInRequest(
            new URL(forwarded.url).pathname.startsWith("/mcp/rpc")
              ? rpc.pipe(
                  Effect.provideService(
                    HttpServerRequest.HttpServerRequest,
                    HttpServerRequest.fromWeb(forwarded),
                  ),
                  Effect.map((response) => HttpServerResponse.toWeb(response)),
                )
              : mcp(forwarded),
          );
        const signIn = (loginIdentityId: LoginIdentityId, profile: Profile) =>
          runInRequest(
            Effect.gen(function* () {
              const noteit = yield* SignInApi.clientInProcess;
              const { reply } = yield* noteit.SignIn({
                loginIdentityId,
                newUserId: UserId.make(yield* random.uuidV4()),
                profile,
              });
              if (reply.userId === null) return yield* Effect.die("SignIn replied without a user");
              return reply.userId;
            }).pipe(Effect.scoped, Effect.orDie, Effect.provide(modelServices)),
          );
        const attachment = (actor: Actor, forwarded: Request) =>
          runInRequest(
            serveAttachment(actor, new URL(forwarded.url).pathname).pipe(
              Effect.scoped,
              Effect.provide(attachmentServices),
            ),
          );
        const rateLimit = (key: string) =>
          runInRequest(admittedOrFailOpen(signInLimit.limit({ key })));

        // Loaded per request, not at the top: the stack module runs in Node, where
        // the provider's `cloudflare:workers` import doesn't resolve.
        const { makeNoteitOAuth } = yield* Effect.promise(() => import("./auth/noteit-oauth.ts"));
        const oauth = makeNoteitOAuth({
          loginProviders: [github],
          signIn,
          api,
          rateLimit,
          attachment,
        });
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
        LocalUploadsLive,
        SessionLive,
        R2AttachmentBodies.pipe(Layer.provide(Cloudflare.R2.ReadWriteBucketBinding)),
        Cloudflare.KV.ReadWriteNamespaceBinding,
        Cloudflare.Workers.RateLimitBinding,
        SecureRandom.layerWebCrypto,
      ),
    ),
  ),
) {}
