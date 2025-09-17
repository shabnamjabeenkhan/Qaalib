import type { Route } from "./+types/admin-students";
import { useUser } from "@clerk/react-router";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { useMemo, useState } from "react";
import { Link, href } from "react-router";

// No server loader required; auth is handled globally and in component guard

function formatPercent(n?: number | null) {
  if (n == null || !isFinite(n)) return "—";
  return `${Math.round(n)}%`;
}

function formatEta(iso?: string | null, days?: number | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  const daysLabel = days != null ? `${days}d` : "";
  return daysLabel ? `${date} (${daysLabel})` : date;
}

export default function AdminStudents(_: Route.ComponentProps) {
  const { user, isLoaded } = useUser();
  const adminEmailsRaw = (import.meta as any).env?.VITE_ADMIN_EMAILS || (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@codeandcreed.tech";
  const adminEmails = String(adminEmailsRaw)
    .split(/[;,\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const userEmail = String(user?.primaryEmailAddress?.emailAddress || "").toLowerCase();
  const isAdmin = !!userEmail && adminEmails.includes(userEmail);
  const data = useQuery(api.progress.adminStudents, {} as any);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const allRows = useMemo(() => {
    const list = data || [];
    if (!q.trim()) return list;
    const s = q.toLowerCase();
    return list.filter((r: any) =>
      (r.name || "").toLowerCase().includes(s) ||
      (r.email || "").toLowerCase().includes(s) ||
      (r.profile?.examBoard || "").toLowerCase().includes(s) ||
      (r.profile?.tier || "").toLowerCase().includes(s) ||
      (r.profile?.pathway || "").toLowerCase().includes(s)
    );
  }, [data, q]);

  const rows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return Array.isArray(allRows) ? allRows.slice(start, start + pageSize) : allRows;
  }, [allRows, page]);

  const totalPages = Math.max(1, Math.ceil((Array.isArray(allRows) ? allRows.length : 0) / pageSize));

  function downloadCsv() {
    const list = Array.isArray(allRows) ? allRows : [];
    const headers = [
      "name",
      "email",
      "examBoard",
      "tier",
      "pathway",
      "completedModules",
      "totalModules",
      "overallPercent",
      "modulesPerDay",
      "etaDays",
      "etaDate",
    ];
    const lines = [headers.join(",")];
    for (const r of list) {
      const row = [
        r.name ?? "",
        r.email ?? "",
        r.profile?.examBoard ?? "",
        r.profile?.tier ?? "",
        r.profile?.pathway ?? "",
        String(r.completedModules ?? 0),
        String(r.totalModules ?? 0),
        String(r.overallPercent ?? 0),
        String(r.modulesPerDay ?? 0),
        r.etaDays == null ? "" : String(r.etaDays),
        r.etaDate ?? "",
      ];
      lines.push(row.map((x) => `"${String(x).replaceAll("\"", "\"\"")}"`).join(","));
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "students.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!isLoaded) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-sm">Not authorized.</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 sm:p-6 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Students</h1>
          <p className="text-sm text-muted-foreground">Progress, velocity, and projected completion.</p>
        </div>
        <div className="w-full sm:w-80 flex gap-2">
          <Input placeholder="Search students…" value={q} onChange={(e) => setQ(e.target.value)} />
          <Button variant="outline" onClick={downloadCsv}>CSV</Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">All Students</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto -mx-2 sm:mx-0">
            <div className="min-w-[800px] px-2 sm:px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[240px]">Student</TableHead>
                    <TableHead>Board/Tier/Pathway</TableHead>
                    <TableHead className="text-right">Progress</TableHead>
                    <TableHead className="text-right">Velocity</TableHead>
                    <TableHead className="text-right">ETA</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows === undefined && (
                    Array.from({ length: 6 }).map((_, i) => (
                      <TableRow key={`sk-${i}`}>
                        <TableCell className="py-6">Loading…</TableCell>
                        <TableCell />
                        <TableCell />
                        <TableCell />
                        <TableCell />
                      </TableRow>
                    ))
                  )}
                  {(rows || []).map((r: any) => (
                    <TableRow key={r.userId}>
                      <TableCell>
                        <div className="flex flex-col">
                          <Link to={href("/admin/students/:userId", { userId: r.userId })} className="font-medium leading-tight underline">
                            {r.name || "Unknown"}
                          </Link>
                          <span className="text-xs text-muted-foreground">{r.email}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          {r.profile?.examBoard && <Badge variant="secondary">{r.profile.examBoard}</Badge>}
                          {r.profile?.tier && <Badge variant="secondary">{r.profile.tier}</Badge>}
                          {r.profile?.pathway && <Badge variant="secondary">{r.profile.pathway}</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="tabular-nums">
                          {r.completedModules}/{r.totalModules}
                          <span className="ml-2 text-muted-foreground">{formatPercent(r.overallPercent)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{(r.modulesPerDay || 0).toFixed(2)} / day</TableCell>
                      <TableCell className="text-right tabular-nums">{formatEta(r.etaDate, r.etaDays)}</TableCell>
                    </TableRow>
                  ))}
                  {Array.isArray(rows) && rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                        No students found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          Page {page} of {totalPages}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</Button>
          <Button variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Next</Button>
        </div>
      </div>
    </div>
  );
}


