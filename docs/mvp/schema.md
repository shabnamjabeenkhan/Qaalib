### MVP Schema (Convex, uploads in Convex)

Use the full schema with these practical MVP notes:

- `video_assets`: set `provider="convex"`, store `storageId` instead of external URL; resolve with `storage.getUrl()` in loaders.
- `resources`: store `storageId` for PDFs/images as well.
- Keep `previewUnlocked` for intro modules to throttle bandwidth.
- SMS tables (`profiles.smsPrefs`, `sms_notifications`) unchanged; guardrails apply.

Minimal new fields for MVP:
- `video_assets.storageId` string (Convex storage ID)
- `resources.storageId` string

Reasoning: keeps metadata stable so later migration to R2/Stream is just a storage copy + field switch, not a schema redesign.


