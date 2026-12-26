import * as Domain from "@alchemy.run/domain";
import { type Actor, CurrentActor } from "@noteit/domain/current-actor.context";
import { HarnessSessionLookupLive } from "@noteit/domain/harness-session.middleware";
import { NoteitHandlers } from "@noteit/domain/noteit.handlers";
import { Noteit } from "@noteit/domain/noteit.model";
import { noAttachmentFiles } from "@noteit/domain/note/attachment-files.external";
import type { UploadStorage } from "@noteit/domain/note/upload-storage";
import { PeopleLookupLive } from "@noteit/domain/people-lookup.middleware";
import { RejectionRecorderLive } from "@noteit/domain/rejection-recorder";
import { Session } from "@noteit/domain/session.middleware";
import { SourceLookupLive } from "@noteit/domain/source-lookup";
import { UploadCheckLive } from "@noteit/domain/upload-check.middleware";
import { UserId } from "@noteit/domain/user/user.id";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

export const actor: Actor = {
  userId: Schema.decodeSync(UserId)("u-ana"),
  client: { id: "c-1", name: "Agent" },
};

export const world = (storage: Layer.Layer<UploadStorage>) =>
  Layer.mergeAll(
    PeopleLookupLive,
    RejectionRecorderLive,
    SourceLookupLive,
    HarnessSessionLookupLive,
    UploadCheckLive,
  ).pipe(
    Layer.provideMerge(Noteit.layer(NoteitHandlers)),
    Layer.provideMerge(Layer.mergeAll(storage, noAttachmentFiles)),
    Layer.provideMerge(
      Layer.succeed(Session, (effect) => Effect.provideService(effect, CurrentActor, actor)),
    ),
    Layer.provide(Domain.InMemory),
  );
