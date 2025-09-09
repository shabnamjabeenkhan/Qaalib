### Qaalib: core blueprint (focused)

— What we’re building
- Bilingual (English–Somali) GCSE/IGCSE maths platform with short annotated videos, quizzes/homework, progress, parental SMS, and printable non‑accredited certificates.
- Price: £15/month or £89/year. Cancel anytime.

— Core user flow (from your diagram)
1) User signs up → chooses exam board (Edexcel, Cambridge, OCR, AQA) → chooses subject/curriculum tier (GCSE/IGCSE; Foundation/Higher) → optional parent/own phone for SMS → lands on dashboard.
2) Dashboard layout per subject: left sidebar modules; main panel with video player, summary/notes, quiz widget; progress bar at top; tab to past papers. Admin can attach notes and past‑paper questions per module.

— MVP scope (ship first)
- Onboarding flow above, gated content, videos + notes + quiz, progress bar, SMS notifications (opt‑in), and downloadable completion certificate.

— Non‑goals (v1)
- Live tutoring. Accreditation. Full school admin. Keep these out of the first cut.

### App blueprint and implementation plan

This document lays out the core features, how we’ll implement them in this codebase (React Router v7 + Convex + Clerk + Polar + Tailwind), and the video delivery approach (Convex vs Cloudflare R2 + HLS).

### Core features
- **Auth**: Clerk for sign-in/up, server loaders for user context, protected dashboard routes.
- **Subscriptions**: Polar checkouts, webhooks → Convex mutations to persist subscription state.
- **Dashboard**: User home, settings, chat (optional), subscription management.
- **Video library**: Catalog, player with adaptive bitrate HLS, progress/bookmarks, access gating by plan.
- **Admin**: Upload/publish videos, manage metadata, pricing toggles.
- **Admin**: Upload extra resources (PDFs/images/notes) per module or video (stored in R2; referenced in Convex).
- **Notifications (optional)**: Twilio SMS to parent/adult numbers for progress milestones (20/40/60/80/100%) and weekly digests. Opt‑in at onboarding; can add/update later in settings.
- **Notification guardrails**: User‑configurable milestone frequency, quiet hours (e.g., 21:00–07:00), and a monthly SMS cap. Respect STOP keywords; duplicate/milestone idempotency to avoid spam.
- **Monitoring**: Optional Sentry/OpenStatus hooks.

### Architecture fit with current stack
- **Routing**: React Router v7 framework mode with loaders/actions. Keep route types via `./+types/*` imports (run `npm run typecheck` after adding routes).
- **State/data**: Convex for real‑time queries/mutations and background actions. Tables for `users`, `subscriptions`, `videos`, `video_assets`, `view_events`.
- **Auth**: `@clerk/react-router` in layout and loaders to gate routes like `/dashboard/*`.
- **Billing**: Polar already integrated; continue using Convex actions for checkout, portal, and webhook handling.
- **Styling/UI**: Tailwind v4 + shadcn.

### Internationalization (English–Somali)
- Use `i18next` with JSON resources; language toggle in header; persist choice in localStorage.
- Author content strings and UI chrome in both languages. Videos are recorded bilingually (English+Somali) by the tutor; no captions/subtitles are required.

### Onboarding routes (exam board → subject → phone)
- `routes/onboarding/layout.tsx` with `<Outlet/>`.
- Steps:
  - `routes/onboarding.exam-board.tsx` → store selection in Convex (user profile).
  - `routes/onboarding.subject.tsx` → board + tier + pathway.
  - `routes/onboarding.phone.tsx` (optional) → collect E.164 phone; optional OTP verify; save `smsOptIn` and consent.
- After completion: redirect to `href("/dashboard")`.

### Minimal roadmap (sequential, shippable slices)
1) Auth + gated dashboard
- Add/confirm dashboard routes are protected by Clerk; ensure loaders read user/subscription state from Convex.

2) Subscriptions end‑to‑end
- Keep Polar product/price fetch (already wired in). Verify webhook path persists `customerId`, `status`, and `amount` into Convex.

3) Video domain model in Convex
- Tables (illustrative):
  - `videos` { id, slug, title, description, durationSec, createdBy, publishedAt }
  - `video_assets` { id, videoId, kind: "hls", variant: "720p|1080p|2160p", playlistUrl, posterUrl, bytes, createdAt }
  - `view_events` { id, videoId, userId, positionSec, kind: "progress|complete", createdAt }
  - `entitlements` (optional) { userId, videoId or collectionId, source: "subscription|purchase" }

4) Player route + HLS integration
- Route `routes/video.$slug.tsx`
  - loader: fetch video by slug + HLS master playlist URL (from `video_assets` or computed).
  - component: initialize HLS.js on a `<video>` element; fallback to native HLS on Safari.
- Track progress via `useFetcher` posting milestones (e.g., 20/50/90%).

— Entitlements & gating (no redirects)
- If `entitled=false`, the loader still returns data with `preview=true` and a list of free intro modules (e.g., first 1–2 per topic).
- The page renders normally but the main player/notes area shows a blur overlay and an upgrade CTA inside the dashboard. Users can explore navigation and watch unlocked intro videos.
- Upgrading happens in‑place via a pricing/upgrade panel; no cross‑page redirect flow.

5) Catalog/browse
- Route `routes/videos.tsx` with search/sort, server loader.

6) Admin upload/publish (staff‑only)
- Two modes:
  - Prototype: upload smaller files via Convex `storage.generateUploadUrl()` (good for <1–2 GB assets and quick demos).
  - Production: use Cloudflare R2 and pre‑encoded HLS folders (see below). Admin UI stores metadata + playlist URLs in Convex.

### Video hosting: Convex vs Cloudflare R2 + HLS vs Cloudflare Stream

— Convex file storage
- Pros: fully integrated with Convex auth; simple uploads via `storage.generateUploadUrl()`; unlimited file size by streaming upload; HTTP action uploads limited to ~20 MB requests (docs). Great for images/docs/small media.
- Cons for 4K streaming: not a video CDN; file bandwidth billed per Convex limits, and large‑scale 4K delivery + adaptive bitrate is non‑trivial. Suitable for prototypes, thumbnails, short clips, or storing posters/subtitles.
- References: Convex Upload URLs and limits (docs.convex.dev/file-storage/upload-files, docs.convex.dev/production/state/limits).

— Cloudflare R2 + HLS (DIY pipeline)
- Encode variants (e.g., 720p/1080p/2160p) with ffmpeg, segment at ~4s, generate `.m3u8` playlists.
- Upload HLS folder structure to R2 (S3‑compatible) via `rclone` or CI job.
- Serve via public R2 or behind Cloudflare (zero egress). Use ABR player (HLS.js) for broad browser support; native HLS on Safari.
- Store only metadata + playlist URLs in Convex. Optionally gate access by checking entitlement in a route loader and returning a signed URL or a tokenized path.
- Cost profile: storage at ~$0.015/GB‑mo; Class B GETs at ~$0.36/million; egress $0 (per Cloudflare R2 pricing). Requests are usually negligible compared to storage.

— Cloudflare Stream (managed video hosting)
- What you get: managed upload, encoding, storage by minutes, global delivery, player, DRM‑like token gating (signed tokens), analytics.
- Pricing (Stream docs):
  - Minutes stored: prepaid $5 per 1,000 minutes
  - Minutes delivered: $1 per 1,000 minutes
  - Encoding/ingress/egress: included in the above; no extra egress fees
- Integration steps:
  1) Provision Stream in Cloudflare dashboard; get account ID + API token.
  2) Upload videos via API (TUS/direct upload) or Upload‑from‑link.
  3) Mark videos private and generate signed playback tokens on demand from server route/Convex action.
  4) Use Stream Player or your HLS/DASH player with the Stream manifest URL including the token.
  5) Store `videoId` and metadata in Convex; check entitlements in loaders before issuing tokens.
- Access control: Use Stream’s signed URL tokens (JWT‑style) with expiry and optional rules.
- When to choose Stream: You want zero pipeline maintenance (no ffmpeg/rclone), built‑in multi‑bitrate, and predictable per‑minute billing tied to video duration and watch time.

— Recommendation for Qaalib
- Use Cloudflare Stream for MVP to minimize ops (uploads, encoding, ABR, signed playback, analytics handled). Keep Convex for metadata/entitlements and signed token minting.
- Keep an escape hatch: If cost requirements demand near‑zero delivery cost, migrate playlists to R2 + HLS using the same Convex metadata.

### Concrete HLS integration steps
1) Prepare encodes (local or CI)
- Example shape (pseudo‑ffmpeg):
```bash
ffmpeg -i input.mp4 \
  -map 0:v -map 0:a -c:v libx264 -preset veryfast -g 48 -keyint_min 48 -sc_threshold 0 \
  -s:v:0 1280x720  -b:v:0 1200k -profile:v:0 main  -level:v:0 3.1 \
  -s:v:1 1920x1080 -b:v:1 2500k -profile:v:1 high  -level:v:1 4.2 \
  -s:v:2 3840x2160 -b:v:2 8000k -profile:v:2 high  -level:v:2 5.1 \
  -c:a aac -b:a 128k -ac 2 \
  -var_stream_map "v:0,a:0 v:1,a:0 v:2,a:0" \
  -hls_time 4 -hls_playlist_type vod -hls_flags independent_segments \
  -master_pl_name master.m3u8 -hls_segment_filename "out_%v/seg_%03d.ts" out_%v/playlist.m3u8
```

2) Upload to R2 (S3‑compatible)
```bash
rclone copy ./out r2:your-bucket/videos/my-video-slug
```

3) Store metadata in Convex (admin only)
- Insert in `videos` and one row per variant in `video_assets` with `playlistUrl` pointing at `.../master.m3u8` and optional poster image.

4) Route loader (sketch)
```ts
// routes/video.$slug.tsx
import type { Route } from "./+types/video.$slug";
import { data } from "react-router";
import { api } from "~/convex/_generated/api";

export async function loader({ params }: Route.LoaderArgs) {
  const video = await someQueryToFetchVideo(params.slug);
  if (!video) throw data("Not found", { status: 404 });
  // Optional: entitlement check before exposing playlistUrl
  return { video };
}
```

5) Component with HLS.js
```tsx
// inside route component
import Hls from "hls.js";
useEffect(() => {
  const video = videoRef.current!;
  if (Hls.isSupported()) {
    const hls = new Hls();
    hls.loadSource(loaderData.video.masterPlaylistUrl);
    hls.attachMedia(video);
    return () => hls.destroy();
  } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
    video.src = loaderData.video.masterPlaylistUrl;
  }
}, [loaderData.video.masterPlaylistUrl]);
```

### Security and access control
- Keep R2 objects private and proxy via a short‑lived signed URL from a route loader or Convex action. Or restrict by Origin headers + tokenized query string.
- Gate the route with subscription checks (Convex query on `userId`). Never redirect; return `entitled` + `preview` flags and render overlay when locked.

### How hard is hosting video on Convex?
- Easy for small files and prototypes: upload URLs make client uploads simple. For production 4K streaming, Convex is not a streaming CDN and bandwidth can add cost; ABR/segmenting/origin caching is not built‑in. Use Convex for metadata, access decisions, and signed URL issuance; use R2 (or a specialized video CDN) for storage+delivery.

### Operational notes
- Encoding pipeline can run locally or in CI (GitHub Actions + self‑hosted runner for ffmpeg). For large batches, consider Cloudflare Workers + queues to pre‑warm caches or pre‑sign URLs on publish.
- Observability: log HLS errors in the player, emit `view_events` to Convex for analytics.

### Sources
- Cloudflare R2 pricing: developers.cloudflare.com/r2/pricing
- Convex file storage + limits: docs.convex.dev/file-storage/upload-files, docs.convex.dev/production/state/limits


