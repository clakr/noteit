# Refetch on focus (2026-12-26)

On 2026-12-26, PR #101 (merged as `clakr/noteit@466d2c6`) made the web app read again when its window gets focus back, and it was deployed the same day. TanStack Query v5 only listens to `visibilitychange`, so a browser window that stayed visible beside the OpenCode app showed stale data after an agent wrote, until a reload. `router.tsx` sets TanStack Query's `focusManager` to listen to both `visibilitychange` and window `focus`.

The owner asked to deploy as is, so it had no local dev check and no two-axis review. The plan showed one update to the Worker, all 39 assets were served with the right type, and prod serves the new listener.
