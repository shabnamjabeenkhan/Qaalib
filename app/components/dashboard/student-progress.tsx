"use client"

import * as React from "react"
import { useMutation, useQuery } from "convex/react"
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
import { Checkbox } from "~/components/ui/checkbox"
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts"
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "~/components/ui/chart"

const chartConfig = {
  remaining: {
    label: "Remaining",
    color: "var(--primary)",
  },
} satisfies ChartConfig

function formatDateISOToShort(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

export function StudentProgressCards() {
  const overview = useQuery(api.progress.overview)
  const etaLabel = overview?.etaDate ? formatDateISOToShort(overview.etaDate) : "—"

  return (
    <div className="flex flex-row flex-wrap gap-4 px-4 *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs lg:px-6">
      <Card className="@container/card flex-1 min-w-[220px] max-w-[350px]">
        <CardHeader>
          <CardDescription>Overall Progress</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {overview ? `${overview.overallPercent}%` : "—"}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">{overview ? `${overview.completedModules}/${overview.totalModules}` : "—"}</Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="text-muted-foreground">Modules completed</div>
        </CardFooter>
      </Card>
      <Card className="@container/card flex-1 min-w-[220px] max-w-[350px]">
        <CardHeader>
          <CardDescription>Velocity</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {overview ? (overview.modulesPerDay || 0).toFixed(2) : "—"}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">mods/day</Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="text-muted-foreground">Avg last 14 days</div>
        </CardFooter>
      </Card>
      <Card className="@container/card flex-1 min-w-[220px] max-w-[350px]">
        <CardHeader>
          <CardDescription>Remaining</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {overview ? overview.remaining : "—"}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">modules</Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="text-muted-foreground">To reach 100%</div>
        </CardFooter>
      </Card>
      <Card className="@container/card flex-1 min-w-[220px] max-w-[350px]">
        <CardHeader>
          <CardDescription>ETA</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {etaLabel}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">{overview?.etaDays ? `${overview.etaDays} days` : "—"}</Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="text-muted-foreground">Projected completion</div>
        </CardFooter>
      </Card>
    </div>
  )
}

export function BurndownChart() {
  const series = useQuery(api.progress.burndown, { days: 30 } as any)

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle>Burndown</CardTitle>
        <CardDescription>
          <span className="hidden @[540px]/card:block">Remaining modules over the last 30 days</span>
          <span className="@[540px]/card:hidden">Last 30 days</span>
        </CardDescription>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        <ChartContainer config={chartConfig} className="aspect-auto h-[250px] w-full">
          <AreaChart data={series || []}>
            <defs>
              <linearGradient id="fillRemaining" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-remaining)" stopOpacity={0.9} />
                <stop offset="95%" stopColor="var(--color-remaining)" stopOpacity={0.1} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={32}
            />
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent indicator="dot" />}
            />
            <Area dataKey="remaining" type="natural" fill="url(#fillRemaining)" stroke="var(--color-remaining)" />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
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
    <div className="flex flex-col gap-6">
      <StudentProgressCards />
      <BurndownChart />
      {/* <ModuleChecklist /> */}
    </div>
  )
}


