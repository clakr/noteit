# Attachments are uploaded straight to R2 through presigned URLs

Agents attach files, mostly screenshots used as evidence, from harnesses whose MCP clients can't send files. So a file never goes through noteit. `UploadUrl` hands out a presigned R2 URL for one PUT, the agent uploads the file to it, and then attaches it to a note with `AddNote` or `AttachFiles` under the same `attachmentId`. The upload lands under `pending/<space id>/<project id>/<attachment id>`, and once attached the file moves to `<space id>/<project id>/<attachment id>`. An attachment id is unique in its project; `UploadUrl` checks that against the project's notes, so it holds whether or not a file has moved yet.

- **The URL allows one file of one type and size.** `UploadUrl` takes the file's `contentType` and `size`, refuses anything over 25 MB or other than PNG, JPEG, GIF, WebP and PDF, and signs the `content-type` and `content-length` headers into the URL, which expires after 15 minutes. SVG is left out because it can carry scripts.
- **The attach is checked against what was really stored.** A presigned URL can't enforce everything (R2 doesn't document whether it checks a signed `content-length`), and `decide` can't reach storage. So the `UploadCheck` middleware looks up each attached file among the pending uploads in R2 and hands what it found to `decide` as the `UploadedFiles` request context, the way `PeopleLookup` hands over `KnownPeople` ([ADR 0001](0001-one-aggregate-per-project.md)). `decide` refuses a file that isn't there (`NoSuchUpload`), is too big (`UploadTooLarge`) or has another type (`UnsupportedFileType`), and records the size and type it found.
- **An attached file moves out of `pending/`.** The `AttachmentFiling` policy reacts to `FilesAttached` and moves each file through the `AttachmentFiles` external system: R2 has no rename, so it copies the object to its final key and deletes the pending one. A move that finds nothing pending does nothing, so a redelivered event is harmless.
- **Deleting an attachment keeps its record.** `DeleteAttachment` records `AttachmentDeleted`, and the attachment stays on the note marked `deleted`. The same policy then removes the file from both keys, so it goes whether or not it had moved. One policy handles both events, so a project's events reach it in order and a removal never overtakes the move before it. A deleted attachment's id can't be used again.
- **No upload is left behind.** When `decide` refuses a file for its size or type, `UploadCheck` deletes the pending upload at once, as a best effort. Everything else under `pending/` (uploads never attached, or a failed delete) is expired by an R2 lifecycle rule on the bucket a day after upload, well past the URL's 15 minutes.
- **No secrets to manage.** Signing needs S3 credentials. Alchemy's `Cloudflare.R2.S3Credentials` makes them at deploy time from an account API token scoped to this bucket's objects, and binds them to the Worker as a secret. The signing itself is Alchemy's SigV4 signer (`@distilled.cloud/aws4signer`), because Alchemy's ready-made `PresignPutObject` signs only the content type.

## Considered Options

- **Upload through the Worker** (base64 in a tool call, or a multipart endpoint): MCP tool calls can't carry files well, and every byte would go through the Worker and its limits.
- **Trust the presigned URL alone**: simpler, but a size or type the signature doesn't cover would be attached unchecked.
- **Static R2 API keys in `.env`**: the owner would have to create and rotate them by hand, and they would reach every bucket the token allows.

## Consequences

- R2 must be enabled on the Cloudflare account, and the deploy's credentials must be allowed to create account API tokens.
- Two ports reach R2: `UploadStorage` (presign, look up and discard) for the query and the middleware, and the `AttachmentFiles` external system (move and remove) for the policy. Middleware and query handlers can't require the runtime context that external system operations need, so the lookup isn't an external system; the Worker's adapter finds the runtime context of the request it serves.
- An upload can be attached only within a day of being uploaded; after that the lifecycle rule may have expired it, and the attach is refused with `NoSuchUpload`.
- A move is a copy and a delete, so an attached file of up to 25 MB passes through the Worker once.
