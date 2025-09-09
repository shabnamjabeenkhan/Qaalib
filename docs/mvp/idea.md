### MVP Idea (Convex‑only uploads)

Scope:
- Bilingual GCSE/IGCSE maths platform with short videos, notes, quizzes, progress tracking, and SMS (optional).
- Upload and serve all files (videos, PDFs, images) via Convex File Storage (`storage.generateUploadUrl`, `storage.getUrl`).
- No Cloudflare R2/Stream in MVP. Keep a migration path for later.

Features kept:
- Auth with Clerk; subscription with Polar; dashboard, modules, progress; preview gating (no redirects); SMS milestones; resources per module.

Features out (MVP):
- Cloudflare Stream/R2, ABR/HLS pipeline, CDN tuning.

Flow:
1) Onboarding: exam board → subject/tier → optional phone (opt‑in SMS)
2) Dashboard: left modules, main video/notes, quiz, progress bar; resources tab (PDFs from Convex)
3) Gating: unlocked intro modules always visible; locked content shows blur overlay and upgrade panel (no redirect)
4) Admin: upload videos/PDFs via `generateUploadUrl`; publish; attach to modules

Why this MVP:
- Fastest path: one storage system (Convex) for all assets and metadata.
- Fewer moving parts; easy to test locally.
- Clear path to later migrate binaries to R2/Stream while keeping the same metadata schema.

Risks/Tradeoffs:
- Large 4K streaming at scale will be costlier and less robust than ABR on a CDN. Acceptable for MVP/pilot.
- Recommend keeping video durations modest (10–15 min) and bitrates reasonable.


