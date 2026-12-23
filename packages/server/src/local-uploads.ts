import type { UploadGrant } from "@noteit/domain/note/upload-storage";
import { LOCAL_ID_PREFIX } from "alchemy/ProviderMode";
import type { RuntimeContext } from "alchemy/RuntimeContext";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Base64Url from "effect/encoding/Base64Url";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

export const LocalUploadPath = "/local-upload";

export const isLocalBucket = (bucketName: string): boolean =>
  bucketName.startsWith(LOCAL_ID_PREFIX);

export class LocalUploads extends Context.Service<
  LocalUploads,
  {
    readonly sign: (grant: UploadGrant) => Effect.Effect<string, never, RuntimeContext>;
    readonly receive: (request: Request) => Effect.Effect<Response, never, RuntimeContext>;
  }
>()("noteit/LocalUploads") {}

const SignedUpload = Schema.Struct({
  "content-type": Schema.String,
  size: Schema.FiniteFromString.check(Schema.isInt()),
  expires: Schema.FiniteFromString.check(Schema.isInt()),
  signature: Schema.String,
});

const decodeSignedUpload = Schema.decodeUnknownEffect(SignedUpload);

const signedBytes = (key: string, contentType: string, size: number, expires: number) =>
  new TextEncoder().encode(JSON.stringify([key, contentType, size, expires]));

export const generateSigningKey = Effect.promise(() =>
  crypto.subtle.generateKey({ name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]),
);

const refused = (message: string) => new Response(message, { status: 403 });

const keyOf = (url: URL) =>
  Effect.try(() =>
    url.pathname
      .slice(LocalUploadPath.length + 1)
      .split("/")
      .map(decodeURIComponent)
      .join("/"),
  ).pipe(Effect.option);

export const localUploadsOn = (options: {
  readonly signingKey: CryptoKey;
  readonly origin: Effect.Effect<string, never, RuntimeContext>;
  readonly bucket: {
    readonly put: (
      key: string,
      value: ArrayBuffer,
      options: { readonly httpMetadata: { readonly contentType: string } },
    ) => Effect.Effect<unknown, unknown, RuntimeContext>;
  };
}) =>
  LocalUploads.of({
    sign: ({ key, contentType, size, expiresInSeconds }) =>
      Effect.gen(function* () {
        const expires = Math.floor((yield* Clock.currentTimeMillis) / 1000) + expiresInSeconds;
        const signature = yield* Effect.promise(() =>
          crypto.subtle.sign(
            "HMAC",
            options.signingKey,
            signedBytes(key, contentType, size, expires),
          ),
        );
        const path = key.split("/").map(encodeURIComponent).join("/");
        const url = new URL(`${LocalUploadPath}/${path}`, yield* options.origin);
        url.searchParams.set("content-type", contentType);
        url.searchParams.set("size", String(size));
        url.searchParams.set("expires", String(expires));
        url.searchParams.set("signature", Base64Url.encode(new Uint8Array(signature)));
        return url.toString();
      }),
    receive: (request) =>
      Effect.gen(function* () {
        if (request.method !== "PUT")
          return new Response("Upload with PUT.", { status: 405, headers: { allow: "PUT" } });
        const url = new URL(request.url);
        const key = yield* keyOf(url);
        const signed = yield* decodeSignedUpload(Object.fromEntries(url.searchParams)).pipe(
          Effect.option,
        );
        const signature = Option.flatMap(signed, (s) =>
          Result.getSuccess(Base64Url.decode(s.signature)),
        ).pipe(Option.map((bytes) => new Uint8Array(bytes)));
        if (Option.isNone(key) || Option.isNone(signed) || Option.isNone(signature))
          return refused("This upload URL is malformed.");
        const { "content-type": contentType, size, expires } = signed.value;
        const authentic = yield* Effect.promise(() =>
          crypto.subtle.verify(
            "HMAC",
            options.signingKey,
            signature.value,
            signedBytes(key.value, contentType, size, expires),
          ),
        );
        if (!authentic) return refused("This upload URL's signature doesn't match.");
        if ((yield* Clock.currentTimeMillis) >= expires * 1000)
          return refused("This upload URL has expired.");
        if (request.headers.get("content-type") !== contentType)
          return refused(`This upload URL only accepts content-type ${contentType}.`);
        const body = yield* Effect.tryPromise(() => request.arrayBuffer()).pipe(Effect.option);
        if (Option.isNone(body) || body.value.byteLength !== size)
          return refused(`This upload URL only accepts a file of exactly ${size} bytes.`);
        yield* options.bucket
          .put(key.value, body.value, { httpMetadata: { contentType } })
          .pipe(Effect.orDie);
        return new Response(null, { status: 200 });
      }),
  });
