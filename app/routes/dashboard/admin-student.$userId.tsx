import type { Route } from "./+types/admin-student.$userId";
import { useUser } from "@clerk/react-router";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Link, href } from "react-router";
import { MonochromeBarChart } from "~/components/ui/monochrome-bar-chart";

export async function loader(args: Route.LoaderArgs) {
  const { getAuth } = await import("@clerk/react-router/ssr.server");
  const { redirect } = await import("react-router");
  const auth = await getAuth(args);
  if (!auth.userId) {
    throw redirect("/sign-in");
  }
  return {};
}

export default function AdminStudentDetail({ params }: Route.ComponentProps) {
  const { user, isLoaded } = useUser();
  const adminEmailsRaw = (import.meta as any).env?.VITE_ADMIN_EMAILS || (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@example.com";
  const adminEmails = String(adminEmailsRaw)
    .split(/[;,\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const isAdmin = !!user?.primaryEmailAddress?.emailAddress && adminEmails.includes(user.primaryEmailAddress.emailAddress.toLowerCase());

  const detail = useQuery(api.progress.adminStudentDetail, { userId: params.userId } as any);
  const daily = useQuery(api.progress.adminDailyCompletions, { userId: params.userId, days: 30 } as any);

  if (!isLoaded) return null;
  if (!isAdmin) return <div className="p-6">Not authorized.</div>;

  const d = detail;
  const series = (daily || []).map((x: any) => ({ label: x.date, value: x.completed }));

  return (
    <div className="container mx-auto p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <h1 className="text-xl font-semibold sm:text-2xl">Student Detail</h1>
          <div className="text-sm text-muted-foreground">{params.userId}</div>
        </div>
        <Link to={href("/admin/students") as any} className="text-sm underline">Back to list</Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Overview</CardTitle></CardHeader>
          <CardContent>
            {d ? (
              <div className="space-y-2 text-sm">
                <div><span className="text-muted-foreground">Progress:</span> <span className="font-medium">{d.completedModules}/{d.totalModules} ({Math.round(d.overallPercent)}%)</span></div>
                <div><span className="text-muted-foreground">Velocity:</span> <span className="font-medium">{(d.modulesPerDay || 0).toFixed(2)} / day</span></div>
                <div><span className="text-muted-foreground">ETA:</span> <span className="font-medium">{d.etaDate ? new Date(d.etaDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) : "—"} {d.etaDays != null ? `(${d.etaDays}d)` : ""}</span></div>
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">Loading…</div>
            )}
          </CardContent>
        </Card>
        <div className="lg:col-span-2">
          <MonochromeBarChart data={series} title="Daily Completions" description="Last 30 days" />
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Modules</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {(d?.modules || []).map((m: any) => (
              <div key={m.moduleId} className="rounded-md border px-3 py-2 text-sm flex items-center justify-between">
                <div className="min-w-0">
                  <div className="truncate font-medium">{m.title}</div>
                  <div className="text-xs text-muted-foreground">{m.subject || "Module"}</div>
                </div>
                <Badge variant={m.completed ? "default" : "secondary"}>{m.percent ?? 0}%</Badge>
              </div>
            ))}
            {(!d || (d.modules || []).length === 0) && (
              <div className="text-sm text-muted-foreground">No modules.</div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}


