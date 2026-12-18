import { chmod, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Credentials } from "./oauth-client.ts";

const OwnerOnlyDirectoryMode = 0o700;
const OwnerOnlyFileMode = 0o600;

const CredentialsJson = Schema.fromJsonString(Credentials);

/** `$XDG_CONFIG_HOME/noteit/credentials.json`, or `~/.config/noteit/credentials.json`. */
export const credentialsPath = () =>
  join(process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "noteit", "credentials.json");

export const readCredentials: Effect.Effect<Option.Option<Credentials>> = Effect.promise(() =>
  readFile(credentialsPath(), "utf8").catch(() => null),
).pipe(
  Effect.map((text) =>
    text === null ? Option.none() : Schema.decodeUnknownOption(CredentialsJson)(text),
  ),
);

/** Saved readable by this user only: it holds a refresh token. */
export const writeCredentials = (credentials: Credentials) =>
  Effect.promise(async () => {
    const path = credentialsPath();
    await mkdir(dirname(path), { recursive: true, mode: OwnerOnlyDirectoryMode });
    await writeFile(path, Schema.encodeSync(CredentialsJson)(credentials), {
      mode: OwnerOnlyFileMode,
    });
    await chmod(path, OwnerOnlyFileMode);
  });

export const removeCredentials = Effect.promise(() => rm(credentialsPath(), { force: true }));
