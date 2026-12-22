import { AgentApi } from "@noteit/domain/agent-api.api";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as ManagedRuntime from "effect/ManagedRuntime";

type AgentClient = Effect.Success<typeof AgentApi.client>;

export type NoteitReads = Pick<
  AgentClient,
  "WhoAmI" | "ListProjects" | "ProjectOutline" | "TaskContext"
>;

export class ReadFailed extends Data.TaggedError("ReadFailed")<{ readonly reason: string }> {}

export const runRead = <A, E extends { readonly _tag: string }>(read: Effect.Effect<A, E>) =>
  Effect.runPromise(
    read.pipe(
      Effect.mapError((error) => new ReadFailed({ reason: error._tag })),
      Effect.catchDefect(() => Effect.fail(new ReadFailed({ reason: "Defect" }))),
    ),
  );

export const connectNoteit = (rpcUrl: string): Promise<NoteitReads> =>
  ManagedRuntime.make(
    AgentApi.layerClientHttp(rpcUrl).pipe(Layer.provide(FetchHttpClient.layer)),
  ).runPromise(Effect.service(AgentApi.Client));
