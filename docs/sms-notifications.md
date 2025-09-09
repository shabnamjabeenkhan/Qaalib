### SMS Notifications (Twilio) – Design and Implementation

Goals:
- Allow students to add a parent/guardian phone during onboarding; adults can add their own.
- Send SMS on progress and module completion; optionally a weekly digest.
- GDPR‑friendly: explicit opt‑in, ability to opt‑out, audit trail.

#### Viability & pricing (sources: Twilio pricing pages)
- UK outbound SMS: $0.0524 per segment (approx ~£0.05). Inbound ~$0.0075.
- Somalia outbound SMS: $0.2655 per segment (approx ~£0.27). Sender ID supported.
- Messages are billed per 160‑char GSM segment; use concise templates.

#### Env vars
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_MESSAGING_SERVICE_SID` (recommended; pools numbers and handles compliance)

Optional for verification (if we add OTP to confirm phone ownership):
- `TWILIO_VERIFY_SERVICE_SID`

#### Data model (already added in schema.md)
- `profiles`: phone, smsOptIn.
- `sms_notifications`: userId, phone, template, payload, sentAt, status, error.

#### Events that trigger messages
- Milestones: when progress crosses 20%, 40%, 60%, 80%, and 100% for a module.
  - Compute progress as `watchedSeconds / video.durationSec` (or aggregated per module) and debounce.
  - Persist last sent milestone per (userId, moduleId) to avoid duplicates.
- Completion: `view_events` with kind=`complete` → fires the 100% milestone if not sent.
- Weekly digest (optional): scheduled Convex action aggregates progress and sends one summary message per opted‑in phone.

#### Templates (examples)
- `ModuleProgress`: "Qaalib: {studentName} reached {percent}% in {moduleTitle}."
- `ModuleComplete`: "Qaalib: {studentName} completed {moduleTitle}. Great progress!"
- `WeeklyDigest`: "Qaalib: This week {studentName} watched {minutes} min and completed {n} modules."

Keep <160 chars; insert only essential dynamic fields.

#### Convex actions
- `sms.send(template, userId, phone, payload)`
  - validate `profiles.smsOptIn === true` (unless it is the user’s own phone and they opted in)
  - idempotency key: `${template}:${userId}:${payload.moduleId ?? ''}` to avoid duplicates
  - call Twilio Messages API with Messaging Service SID; log row to `sms_notifications`
- `sms.verifyStart(phone)` / `sms.verifyCheck(phone, code)` (optional)
  - integrate Twilio Verify for OTP flow during onboarding

#### Onboarding UX
- Phone step: collect `phone` (E.164), checkbox for `smsOptIn` (parents/adults). Display consent copy.
- On submit: optionally send OTP via `sms.verifyStart` → user enters code → `sms.verifyCheck` → set `smsOptIn=true`.

#### Rate limiting & delivery hygiene
- Cap per‑phone sends (defaults): max 3 transactional/day + 1 digest/day; max 10 transactional/week.
- Quiet hours: do not send between 21:00–07:00 user local time; queue for morning.
- Skip duplicate milestones using (`userId`,`moduleId`,`milestonePct`) idempotency key.
- Respect STOP/START keywords (Twilio Messaging Service handles opt‑out automatically); on STOP set `profiles.smsOptIn=false`.
- Per‑month budget cap (configurable): stop at X SMS/month; show in settings.

#### User‑visible preferences
- Settings page toggles:
  - Opt‑in/Opt‑out
  - Milestone frequency: Off | 20/40/60/80/100 | 40/80/100 | 100 only
  - Quiet hours window
  - Monthly SMS cap (e.g., 20)

#### Failure handling
- Store `status=failed` and `error` in `sms_notifications` on Twilio error callbacks.
- Expose a simple admin page to re‑try failed notifications.

#### Monitoring
- Emit counts to an analytics panel: sent/failed per day; per‑template success rate.

#### Minimal code sketch (Convex action)
```
// action sms/send.ts (sketch)
import { action } from "../_generated/server";

export const send = action({
  args: { template: v.string(), userId: v.string(), phone: v.string(), payload: v.any() },
  handler: async (ctx, args) => {
    // 1) entitlement/opt‑in checks
    // 2) idempotency check in sms_notifications (use milestone key)
    // 3) call Twilio REST API with Messaging Service SID
    // 4) insert row in sms_notifications with status
  }
});
```

This keeps SMS purely transactional (progress/complete) and optional. Parents/adults can opt‑in/out any time.


