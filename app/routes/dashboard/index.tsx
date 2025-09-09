"use client";
import { ChartAreaInteractive } from "~/components/dashboard/chart-area-interactive";
import { SectionCards } from "~/components/dashboard/section-cards";
import StudentProgress from "~/components/dashboard/student-progress";
import { TestEmailForm } from "~/components/dashboard/test-email-form";
import { isFeatureEnabled, isServiceEnabled } from "../../../config";
import { useUser } from "@clerk/react-router";
import { Link } from "react-router";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useMemo, useState } from "react";
import { useQuery } from "convex/react";

export default function Page() {
  const emailEnabled = isFeatureEnabled('email') && isServiceEnabled('resend');
  const { user } = useUser();
  const adminEmail = (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@codeandcreed.tech";
  const isAdmin = !!user?.primaryEmailAddress?.emailAddress && user.primaryEmailAddress.emailAddress === adminEmail;

  const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : "");
  const selectedModuleSlug = params.get('module') || undefined;
  const showModuleView = !!selectedModuleSlug;

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1">
        <div className="flex-1 p-4 space-y-6">
          {!isAdmin && (!showModuleView ? (
            <StudentProgress />
          ) : (
            <MainLearningPanel />
          ))}
          {isAdmin && <AdminInlineUploader />}
          {emailEnabled && (
            <div className="mt-6">
              <TestEmailForm />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AdminInlineUploader() {
  const createVideo = useMutation(api.videos.createVideo);
  const generateUploadUrl = useMutation(api.videos.generateUploadUrl);
  const attachAsset = useMutation(api.videos.attachAsset);
  const modules = useQuery(api.modules.listModules, {} as any);
  const resGenerateUploadUrl = useMutation(api.resources.generateUploadUrl);
  const attachResource = useMutation(api.resources.attachResource);
  const createModule = useMutation(api.modules.createModule);
  const seedModules = useMutation(api.modules.seedPlaceholders);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [moduleId, setModuleId] = useState<string>("");
  const [previewUnlocked, setPreviewUnlocked] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [resTitle, setResTitle] = useState("");
  const [resKind, setResKind] = useState("pdf");
  const [resFile, setResFile] = useState<File | null>(null);
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [newModuleSlug, setNewModuleSlug] = useState("");

  const handleSubmit: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!file) return;
    const videoId = await createVideo({ slug, title, moduleId: moduleId ? (moduleId as any) : undefined, previewUnlocked });
    const url = await generateUploadUrl();
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": file.type }, body: file });
    const json = await res.json();
    await attachAsset({ videoId, storageId: json.storageId });
    setTitle(""); setSlug(""); setFile(null);
    alert("Uploaded");
  };

  const handleResourceSubmit: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!resFile || !moduleId) return alert("Select a module and file");
    const url = await resGenerateUploadUrl();
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": resFile.type }, body: resFile });
    const json = await res.json();
    await attachResource({ ownerType: "module", ownerId: moduleId as any, kind: resKind, title: resTitle || resFile.name, storageId: json.storageId, size: resFile.size });
    setResFile(null); setResTitle("");
    alert("Resource uploaded");
  };

  const handleCreateModule: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!newModuleTitle || !newModuleSlug) return;
    await createModule({ title: newModuleTitle, slug: newModuleSlug });
    setNewModuleTitle(""); setNewModuleSlug("");
    alert("Module created");
  };

  return (
    <div className="border rounded p-4">
      <h2 className="font-semibold mb-2">Admin: Quick Upload</h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <input className="border p-2" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className="border p-2" placeholder="Slug" value={slug} onChange={(e) => setSlug(e.target.value)} />
        <div className="flex items-center gap-2">
          <label className="text-sm">Module:</label>
          <select className="border p-2" value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
            <option value="">(none)</option>
            {modules?.map((m: any) => (
              <option key={m._id} value={m._id}>
                {m.title}
              </option>
            ))}
          </select>
          <label className="text-sm flex items-center gap-1">
            <input type="checkbox" checked={previewUnlocked} onChange={(e) => setPreviewUnlocked(e.target.checked)} />
            Intro (unlocked)
          </label>
        </div>
        <input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <button className="border px-3 py-2" type="submit">Create + Upload</button>
      </form>

      <h3 className="font-semibold mt-6 mb-2">Upload Resource (PDF/Image) to Module</h3>
      <form onSubmit={handleResourceSubmit} className="flex flex-col gap-2">
        <input className="border p-2" placeholder="Resource title (optional)" value={resTitle} onChange={(e) => setResTitle(e.target.value)} />
        <div className="flex items-center gap-2">
          <label className="text-sm">Kind:</label>
          <select className="border p-2" value={resKind} onChange={(e) => setResKind(e.target.value)}>
            <option value="pdf">pdf</option>
            <option value="image">image</option>
            <option value="other">other</option>
          </select>
        </div>
        <input type="file" accept="application/pdf,image/*" onChange={(e) => setResFile(e.target.files?.[0] ?? null)} />
        <button className="border px-3 py-2" type="submit">Upload Resource</button>
      </form>

      <h3 className="font-semibold mt-6 mb-2">Create Module</h3>
      <form onSubmit={handleCreateModule} className="flex flex-col gap-2">
        <input className="border p-2" placeholder="Module title" value={newModuleTitle} onChange={(e) => setNewModuleTitle(e.target.value)} />
        <input className="border p-2" placeholder="Module slug" value={newModuleSlug} onChange={(e) => setNewModuleSlug(e.target.value)} />
        <button className="border px-3 py-2" type="submit">Create Module</button>
      </form>
      <div className="mt-2">
        <button className="border px-3 py-2 text-xs" onClick={async () => { await seedModules({ count: 150 } as any); alert("Seeded modules"); }}>Seed 150 Placeholder Modules</button>
      </div>
    </div>
  );
}
function MainLearningPanel() {
  const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : "");
  const requestedVideoSlug = params.get('video') || undefined;
  const moduleSlug = params.get('module') || undefined;

  const modules = useQuery(api.modules.listModules, {} as any);
  const selectedModule = useMemo(() => modules?.find((m: any) => m.slug === moduleSlug), [modules, moduleSlug]);

  const allVideos = useQuery(api.videos.listVideos, {} as any);
  const videosByModule = useQuery(api.videos.listVideos, selectedModule ? { moduleId: selectedModule._id } as any : undefined as any);
  const activeList = selectedModule ? videosByModule : allVideos;

  const slug = requestedVideoSlug || (activeList && activeList[0]?.slug) || undefined;
  const data = useQuery(api.videos.getVideoBySlug, slug ? { slug } : undefined as any);
  const videoId = data?.video?._id;
  const vResources = useQuery(api.resources.listWithUrls as any, videoId ? { ownerType: "video", ownerId: videoId } as any : undefined);

  return (
    <div className="space-y-4">
      <div className="aspect-video w-full max-w-4xl bg-muted rounded">
        {data?.url ? (
          <video className="w-full h-full" src={data.url} controls poster={data.posterUrl ?? undefined} />
        ) : (
          <div className="p-6 text-sm text-muted-foreground">Select a module from the sidebar.</div>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border rounded p-3">
          <h3 className="font-medium mb-2">Summary</h3>
          <p className="text-sm text-muted-foreground">{data?.video?.description || "No summary yet."}</p>
        </div>
        <div className="border rounded p-3">
          <h3 className="font-medium mb-2">Resources</h3>
          <ul className="list-disc ml-5">
            {vResources?.map((r: any) => (
              <li key={r._id}><a className="text-blue-600 underline" href={r.url} target="_blank" rel="noreferrer">{r.title}</a></li>
            )) || <li className="text-muted-foreground">No resources</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}


function ModulesList() {
  const modules = useQuery(api.modules.listModules, {} as any);
  const list = useQuery(api.videos.listVideos, {} as any);
  const resourcesFor = (moduleId: string) => useQuery(api.resources.listWithUrls, { ownerType: "module", ownerId: moduleId } as any);
  const updateModule = useMutation(api.modules.updateModule);
  const deleteModule = useMutation(api.modules.deleteModule);
  const deleteVideo = useMutation(api.videos.deleteVideo);
  const deleteResource = useMutation(api.resources.deleteResource);
  if (!modules || !list) return <div>Loading modules…</div>;
  const videosByModule = new Map<string, any[]>();
  for (const v of list) {
    const key = v.moduleId ?? "_none";
    if (!videosByModule.has(key)) videosByModule.set(key, []);
    videosByModule.get(key)!.push(v);
  }
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Your Modules</h2>
      {modules.map((m: any) => {
        const res = resourcesFor(m._id);
        return (
        <div key={m._id} className="border rounded p-3 space-y-2">
          <div className="flex items-center gap-2">
            <div className="font-medium flex-1">{m.title}</div>
            <button className="border px-2 py-1 text-xs" onClick={async () => {
              const title = prompt("New title", m.title) || m.title;
              await updateModule({ id: m._id, title });
            }}>Edit</button>
            <button className="border px-2 py-1 text-xs" onClick={async () => {
              if (confirm("Delete module?")) await deleteModule({ id: m._id });
            }}>Delete</button>
          </div>
          <ul className="list-disc ml-5">
            {(videosByModule.get(m._id) ?? []).map((v) => (
              <li key={v._id} className="flex items-center gap-2">
                <a className="text-blue-600 underline flex-1" href={`/videos/${v.slug}`}>{v.title}</a>
                <button className="border px-2 py-1 text-xs" onClick={async () => {
                  const title = prompt("New title", v.title) || v.title;
                  await useMutation(api.videos.updateVideo)({ id: v._id, title } as any);
                }}>Edit</button>
                <button className="border px-2 py-1 text-xs" onClick={async () => {
                  if (confirm("Delete video?")) await deleteVideo({ id: v._id });
                }}>Delete</button>
              </li>
            ))}
            {((videosByModule.get(m._id) ?? []).length === 0) && <li className="text-muted-foreground">No videos yet</li>}
          </ul>
          <div className="mt-2">
            <div className="text-sm font-medium">Resources</div>
            <ul className="list-disc ml-5">
              {res?.map((r: any) => (
                <li key={r._id} className="flex items-center gap-2">
                  <a className="text-blue-600 underline flex-1" href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
                  <button className="border px-2 py-1 text-xs" onClick={async () => {
                    if (confirm("Delete resource?")) await deleteResource({ id: r._id });
                  }}>Delete</button>
                </li>
              )) ?? <li className="text-muted-foreground">No resources yet</li>}
            </ul>
          </div>
        </div>
      );})}
    </div>
  );
}

 
