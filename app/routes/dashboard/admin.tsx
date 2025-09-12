import type { Route } from "./+types/admin";
import { useUser } from "@clerk/react-router";
import { useNavigate } from "react-router";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

export async function loader(args: Route.LoaderArgs) {
  const { getAuth } = await import("@clerk/react-router/ssr.server");
  const { redirect } = await import("react-router");
  const auth = await getAuth(args);
  if (!auth.userId) {
    throw redirect("/sign-in");
  }
  return {};
}

export default function AdminPage(_: Route.ComponentProps) {
  const { user, isLoaded } = useUser();
  const navigate = useNavigate();
  const adminEmailsRaw = (import.meta as any).env?.VITE_ADMIN_EMAILS || (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@example.com";
  const adminEmails = String(adminEmailsRaw)
    .split(/[;,\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const isAdmin = !!user?.primaryEmailAddress?.emailAddress && adminEmails.includes(user.primaryEmailAddress.emailAddress.toLowerCase());

  const createVideo = useMutation(api.videos.createVideo);
  const generateUploadUrl = useMutation(api.videos.generateUploadUrl);
  const attachAsset = useMutation(api.videos.attachAsset);
  const createModule = useMutation(api.modules.createModule);
  const listModules = useQuery(api.modules.listModules, {} as any);

  // Module creation form
  const [moduleTitle, setModuleTitle] = useState("");
  const [moduleSlug, setModuleSlug] = useState("");
  // Video upload form
  const [videoTitle, setVideoTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [moduleId, setModuleId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [etaSeconds, setEtaSeconds] = useState<number | null>(null);

  if (!isLoaded) return null;

  if (!isAdmin) {
    if (typeof window !== "undefined") {
      queueMicrotask(() => navigate("/dashboard", { replace: true }));
    }
    return null;
  }

  function formatEta(seconds: number | null) {
    if (seconds == null || !isFinite(seconds)) return "";
    const s = Math.max(0, Math.round(seconds));
    if (s < 60) return `${s}s left`;
    const m = Math.floor(s / 60);
    const rs = s % 60;
    return `${m}m ${rs}s left`;
  }

  async function uploadWithProgress(url: string, f: File) {
    return await new Promise<any>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url, true);
      xhr.setRequestHeader("Content-Type", f.type);
      const start = Date.now();
      xhr.upload.onprogress = (evt) => {
        const total = evt.lengthComputable ? evt.total : f.size;
        const loaded = evt.loaded;
        const pct = total ? (loaded / total) * 100 : 0;
        const elapsed = (Date.now() - start) / 1000;
        const speed = elapsed > 0 ? loaded / elapsed : 0; // bytes/sec
        const remaining = Math.max(0, total - loaded);
        const eta = speed > 0 ? remaining / speed : null;
        setProgress(pct);
        setEtaSeconds(eta);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText));
          } catch {
            resolve({});
          }
        } else {
          reject(new Error(`Upload failed: ${xhr.status} ${xhr.statusText}`));
        }
      };
      xhr.onerror = () => reject(new Error("Network error during upload"));
      xhr.send(f);
    });
  }

  const handleSubmit: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!file || !moduleId) return;
    if (!videoTitle.trim()) return;
    setBusy(true);
    setProgress(0);
    setEtaSeconds(null);
    try {
      const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const inferredSlug = slugify(videoTitle);
      const videoId = await createVideo({ slug: inferredSlug, title: videoTitle, moduleId: moduleId as any });
      const url = await generateUploadUrl();
      const json = await uploadWithProgress(url, file);
      await attachAsset({ videoId, storageId: json.storageId });
      setFile(null);
      setVideoTitle("");
      setToast("Video uploaded successfully");
    } finally {
      setBusy(false);
      setTimeout(() => setToast(null), 2000);
    }
  };

  const handleCreateModule: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!moduleTitle || !moduleSlug) return;
    setBusy(true);
    try {
      await createModule({ title: moduleTitle, slug: moduleSlug });
      setModuleTitle("");
      setModuleSlug("");
      setToast("Module created");
    } finally {
      setBusy(false);
      setTimeout(() => setToast(null), 2000);
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Admin Panel</h1>
        {busy && <div className="text-sm text-muted-foreground">Processing…</div>}
      </div>

      {toast && (
        <div className="rounded-md bg-green-50 text-green-800 border border-green-200 px-3 py-2 text-sm">{toast}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-base">Create Module</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreateModule} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input className="border p-2 rounded" placeholder="Module title" value={moduleTitle} onChange={(e) => setModuleTitle(e.target.value)} />
              <input className="border p-2 rounded" placeholder="Module slug" value={moduleSlug} onChange={(e) => setModuleSlug(e.target.value)} />
              <button className="border px-3 py-2 rounded" type="submit" disabled={busy}>Create Module</button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Modules</CardTitle></CardHeader>
          <CardContent>
            {listModules === undefined ? (
              <div className="space-y-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : (
              <ul className="space-y-2">
                {(listModules ?? []).map((m: any) => (
                  <li key={m._id} className="flex items-center justify-between gap-2 border rounded px-3 py-2">
                    <div className="text-sm font-medium">{m.title}</div>
                    <button className="text-blue-600 underline text-sm" onClick={() => setModuleId(m._id)}>Select</button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Upload Video to Selected Module</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select className="border p-2 rounded" value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
              <option value="">Select module…</option>
              {listModules?.map((m: any) => (
                <option key={m._id} value={m._id}>{m.title}</option>
              ))}
            </select>
            <input className="border p-2 rounded" placeholder="Video title" value={videoTitle} onChange={(e) => setVideoTitle(e.target.value)} required />
            <input className="border p-2 rounded" type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <button className="border px-3 py-2 rounded disabled:opacity-60" type="submit" disabled={busy || !moduleId || !file || !videoTitle.trim()}>
              {busy ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
                  <span>Uploading {Math.round(progress)}% {formatEta(etaSeconds)}</span>
                </span>
              ) : (
                "Upload Video"
              )}
            </button>
            {busy && (
              <div className="col-span-1 sm:col-span-2 h-2 w-full bg-gray-200 rounded overflow-hidden">
                <div className="h-full bg-blue-600 transition-[width]" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
              </div>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}


