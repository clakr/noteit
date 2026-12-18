interface Entry {
  readonly value: string;
  readonly metadata: unknown;
}

/** Just enough of a KV namespace for the OAuth provider, in memory. Expiry is ignored. */
export const MemoryKV = () => {
  const entries = new Map<string, Entry>();
  const kv = {
    get: async (key: string, options?: { type?: string } | string) => {
      const entry = entries.get(key);
      if (entry === undefined) return null;
      const type = typeof options === "string" ? options : options?.type;
      return type === "json" ? JSON.parse(entry.value) : entry.value;
    },
    getWithMetadata: async (key: string, options?: { type?: string } | string) => ({
      value: await kv.get(key, options),
      metadata: entries.get(key)?.metadata ?? null,
    }),
    put: async (key: string, value: string, options?: { metadata?: unknown }) => {
      entries.set(key, { value, metadata: options?.metadata ?? null });
    },
    delete: async (key: string) => {
      entries.delete(key);
    },
    list: async (options?: { prefix?: string }) => ({
      keys: [...entries.entries()]
        .filter(([name]) => name.startsWith(options?.prefix ?? ""))
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([name, entry]) => ({ name, metadata: entry.metadata })),
      list_complete: true,
      cacheStatus: null,
    }),
  };
  return kv as unknown as KVNamespace;
};
