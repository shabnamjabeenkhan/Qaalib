## Student Progress Tracking (MVP)

This document specifies the minimal schema, backend API, and UI changes to enable genuine progress metrics for students, including projected completion date (ETA), velocity, and a burndown graph. Modules can be marked completed per user and persist across sessions.

### Goals

- Track per-user per-module completion and percent
- Show high-signal dashboard metrics: overall percent, modules/day, remaining, ETA
- Display a burndown chart of remaining modules over time
- Provide a checklist to mark modules complete inline

---

### Schema Changes (Convex)

File: `convex/schema.ts`

Added table `user_module_progress`:

```ts
user_module_progress: defineTable({
  userId: v.string(),            // Clerk subject / tokenIdentifier
  moduleId: v.id("modules"),
  completed: v.optional(v.boolean()),
  percent: v.optional(v.number()), // 0..100
  startedAt: v.optional(v.number()),
  completedAt: v.optional(v.number()),
  updatedAt: v.optional(v.number()),
})
  .index("by_user_module", ["userId", "moduleId"]) 
  .index("by_user", ["userId"])
```

Notes:

- `userId` uses Clerk identity subject (Convex `ctx.auth.getUserIdentity().subject`).
- We maintain simple `completed` boolean and `percent` for future finer granularity.
- Timestamps support velocity and burn projections.

---

### Backend API (Convex)

File: `convex/progress.ts`

Exports:

- `list` → all progress rows for current user
- `toggleComplete({ moduleId })` → toggle completion for the given module
- `setPercent({ moduleId, percent })` → set normalized percent (0..100)
- `overview()` → returns:
  - `totalModules`, `completedModules`, `overallPercent`
  - `modulesPerDay` (avg over last 14 days)
  - `remaining`, `etaDays`, `etaDate` (ISO)
- `burndown({ days = 30 })` → `[ { date: "YYYY-MM-DD", remaining } ]`

Usage from client:

```ts
import { useQuery, useMutation } from "convex/react";
import { api } from "~/convex/_generated/api";

const overview = useQuery(api.progress.overview);
const series = useQuery(api.progress.burndown, { days: 30 } as any);
const toggle = useMutation(api.progress.toggleComplete);
await toggle({ moduleId } as any);
```

---

### UI Changes

Files:

- `app/components/dashboard/student-progress.tsx` (new)
  - `StudentProgressCards` → cards with overall %, velocity, remaining, ETA
  - `BurndownChart` → area chart of remaining modules
  - `ModuleChecklist` → list modules with checkboxes to toggle completion

- `app/routes/dashboard/index.tsx`
  - Replace placeholder metrics with `<StudentProgress />` for non-admin users

Example usage:

```tsx
import StudentProgress from "~/components/dashboard/student-progress";

{!isAdmin && (
  <StudentProgress />
)}
```

---

### Data Source

- Modules come from `convex/modules.ts` (`listModules`)
- Progress comes from `convex/progress.ts`

---

### ETA and Velocity Method

- Velocity: Group `completedAt` over last 14 days, average per day
- ETA: `remaining / modulesPerDay` (ceil), fallback to null if no velocity
- Burndown: Start from total modules, subtract per-day completions over window

---

### Rollout Steps

1. Deploy Convex schema changes (no breaking changes to existing tables)
2. Deploy `convex/progress.ts`
3. Deploy frontend components
4. Start dev server or run type generation
   - `npm run dev` or `npm run typecheck`

---

### Edge Cases & Notes

- If there are 0 modules, overview returns zeros and chart is empty
- If no recent completions, `modulesPerDay` is 0 and ETA is null
- `setPercent` will mark complete when `percent === 100`
- Toggle only flips `completed` and sets timestamps accordingly

---

### Future Enhancements (Optional)

- Track per-video or per-resource progress and aggregate to module percent
- Weighted modules (time estimates) to improve ETA quality
- Store history snapshots for more accurate burndown beyond completion timestamps
- Instructor analytics (cohort progress, outliers)


