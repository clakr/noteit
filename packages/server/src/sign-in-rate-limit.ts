import * as Effect from "effect/Effect";

const OneMinuteInSeconds = 60;

export const SignInRateLimit = {
  namespaceId: 3001,
  simple: { limit: 30, period: OneMinuteInSeconds },
} as const;

export const admittedOrFailOpen = <E, R>(
  verdict: Effect.Effect<{ readonly success: boolean }, E, R>,
): Effect.Effect<boolean, never, R> =>
  verdict.pipe(
    Effect.map(({ success }) => success),
    Effect.orElseSucceed(() => true),
  );
