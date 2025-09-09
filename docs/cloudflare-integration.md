### Cloudflare Integration Plan (Stream + R2)

Goal: First‑class integration for videos (Stream managed or R2+HLS) and resources (PDFs, images, notes) tied to modules/videos. Convex remains source of truth.

#### 0) Accounts, env, SDKs
- Cloudflare account with Stream and R2 enabled.
- Create an API Token with permissions:
  - Stream: Read/Write
  - R2: S3 (ListBucket, PutObject, GetObject, DeleteObject, Multipart)
- Env vars (add to `.env.local`):
  - CF_ACCOUNT_ID= (same for both Stream and R2)
  - CF_API_TOKEN=
  - CF_STREAM_SIGNING_KEY_ID= (if using signed playback)
  - CF_STREAM_SIGNING_KEY_PRIVATE= (PEM)
  - R2_ACCESS_KEY_ID=
  - R2_SECRET_ACCESS_KEY=
  - R2_BUCKET_VIDEOS=
  - R2_BUCKET_RESOURCES=
  - R2_PUBLIC_BASE_URL=https://<your-public-r2-domain>

#### 1) Data model (Convex)
- Tables (add fields to those in idea.md):
  - `videos`: { id, slug, title, description, durationSec, createdBy, publishedAt, previewUnlocked: boolean }
  - `video_assets`: { id, videoId, provider: "stream|r2", variant: "master|720p|1080p|2160p", url, bytes?, createdAt }
  - `resources`: { id, ownerType: "video|module", ownerId, kind: "pdf|image|notes|other", title, r2Key, size, createdAt }

#### 2) Admin upload UI
- Videos – two options:
  - Stream: call Convex action to create Direct Creator Upload; return `uploadURL`. Admin UI `POST` file to this URL. On success, store Stream videoId in `video_assets`.
  - R2+HLS: run `./hls.sh` locally or CI; `rclone copy` to `r2:BUCKET/videos/<slug>/`. Admin form posts the master playlist URL to Convex to persist.
- Resources (PDF/images):
  - Use Convex `storage.generateUploadUrl()` to ingest and then copy to R2 via an action; or generate S3 presigned PUT directly to R2 and save `r2Key` in `resources`.

#### 3) Server functions (Convex)
- Actions:
  - `stream.createDirectUpload(videoMeta)` → returns `uploadURL` (TUS/creator link) and reserves minutes.
  - `stream.getPlaybackToken(streamVideoId, userId)` → returns signed token when entitled.
  - `r2.presignPutResource(key, contentType)` → returns S3 presigned URL for direct browser upload.
  - `r2.signPlaylistOrSegment(key, ttl)` (optional) → signed GET if bucket is private.
- Mutations:
  - `videos.upsert`, `videoAssets.upsert`, `resources.upsert`, `resources.delete`
  - `subscriptions.handlePolarWebhook` (already present pattern)

#### 4) Client usage (React Router v7)
- Loader for `routes/video.$slug.tsx`:
  - Fetch `video`, `assets`, `entitled`, `preview`, and `unlockedIntro` boolean.
  - If provider=stream and entitled → request playback token from Convex; return Stream URL.
  - If provider=r2 and entitled → return master.m3u8 URL (signed or public).
  - If not entitled → return `preview=true` and a list of unlocked intro assets.
- Component renders player or blur overlay + upgrade panel accordingly.
- Resources tab fetches `resources` for the current `video` or `module`; links are R2 public URLs or signed GETs.

#### 5) Background tasks
- Optional action on publish:
  - For Stream: poll processing status, then insert asset rows when ready.
  - For R2: verify playlist availability and sizes; backfill `bytes`.

#### 6) Security
- Keep R2 buckets private by default; expose via presigned GET or via public base domain with token query.
- Stream videos marked private; playback requires signed token minted by Convex.
- Validate user entitlement in loaders/actions before issuing URLs.

#### 7) Cost hints
- Stream pricing: £5 per 1,000 minutes stored + £1 per 1,000 minutes delivered. No bundle; pay-per-use model.
- R2 is ideal for resources and DIY HLS when you want minimal delivery cost; storage at ~£0.015/GB‑mo with zero egress fees.

#### 8) Operational checklists
- Add envs to Vercel/host.
- Rotate API tokens/keys.
- Add rate limits on upload endpoints.
- Track `view_events` and resource downloads for analytics.

#### 9) CLI helpers (optional)
- Scripts:
  - `./hls.sh input.mp4 out/` → creates HLS ladders
  - `rclone copy out/<name> r2:${R2_BUCKET_VIDEOS}/videos/<slug>`
  - A small Node script to register assets in Convex after upload.


