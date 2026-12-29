import { AgentApi } from "@noteit/domain/agent-api.api";
import { ManyTasksMatch } from "@noteit/domain/task/many-tasks-match.rejection";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import { StatusCodeError } from "effect/http/HttpClientError";
import * as Layer from "effect/Layer";
import * as ManagedRuntime from "effect/ManagedRuntime";
import { RpcClientError } from "effect/rpc/RpcClientError";

type AgentClient = Effect.Success<typeof AgentApi.client>;

type WithoutPageStreams<Query extends AgentClient["TaskActivityLog"]> = (
  ...args: Parameters<Query>
) => ReturnType<Query>;

export type NoteitReads = Pick<
  AgentClient,
  "WhoAmI" | "ListProjects" | "ListPeople" | "ProjectOutline" | "TaskContext" | "Day" | "ActiveDays"
> & {
  readonly TaskActivityLog: WithoutPageStreams<AgentClient["TaskActivityLog"]>;
};

export class ReadFailed extends Data.TaggedError("ReadFailed")<{ readonly reason: string }> {}

const refusedWithoutSignIn = (error: unknown) =>
  error instanceof RpcClientError &&
  error.reason._tag === "HttpError" &&
  error.reason.cause instanceof StatusCodeError &&
  error.reason.cause.response.status === 401;

const readFailed = (error: { readonly _tag: string }) =>
  error instanceof ManyTasksMatch
    ? error
    : new ReadFailed({ reason: refusedWithoutSignIn(error) ? "Unauthorized" : error._tag });

export const runRead = <A, E extends { readonly _tag: string }>(read: Effect.Effect<A, E>) =>
  Effect.runPromise(
    read.pipe(
      Effect.mapError(readFailed),
      Effect.catchDefect(() => Effect.fail(new ReadFailed({ reason: "Defect" }))),
    ),
  );

const refusalsAsErrors = Layer.effect(HttpClient.HttpClient)(
  Effect.map(HttpClient.HttpClient, HttpClient.filterStatusOk),
).pipe(Layer.provide(FetchHttpClient.layer));

export const connectNoteit = (rpcUrl: string): Promise<NoteitReads> =>
  ManagedRuntime.make(
    AgentApi.layerClientHttp(rpcUrl).pipe(Layer.provide(refusalsAsErrors)),
  ).runPromise(Effect.service(AgentApi.Client));
