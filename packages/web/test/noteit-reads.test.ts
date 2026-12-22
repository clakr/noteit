import { afterEach, describe, expect, it, vi } from "vitest";
import { connectNoteit, ReadFailed, runRead } from "../src/noteit-reads.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const workerAnswers = (status: number) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status })),
  );

describe("reads over the Worker's RPC endpoint", () => {
  it("treats the Worker refusing a browser without a sign-in as signed out", async () => {
    workerAnswers(401);
    const reads = await connectNoteit("https://noteit.example/mcp/rpc");
    await expect(runRead(reads.WhoAmI({}))).rejects.toEqual(
      new ReadFailed({ reason: "Unauthorized" }),
    );
  });

  it("treats other refusals as a failed read", async () => {
    workerAnswers(500);
    const reads = await connectNoteit("https://noteit.example/mcp/rpc");
    await expect(runRead(reads.WhoAmI({}))).rejects.toEqual(
      new ReadFailed({ reason: "RpcClientError" }),
    );
  });
});
