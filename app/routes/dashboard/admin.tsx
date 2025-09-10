import type { Route } from "./+types/admin";
import { useUser } from "@clerk/react-router";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

export async function loader(_: Route.LoaderArgs) {
  return {};
}

export default function AdminPage(_: Route.ComponentProps) {
  const { user } = useUser();
  const adminEmail = import.meta.env.VITE_ADMIN_EMAIL || "admin@example.com";
  const isAdmin = !!user?.primaryEmailAddress?.emailAddress && user.primaryEmailAddress.emailAddress === adminEmail;

  const createVideo = useMutation(api.videos.createVideo);
  const generateUploadUrl = useMutation(api.videos.generateUploadUrl);
  const attachAsset = useMutation(api.videos.attachAsset);
  const createModule = useMutation(api.modules.createModule);
  const listModules = useQuery(api.modules.listModules, {} as any);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [moduleId, setModuleId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  if (!isAdmin) {
    return <div className="p-6">Not authorized.</div>;
  }

  const handleSubmit: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!file || !moduleId) return;
    setBusy(true);
    try {
      const videoId = await createVideo({ slug, title, moduleId: moduleId as any });
      const url = await generateUploadUrl();
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      const json = await res.json();
      await attachAsset({ videoId, storageId: json.storageId });
      setFile(null);
      setTitle("");
      setSlug("");
      setToast("Video uploaded successfully");
    } finally {
      setBusy(false);
      setTimeout(() => setToast(null), 2000);
    }
  };

  const handleCreateModule: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!title || !slug) return;
    setBusy(true);
    try {
      await createModule({ title, slug });
      setTitle("");
      setSlug("");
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
              <input className="border p-2 rounded" placeholder="Module title" value={title} onChange={(e) => setTitle(e.target.value)} />
              <input className="border p-2 rounded" placeholder="Module slug" value={slug} onChange={(e) => setSlug(e.target.value)} />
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
            <input className="border p-2 rounded" placeholder="Video title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <input className="border p-2 rounded" placeholder="Video slug" value={slug} onChange={(e) => setSlug(e.target.value)} />
            <input className="border p-2 rounded" type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <button className="border px-3 py-2 rounded" type="submit" disabled={busy || !moduleId || !file}>Upload Video</button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}


