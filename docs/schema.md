### Database Schema (Convex) – Qaalib

This proposes the full end‑to‑end schema needed to support: bilingual video catalog, onboarding, subscriptions (Polar), entitlement gating with preview, resources (PDFs/images), progress tracking, and video hosting via Stream or R2.

Why Convex? It gives strongly typed tables, realtime queries/mutations, and file storage primitives while we keep video binaries in Stream/R2. Convex is the source of truth for users, subscriptions, metadata, entitlements, and analytics.

#### Existing tables (from `convex/schema.ts`)
- `users` (by_token index)
- `subscriptions` (indexes: userId, polarId)
- `webhookEvents` (indexes: type, polarEventId, by_webhook_id)

These cover auth syncing and Polar webhooks. We’ll add domain tables below.

---

### Proposed tables

#### 1) profiles
Purpose: Persist onboarding selections and notification preferences.

Fields:
- userId string (indexed)
- examBoard enum("edexcel","aqa","ocr","cambridge")
- tier enum("foundation","higher")
- pathway enum("gcse","igcse","functional")
- phone string | null
- smsOptIn boolean (default false)
- smsPrefs object {
  milestoneMode: enum("off","all","reduced","complete"), // all=20/40/60/80/100; reduced=40/80/100
  quietHoursStart: string | null, // "21:00"
  quietHoursEnd: string | null,   // "07:00"
  monthlyCap: number | null       // max SMS/month for this user/phone
}
- locale enum("en","so") (default "en")
- createdAt number (ms)
- updatedAt number (ms)

Indexes: `userId`

Reasoning: Keeps onboarding state separate from Clerk `users`, drives content routing, and determines SMS eligibility.

#### 2) videos
Purpose: Canonical video objects students consume.

Fields:
- slug string (unique)
- title string
- description string
- subject string (e.g., "maths")
- topic string (e.g., "algebra: quadratics")
- durationSec number
- createdBy string (admin userId)
- publishedAt number | null
- previewUnlocked boolean (intro content flag)
- order number (sort within module)
- moduleId string (FK to `modules`)
- createdAt number
- updatedAt number

Indexes: `slug`, `moduleId`, `previewUnlocked`

Reasoning: Separates video identity from storage provider assets. `previewUnlocked` powers free intro access without entitlement.

#### 3) video_assets
Purpose: Track storage/provider details for playback.

Fields:
- videoId string (FK)
- provider enum("stream","r2")
- variant enum("master","720p","1080p","2160p")
- url string (Stream playback or R2 master.m3u8)
- bytes number | null
- posterUrl string | null
- createdAt number

Indexes: `videoId`, (`provider`,`videoId`)

Reasoning: Supports both Stream and R2+HLS transparently; multiple variants per video.

#### 4) modules
Purpose: Logical grouping for sidebar navigation and progress.

Fields:
- slug string (unique within subject/tier)
- title string
- order number
- subject string
- examBoard enum as above
- tier enum as above
- createdAt number

Indexes: `slug`, (`examBoard`,`tier`)

Reasoning: Lets us render the left sidebar and compute module‑level completion.

#### 5) resources
Purpose: Extra materials per video or module (PDFs/images/notes).

Fields:
- ownerType enum("video","module")
- ownerId string (FK to videos/modules)
- kind enum("pdf","image","notes","other")
- title string
- r2Key string (path in R2 resources bucket)
- size number | null
- createdAt number

Indexes: (`ownerType`,`ownerId`)

Reasoning: Files are stored in R2; this table lets the UI list/download resources per page.

#### 6) entitlements
Purpose: Explicit grants enabling access beyond general subscription rules (e.g., gifted module, educator demo).

Fields:
- userId string
- ownerType enum("video","module","subject","all")
- ownerId string | null
- source enum("subscription","gift","admin","promo")
- createdAt number
- expiresAt number | null

Indexes: `userId`, (`userId`,`ownerType`,`ownerId`)

Reasoning: Gives fine‑grained access and supports previews/trials beyond global subscription status.

#### 7) view_events
Purpose: Lightweight analytics + resume watching.

Fields:
- userId string
- videoId string
- positionSec number
- kind enum("progress","complete")
- createdAt number

Indexes: (`userId`,`videoId`), (`videoId`)

Reasoning: Enables progress bar, "continue watching", and basic analytics without heavy telemetry.

#### 8) sms_notifications
Purpose: Track outbound SMS for parents/adults and avoid duplicates.

Fields:
- userId string
- phone string
- template string (e.g., "ModuleProgress","ModuleComplete","WeeklyDigest")
- moduleId string | null
- milestonePct number | null  // 20,40,60,80,100
- payload any
- sentAt number
- status enum("queued","sent","failed")
- error string | null
- dayKey string // e.g., YYYY-MM-DD for daily rate limiting

Indexes: `userId`, `phone`, (`userId`,`moduleId`,`milestonePct`)

Reasoning: Auditable record of notifications and retries.

#### 9) onboarding_steps
Purpose: Resilient step tracking for partial signups.

Fields:
- userId string
- step enum("examBoard","subject","phone","done")
- completed boolean
- updatedAt number

Indexes: `userId`

Reasoning: Lets users resume onboarding and powers analytics on funnel drop‑off.

#### 10) pricing_cache (optional)
Purpose: Cache Polar products/prices for fast rendering.

Fields:
- payload any
- fetchedAt number

Reasoning: Avoid cold path to Polar; TTL managed in the action.

---

### How loaders/actions use this schema

- Video page loader:
  1) Fetch `videos` by slug + `video_assets`.
  2) Determine entitlement via (`subscriptions.status` active) OR `entitlements` match OR `videos.previewUnlocked`.
  3) If provider=stream and entitled → action mints signed token; else return preview with blur overlay and unlocked intro videos.

- Catalog/Sidebar:
  - Query `modules` by (`examBoard`,`tier`), then `videos` by `moduleId` with order.

- Resources tab:
  - Query `resources` by (ownerType, ownerId); construct R2 URLs (public or signed GET).

- Progress:
  - Upsert `view_events` milestones; compute completion per module via last `complete` or >90% progress.

---

### Why these tables?

- Separate identity (`videos`) from storage (`video_assets`) to pivot between Stream and R2 without data loss.
- `modules`+`videos` mirrors the UI (left sidebar → video panel) and makes ordering explicit.
- `entitlements` extends subscription gating to support trials, freebies, or educator access while keeping UX (no redirects, preview state).
- `resources` acknowledges tutoring needs (past papers, PDFs, images) and keeps binaries in R2 for low cost.
- `profiles` and `onboarding_steps` provide deterministic onboarding and localization without overloading `users`.
- `view_events` enables progress and analytics with minimal write volume.
- `sms_notifications` gives traceability for parental engagement.

---

### Implementation notes

- Use `v.string()`/`v.number()`/`v.boolean()`/`v.literal()` in `defineTable`; create indexes shown above.
- Keep table/document sizes within Convex limits (1 MiB per doc; keep `payload` fields compact).
- For high‑cardinality logs (view events), consider daily compaction to per‑video aggregates.
- For Stream, store only the playback URL/token in state; tokens should be minted per request and not persisted.

