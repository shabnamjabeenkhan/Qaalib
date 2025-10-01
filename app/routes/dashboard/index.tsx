"use client";
import StudentProgress from "~/components/dashboard/student-progress";
import { TestEmailForm } from "~/components/dashboard/test-email-form";
import { isFeatureEnabled, isServiceEnabled } from "../../../config";
import { useUser } from "@clerk/react-router";
import { useAction, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useMemo, useState, useEffect } from "react";
import { useQuery } from "convex/react";
import { useSearchParams } from "react-router";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { useAuth } from "@clerk/react-router";
import RichTextEditor from "~/components/admin/RichTextEditor";
import QuizComponent from "~/components/dashboard/QuizComponent";
import { BorderTrail } from "~/components/ui/border-trail";
import { useI18n } from "~/lib/i18n";
import { Button } from "~/components/ui/button";
import { Loader2, Lock } from "lucide-react";
import { toast } from "sonner";

export default function Page() {
  const { t } = useI18n();
  const emailEnabled = isFeatureEnabled('email') && isServiceEnabled('resend');
  const { user } = useUser();
  const adminEmailsRaw = (import.meta as any).env?.VITE_ADMIN_EMAILS || (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@codeandcreed.tech";
  const adminEmails = String(adminEmailsRaw)
    .split(/[;,\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const isAdmin = !!user?.primaryEmailAddress?.emailAddress && adminEmails.includes(user.primaryEmailAddress.emailAddress.toLowerCase());

  const [searchParams] = useSearchParams();
  const selectedModuleSlug = searchParams.get('module') || undefined;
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
  const [videoTitle, setVideoTitle] = useState("");
  const [moduleId, setModuleId] = useState<string>("");
  const [previewUnlocked, setPreviewUnlocked] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [resTitle, setResTitle] = useState("");
  const [resKind, setResKind] = useState("pdf");
  const [resFile, setResFile] = useState<File | null>(null);
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [newModuleSlug, setNewModuleSlug] = useState("");

  // Video upload progress state
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [videoPercent, setVideoPercent] = useState(0);
  const [videoEta, setVideoEta] = useState<number | null>(null);

  // Resource upload progress state
  const [isUploadingRes, setIsUploadingRes] = useState(false);
  const [resPercent, setResPercent] = useState(0);
  const [resEta, setResEta] = useState<number | null>(null);

  function formatEta(seconds: number | null) {
    if (seconds == null || !isFinite(seconds)) return "";
    const s = Math.max(0, Math.round(seconds));
    if (s < 60) return `${s}s left`;
    const m = Math.floor(s / 60);
    const rs = s % 60;
    return `${m}m ${rs}s left`;
  }

  async function uploadWithProgress(url: string, fileToUpload: File, onProgress: (loaded: number, total: number, percent: number, etaSeconds: number | null) => void) {
    return await new Promise<any>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url, true);
      xhr.setRequestHeader("Content-Type", fileToUpload.type);
      const start = Date.now();
      xhr.upload.onprogress = (evt) => {
        const total = evt.lengthComputable ? evt.total : fileToUpload.size;
        const loaded = evt.loaded;
        const percent = total ? (loaded / total) * 100 : 0;
        const elapsed = (Date.now() - start) / 1000;
        const speed = elapsed > 0 ? loaded / elapsed : 0; // bytes/sec
        const remaining = Math.max(0, total - loaded);
        const eta = speed > 0 ? remaining / speed : null;
        onProgress(loaded, total, percent, eta);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText));
          } catch (e) {
            resolve({});
          }
        } else {
          reject(new Error(`Upload failed: ${xhr.status} ${xhr.statusText}`));
        }
      };
      xhr.onerror = () => reject(new Error("Network error during upload"));
      xhr.send(fileToUpload);
    });
  }

  const handleSubmit: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!file) return;
    if (!moduleId) { alert("Please select a module to attach the video to."); return; }
    if (!videoTitle.trim()) { alert("Please enter a video title."); return; }
    const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const inferredSlug = slugify(videoTitle);
    setIsUploadingVideo(true);
    setVideoPercent(0);
    setVideoEta(null);
    try {
      const videoId = await createVideo({ slug: inferredSlug, title: videoTitle, moduleId: moduleId ? (moduleId as any) : undefined, previewUnlocked });
      const url = await generateUploadUrl();
      const json = await uploadWithProgress(url, file, (loaded, total, percent, eta) => {
        setVideoPercent(percent);
        setVideoEta(eta);
      });
      await attachAsset({ videoId, storageId: json.storageId });
      setVideoTitle(""); setFile(null);
      alert("Uploaded");
    } finally {
      setIsUploadingVideo(false);
    }
  };

  const handleResourceSubmit: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!resFile || !moduleId) return alert("Select a module and file");
    setIsUploadingRes(true);
    setResPercent(0);
    setResEta(null);
    try {
      const url = await resGenerateUploadUrl();
      const json = await uploadWithProgress(url, resFile, (loaded, total, percent, eta) => {
        setResPercent(percent);
        setResEta(eta);
      });
      await attachResource({ ownerType: "module", ownerId: moduleId as any, kind: resKind, title: resTitle || resFile.name, storageId: json.storageId, size: resFile.size });
      setResFile(null); setResTitle("");
      alert("Resource uploaded");
    } finally {
      setIsUploadingRes(false);
    }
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
        <input className="border p-2" placeholder="Title" value={videoTitle} onChange={(e) => setVideoTitle(e.target.value)} required />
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
            Free preview
          </label>
        </div>
        <input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <button className="border px-3 py-2 disabled:opacity-60" type="submit" disabled={!file || !moduleId || !videoTitle.trim() || isUploadingVideo}>
          {isUploadingVideo ? (
            <span className="inline-flex items-center gap-2">
              <span className="h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
              <span>
                Uploading {Math.round(videoPercent)}% {formatEta(videoEta)}
              </span>
            </span>
          ) : (
            "Create + Upload"
          )}
        </button>
        {isUploadingVideo && (
          <div className="h-2 w-full bg-gray-200 rounded overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-[width]"
              style={{ width: `${Math.min(100, Math.max(0, videoPercent))}%` }}
            />
          </div>
        )}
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
        <button className="border px-3 py-2 disabled:opacity-60" type="submit" disabled={!resFile || !moduleId || isUploadingRes}>
          {isUploadingRes ? (
            <span className="inline-flex items-center gap-2">
              <span className="h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
              <span>
                Uploading {Math.round(resPercent)}% {formatEta(resEta)}
              </span>
            </span>
          ) : (
            "Upload Resource"
          )}
        </button>
        {isUploadingRes && (
          <div className="h-2 w-full bg-gray-200 rounded overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-[width]"
              style={{ width: `${Math.min(100, Math.max(0, resPercent))}%` }}
            />
          </div>
        )}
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
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const requestedVideoSlug = searchParams.get('video') || undefined;
  const moduleSlug = searchParams.get('module') || undefined;

  const modules = useQuery(api.modules.listModules, {} as any);
  const selectedModule = useMemo(() => modules?.find((m: any) => m.slug === moduleSlug), [modules, moduleSlug]);

  // Single video per module: pick the module's video
  const videosForModule = useQuery(api.videos.listVideos, selectedModule ? { moduleId: selectedModule._id } as any : undefined as any);
  // Choose an explicit slug:
  // 1) honor ?video=... if provided
  // 2) otherwise pick the most recent video that has a non-empty slug
  const fallbackSlug = (() => {
    const list = videosForModule ?? [];
    for (let i = list.length - 1; i >= 0; i--) {
      const s = (list[i]?.slug ?? "").trim();
      if (s) return s;
    }
    return undefined as string | undefined;
  })();
  const slug = requestedVideoSlug || fallbackSlug;
  const data = useQuery(api.videos.getVideoBySlug, slug !== undefined ? { slug } : undefined as any);
  const subStatus = useQuery(api.subscriptions.checkUserSubscriptionStatus as any, {} as any);
  const isSubLoading = subStatus === undefined;
  const hasActiveSubscription = subStatus?.hasActiveSubscription === true;
  const isAdmin = false; // admin already sees uploader elsewhere; admin bypass lock
  const isLocked = !!(
    selectedModule &&
    data &&
    !isAdmin &&
    !isSubLoading &&
    !hasActiveSubscription &&
    !data?.video?.previewUnlocked
  );

  // plans (monthly/yearly) for inline overlay
  const getPlans = useAction(api.subscriptions.getAvailablePlansQuery as any);
  const createCheckout = useAction(api.subscriptions.createCheckoutSession as any);
  const [plans, setPlans] = useState<any | null>(null);
  const [plansLoading, setPlansLoading] = useState(false);
  const [plansError, setPlansError] = useState<string | null>(null);
  const [pendingPriceId, setPendingPriceId] = useState<string | null>(null);
  useEffect(() => {
    if (isLocked && plans == null && !plansLoading) {
      (async () => {
        try {
          setPlansLoading(true);
          setPlansError(null);
          const res = await getPlans({} as any);
          setPlans(res);
        } catch (e) {
          setPlansError("Failed to load plans");
        } finally {
          setPlansLoading(false);
        }
      })();
    }
  }, [isLocked]);

  const isLoadingList = selectedModule ? videosForModule === undefined : false;
  const isLoadingVideo = slug !== undefined ? data === undefined : false;
  const videoId = data?.video?._id;
  const vResources = useQuery(api.resources.listWithUrls as any, videoId ? { ownerType: "video", ownerId: videoId } as any : undefined);
  const mResources = useQuery(
    api.resources.listWithUrls as any,
    selectedModule ? ({ ownerType: "module", ownerId: selectedModule._id } as any) : (undefined as any)
  );
  const resources = useMemo(() => {
    if (vResources === undefined || mResources === undefined) return undefined as any;
    const list = [...(mResources || []), ...(vResources || [])];
    // Stable sort by createdAt if available, else fallback by title
    return list.sort((a: any, b: any) => {
      const at = a.createdAt ?? 0;
      const bt = b.createdAt ?? 0;
      if (at !== bt) return at - bt;
      return String(a.title || "").localeCompare(String(b.title || ""));
    });
  }, [mResources, vResources]);
  const studentNotes = useQuery(api.resources.getUserNotes as any, selectedModule ? ({ moduleId: selectedModule._id } as any) : undefined);
  const upsertNotes = useMutation(api.resources.upsertUserNotes as any);
  const { isSignedIn } = useAuth();
  const [notesDraft, setNotesDraft] = useState<string>("");
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    setNotesDraft(studentNotes?.content || "");
  }, [studentNotes?.content]);

  // Completion state & toggle (syncs with sidebar)
  const progress = useQuery(api.progress.list, {} as any) || [];
  const toggleProgress = useMutation(api.progress.toggleComplete);
  const [optimisticCompleted, setOptimisticCompleted] = useState<Record<string, boolean>>({});
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});
  const serverCompleted = selectedModule
    ? !!(progress.find((x: any) => x.moduleId === selectedModule._id)?.completed) ||
      (progress.find((x: any) => x.moduleId === selectedModule._id)?.percent === 100)
    : false;
  const isCompleted = selectedModule
    ? (optimisticCompleted[selectedModule._id] !== undefined
        ? optimisticCompleted[selectedModule._id]
        : serverCompleted)
    : false;
  const isPending = selectedModule ? !!pendingIds[selectedModule._id] : false;

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-4">
            <CardTitle className="text-base">
              {selectedModule ? selectedModule.title : t("dash.selectModule")}
            </CardTitle>
            {selectedModule && (
              <label className="inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-green-600 disabled:opacity-60"
                  checked={isCompleted}
                  disabled={isPending}
                  onChange={async () => {
                    if (!selectedModule) return;
                    const next = !isCompleted;
                    setOptimisticCompleted((prev) => ({ ...prev, [selectedModule._id]: next }));
                    setPendingIds((prev) => ({ ...prev, [selectedModule._id]: true }));
                    try {
                      await toggleProgress({ moduleId: selectedModule._id } as any);
                    } catch (e: any) {
                      // Handle quiz requirement errors
                      if (e.message?.includes("Quiz") || e.message?.includes("quiz")) {
                        toast.error(e.message);
                      } else {
                        toast.error("Failed to update progress");
                      }
                      setOptimisticCompleted((prev) => ({ ...prev, [selectedModule._id]: !next }));
                    } finally {
                      setPendingIds((prev) => ({ ...prev, [selectedModule._id]: false }));
                    }
                  }}
                />
                <span>{isCompleted ? t("dash.completed") : t("dash.markComplete")}</span>
              </label>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="aspect-video w-full rounded bg-muted relative overflow-hidden">
            {isLoadingList || isLoadingVideo ? (
              <div className="absolute inset-0">
                <BorderTrail className="bg-primary/60" />
              </div>
            ) : isSubLoading ? (
              <div className="absolute inset-0">
                <BorderTrail className="bg-primary/60" />
              </div>
            ) : isLocked ? (
              <div className="absolute inset-0">
                {/* Blurred preview overlay */}
                <div className="absolute inset-0 backdrop-blur-sm bg-black/10" />
                <div className="relative z-10 h-full w-full flex flex-col items-center justify-center gap-6 p-4">
                  <div className="flex items-center gap-2 text-base font-medium">
                    <Lock className="h-4 w-4" /> {t("dash.lockedContent")}
                  </div>
                  {/* Inline pricing cards (two side-by-side) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-3xl">
                    {plansLoading && (
                      <div className="col-span-2 flex items-center justify-center text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin mr-2" /> {t("pricing.loading")}
                      </div>
                    )}
                    {plansError && (
                      <div className="col-span-2 text-center text-sm text-red-600">{plansError}</div>
                    )}
                    {(plans?.items || []).slice(0, 2).map((plan: any) => {
                      const price = plan.prices?.[0];
                      if (!price) return null;
                      const amount = (price.amount / 100).toFixed(0);
                      const interval = price.interval || "month";
                      return (
                        <div key={plan.id} className="rounded-lg border bg-card p-4 shadow-sm">
                          <div className="text-sm font-medium">{plan.name}</div>
                          <div className="mt-2 text-2xl font-semibold">${amount} / {interval}</div>
                          {plan.description && (
                            <div className="mt-1 text-sm text-muted-foreground line-clamp-3">{plan.description}</div>
                          )}
                          <Button
                            className="mt-4 w-full"
                            disabled={pendingPriceId === price.id}
                            onClick={async () => {
                              setPendingPriceId(price.id);
                              try {
                                const url = await createCheckout({ priceId: price.id } as any);
                                window.location.href = url as unknown as string;
                              } finally {
                                setPendingPriceId(null);
                              }
                            }}
                          >
                            {pendingPriceId === price.id ? (
                              <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> {t("pricing.settingUpCheckout")}</span>
                            ) : (
                              t("pricing.getStarted")
                            )}
                          </Button>
                        </div>
                      );
                    })}
                    {plans && (plans.items?.length || 0) < 2 && (
                      <div className="col-span-2 text-center text-xs text-muted-foreground">{t("pricing.noPlans")}</div>
                    )}
                  </div>
                </div>
              </div>
            ) : data?.url ? (
              <video className="w-full h-full" src={data.url} controls poster={data.posterUrl ?? undefined} />
            ) : selectedModule ? (
              <div className="p-6 text-sm text-muted-foreground">{t("dash.videoUnavailable")}</div>
            ) : (
              <div className="absolute inset-0">
                <BorderTrail className="bg-primary/60" />
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Full-width summary */}
      <div className="grid grid-cols-1 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">{t("dash.summary")}</CardTitle></CardHeader>
          <CardContent>
            {data === undefined ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ) : (
              <div className="tiptap text-muted-foreground max-w-none" dangerouslySetInnerHTML={{ __html: data?.video?.description || "" }} />
            )}
          </CardContent>
        </Card>

        {/* Quiz Component */}
        {selectedModule && (
          <QuizComponent
            moduleId={selectedModule._id as any}
            onQuizPassed={() => {
              // Progress will auto-refresh due to Convex reactivity
              // Show success message to encourage module completion
              toast.success("Quiz passed! You can now mark this module as completed.", {
                duration: 5000,
              });
            }}
          />
        )}

        {/* Notes on a separate full-width row with larger editor */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">{t("dash.notes")}</CardTitle></CardHeader>
          <CardContent>
            {!selectedModule ? (
              <div className="text-sm text-muted-foreground">{t("dash.selectModule")}</div>
            ) : studentNotes === undefined ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-4 w-5/6" />
                ))}
              </div>
            ) : isSignedIn ? (
              <div className="space-y-2">
                <RichTextEditor
                  value={notesDraft}
                  onChange={(html) => setNotesDraft(html)}
                  placeholder={t("dash.addNotes")}
                  heightClass="min-h-72"
                />
                <div className="flex justify-end">
                  <button
                    className="border rounded px-3 py-1 text-sm disabled:opacity-60"
                    disabled={savingNotes}
                    onClick={async () => {
                      setSavingNotes(true);
                      try { await upsertNotes({ moduleId: selectedModule!._id, content: notesDraft } as any); }
                      finally { setSavingNotes(false); }
                    }}
                  >
                    {savingNotes ? t("dash.saving") : t("dash.save")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="tiptap text-muted-foreground max-w-none" dangerouslySetInnerHTML={{ __html: studentNotes?.content || "" }} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">{t("dash.resources")}</CardTitle></CardHeader>
          <CardContent>
            {resources === undefined ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-4 w-5/6" />
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {(resources?.length ?? 0) === 0 && (
                  <div className="text-sm text-muted-foreground">{t("dash.noResources")}</div>
                )}
                {resources?.map((r: any) => (
                  <div key={r._id} className="space-y-1">
                    <div>
                      <a className="text-blue-600 underline" href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
                    </div>
                    {r.kind === "pdf" && (
                      <div className="w-full aspect-[210/297] border rounded overflow-hidden bg-white">
                        <iframe title={r.title} src={`${r.url}#view=FitH`} className="w-full h-full" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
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

 
