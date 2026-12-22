import * as Domain from "@alchemy.run/domain";
import { Noteit, NoteitHandlers } from "@noteit/domain/noteit.model";
import { noAttachmentFiles } from "@noteit/domain/note/attachment-files.external";
import { memoryUploadStorage } from "@noteit/domain/note/upload-storage";
import { UploadCheckLive } from "@noteit/domain/upload-check.middleware";
import { PeopleLookupLive } from "@noteit/domain/people-lookup.middleware";
import { RejectionRecorderLive } from "@noteit/domain/rejection-recorder";
import { HarnessSessionLookupLive } from "@noteit/domain/harness-session.middleware";
import { SourceLookupLive } from "@noteit/domain/source-lookup";
import * as Layer from "effect/Layer";
import { SessionLive } from "../src/session.ts";

const NoteitInMemory = Noteit.layer(NoteitHandlers).pipe(
  Layer.provide(Domain.InMemory),
  Layer.provideMerge(Layer.mergeAll(memoryUploadStorage(), noAttachmentFiles)),
);

export const World = Layer.mergeAll(
  SessionLive,
  PeopleLookupLive,
  RejectionRecorderLive,
  SourceLookupLive,
  HarnessSessionLookupLive,
  UploadCheckLive,
).pipe(Layer.provideMerge(NoteitInMemory));
