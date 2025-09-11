"use client"

import * as React from "react"
import { useQuery } from "convex/react"
import { api } from "../../../convex/_generated/api"
import { Badge } from "~/components/ui/badge"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { MonochromeBarChart } from "~/components/ui/monochrome-bar-chart"
import { useI18n } from "~/lib/i18n"

function formatDateISOToShort(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

export function StudentProgressCards() {
  const { t } = useI18n()
  const overview = useQuery(api.progress.overview)
  const etaLabel = overview?.etaDate ? formatDateISOToShort(overview.etaDate) : "—"

  return (
    <div className="flex flex-row flex-wrap gap-4 px-4 *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs lg:px-6">
      <Card className="@container/card flex-1 min-w-[220px] max-w-[350px]">
        <CardHeader>
          <CardDescription>{t("sp.overall")}</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {overview ? `${overview.overallPercent}%` : "—"}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">{overview ? `${overview.completedModules}/${overview.totalModules}` : "—"}</Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="text-muted-foreground">{t("sp.modulesCompleted")}</div>
        </CardFooter>
      </Card>
      <Card className="@container/card flex-1 min-w-[220px] max-w-[350px]">
        <CardHeader>
          <CardDescription>{t("sp.velocity")}</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {overview ? (overview.modulesPerDay || 0).toFixed(2) : "—"}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">{t("sp.modsPerDay")}</Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="text-muted-foreground">
            {overview?.velocityMethod === "ewma"
              ? `EWMA (half-life ${overview?.velocityHalfLifeDays ?? 7}d, lookback ${overview?.velocityLookbackDays ?? overview?.velocityWindowDays ?? 14}d)`
              : `Avg last ${overview?.velocityWindowDays ?? 14} days`}
          </div>
        </CardFooter>
      </Card>
      <Card className="@container/card flex-1 min-w-[220px] max-w-[350px]">
        <CardHeader>
          <CardDescription>{t("sp.remaining")}</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {overview ? overview.remaining : "—"}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">{t("sp.modules")}</Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="text-muted-foreground">To reach 100%</div>
        </CardFooter>
      </Card>
      <Card className="@container/card flex-1 min-w-[220px] max-w-[350px]">
        <CardHeader>
          <CardDescription>{t("sp.eta")}</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {etaLabel}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">{overview?.etaDays ? `${overview.etaDays} days` : "—"}</Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="text-muted-foreground">{t("sp.projected")}</div>
        </CardFooter>
      </Card>
    </div>
  )
}

export function DailyCompletionsChart() {
  const series = useQuery(api.progress.dailyCompletions, { days: 30 } as any)
  const data = (series || []).map((d: any) => ({ label: d.date, value: d.completed }))
  const { t } = useI18n()
  return (
    <MonochromeBarChart
      data={data}
      title={t("sp.dailyCompletions")}
      description={t("sp.last30")}
    />
  )
}

// export function ModuleChecklist() {
//   const modules = useQuery(api.modules.listModules, {} as any) || []
//   const progress = useQuery(api.progress.list) || []
//   const toggle = useMutation(api.progress.toggleComplete)

//   const byModule: Record<string, any> = {}
//   for (const p of progress) byModule[p.moduleId] = p

//   return (
//     <Card className="@container/card">
//       <CardHeader>
//         <CardTitle>Modules</CardTitle>
//         <CardDescription>Track your completion</CardDescription>
//       </CardHeader>
//       <CardContent>
//         <div className="flex flex-col gap-2">
//           {modules.map((m: any) => {
//             const p = byModule[m._id]
//             const checked = !!(p?.completed || p?.percent === 100)
//             return (
//               <label key={m._id} className="flex items-center gap-3 rounded-md border p-3 text-sm">
//                 <Checkbox
//                   checked={checked}
//                   onCheckedChange={async () => {
//                     await toggle({ moduleId: m._id } as any)
//                   }}
//                 />
//                 <span className="flex-1">{m.title}</span>
//                 <span className="text-muted-foreground text-xs min-w-20 text-right">{checked ? "Completed" : "In progress"}</span>
//               </label>
//             )
//           })}
//           {modules.length === 0 && (
//             <div className="text-sm text-muted-foreground">No modules yet.</div>
//           )}
//         </div>
//       </CardContent>
//     </Card>
//   )
// }

export default function StudentProgress() {
  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col gap-6 pb-6">
      <StudentProgressCards />
      <DailyCompletionsChart />
      {/* <ModuleChecklist /> */}
    </div>
  )
}


