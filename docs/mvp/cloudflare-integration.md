### MVP Uploads & Playback (Convex‑only)

This MVP intentionally avoids Cloudflare Stream/R2. All binaries live in Convex File Storage.

#### Uploads
- Admin UI calls Convex mutation → `storage.generateUploadUrl()` → client `POST` file.
- Mutation persists storageId and metadata in `video_assets`/`resources`.

#### Playback
- Loader resolves `storageId` to a temporary URL via `storage.getUrl(storageId)`.
- Component sets `<video src={url} controls />`.

#### Resources
- PDFs/images also stored in Convex File Storage; listed per video/module via `resources` table.

#### Migration path (post‑MVP)
- Replace-storage: copy Convex files to R2 and switch `video_assets.url` to R2/Stream, keeping schema the same.


