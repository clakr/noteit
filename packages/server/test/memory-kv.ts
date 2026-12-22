import type {
  KVNamespace,
  KVNamespaceListOptions,
  KVNamespacePutOptions,
} from "@cloudflare/workers-types";

interface Entry {
  readonly value: string;
  readonly metadata: string;
}

type GetOptions = string | { readonly type?: string | undefined };

export const MemoryKV = (): KVNamespace => {
  const entries = new Map<string, Entry>();
  const read = (key: string, options?: GetOptions) => {
    const entry = entries.get(key);
    if (entry === undefined) return null;
    const type = typeof options === "string" ? options : options?.type;
    return type === "json" ? JSON.parse(entry.value) : entry.value;
  };
  const readWithMetadata = (key: string, options?: GetOptions) => ({
    value: read(key, options),
    metadata: JSON.parse(entries.get(key)?.metadata ?? "null"),
    cacheStatus: null,
  });
  function getWithMetadata(
    key: string,
    options?: GetOptions,
  ): Promise<ReturnType<typeof readWithMetadata>>;
  function getWithMetadata(
    keys: ReadonlyArray<string>,
    options?: GetOptions,
  ): Promise<Map<string, ReturnType<typeof readWithMetadata>>>;
  async function getWithMetadata(key: string | ReadonlyArray<string>, options?: GetOptions) {
    return typeof key === "string"
      ? readWithMetadata(key, options)
      : new Map(key.map((name) => [name, readWithMetadata(name, options)]));
  }
  return {
    get: async (key: string | ReadonlyArray<string>, options?: GetOptions) =>
      typeof key === "string"
        ? read(key, options)
        : new Map(key.map((name) => [name, read(name, options)])),
    getWithMetadata,
    put: async (key: string, value: string, options?: KVNamespacePutOptions) => {
      entries.set(key, { value, metadata: JSON.stringify(options?.metadata ?? null) });
    },
    delete: async (key: string) => {
      entries.delete(key);
    },
    list: async (options?: KVNamespaceListOptions) => ({
      keys: [...entries.entries()]
        .filter(([name]) => name.startsWith(options?.prefix ?? ""))
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([name, entry]) => ({ name, metadata: JSON.parse(entry.metadata) })),
      list_complete: true,
      cacheStatus: null,
    }),
  };
};
