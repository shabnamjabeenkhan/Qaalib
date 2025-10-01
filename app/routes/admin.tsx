import type { Route } from "./+types/admin";
import { useUser, UserButton } from "@clerk/react-router";
import { Link, redirect, useNavigate } from "react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ThemeToggle } from "~/components/ui/theme-toggle";
import LanguageToggle from "~/components/ui/language-toggle";
import { useI18n } from "~/lib/i18n";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import RichTextEditor from "~/components/admin/RichTextEditor";
import QuizManager from "~/components/admin/QuizManager";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { DndContext, rectIntersection, closestCenter, PointerSensor, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, verticalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { DragOverlay, useDndContext } from "@dnd-kit/core";

import { FileUpload } from "~/components/ui/file-upload";
import { Lock, ChevronDown } from "lucide-react";

export async function loader(args: Route.LoaderArgs) {
  const { getAuth } = await import("@clerk/react-router/ssr.server");
  const auth = await getAuth(args);
  if (!auth.userId) {
    throw redirect("/sign-in");
  }
  return {};
}

export default function AdminStandalone(_: Route.ComponentProps) {
  const { user, isLoaded } = useUser();
  const navigate = useNavigate();
  const userEmail = (user?.primaryEmailAddress?.emailAddress || "").toLowerCase();
  const adminEmailsRaw = (import.meta as any).env?.VITE_ADMIN_EMAILS || (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@codeandcreed.tech";
  const adminEmails = String(adminEmailsRaw)
    .split(/[;,\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const isAdmin = !!userEmail && adminEmails.includes(userEmail);

  if (!isLoaded) return null;

  if (!isAdmin) {
    return <AccessRestricted />;
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <Header user={user} />
      <main className="flex-1">
        <AdminSplitView />
      </main>
    </div>
  );
}

function ModuleRow({ id, title, free, selected, onClick, onRequestDelete }: { id: string; title: string; free?: boolean; selected: boolean; onClick: (id: string) => void; onRequestDelete: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  const style: React.CSSProperties = {
    transform:
      transform && typeof transform.y === "number"
        ? `translate3d(0px, ${transform.y}px, 0)`
        : undefined,
    transition,
    width: "100%",
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center justify-between gap-2 border rounded px-2 py-2 text-sm w-full ${selected ? "bg-muted" : ""}`}
    >
      <button className="flex-1 text-left focus:outline-none focus-visible:outline-none ring-0" onClick={() => onClick(id)}>
        <span className="inline-flex items-center gap-2">
          <span>{title}</span>
          {free ? (
            <span className="rounded-full bg-green-100 text-green-800 border border-green-200 text-[10px] px-2 py-0.5">Free</span>
          ) : null}
          {!free ? (
            <Lock className="h-3.5 w-3.5 text-muted-foreground" aria-label="Locked" />
          ) : null}
        </span>
      </button>
      <div className="flex items-center gap-2">
        <button className="text-red-600 border border-red-300 px-2 py-1 rounded text-xs hover:bg-red-50" onClick={() => onRequestDelete(id)}>Delete</button>
        <span className="cursor-grab select-none" {...attributes} {...listeners}>⋮⋮</span>
      </div>
    </div>
  );
}

function ModulesSortableList({ modules, selectedId, onSelect, onReorder, onDelete }: { modules: { id: string; title: string; free?: boolean }[]; selectedId: string; onSelect: (id: string) => void; onReorder: (order: string[]) => Promise<void>; onDelete: (id: string) => Promise<void> }) {
  const sensors = useSensors(useSensor(PointerSensor));
  const [items, setItems] = useState(modules.map((m) => m.id));
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [showScrollCue, setShowScrollCue] = useState(false);
  useEffect(() => { setItems(modules.map((m) => m.id)); }, [modules]);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      const canScroll = el.scrollHeight > el.clientHeight + 2;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      setShowScrollCue(canScroll && !atBottom);
    };
    update();
    const onScroll = () => update();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", update);
    const id = requestAnimationFrame(update);
    return () => {
      el.removeEventListener("scroll", onScroll as any);
      window.removeEventListener("resize", update);
      cancelAnimationFrame(id);
    };
  }, [items.length]);
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.indexOf(active.id as string);
    const newIndex = items.indexOf(over.id as string);
    const next = arrayMove(items, oldIndex, newIndex);
    setItems(next);
    await onReorder(next);
  };
  const mapById = new Map(modules.map((m) => [m.id, m] as const));
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <div className="relative">
          <div ref={scrollRef} className="space-y-2 max-h-64 overflow-auto">
            {items.map((id) => {
              const m = mapById.get(id)!;
              return <ModuleRow key={id} id={id} title={m.title} free={m.free} selected={selectedId === id} onClick={onSelect} onRequestDelete={(rid) => setConfirmId(rid)} />;
            })}
          </div>
          {showScrollCue ? (
            <>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-background to-transparent z-10" />
              <div className="pointer-events-none absolute inset-x-0 bottom-1 z-20 flex justify-center">
                <ChevronDown className="h-4 w-4 text-muted-foreground animate-bounce" />
              </div>
            </>
          ) : null}
        </div>
      </SortableContext>
      <Dialog open={!!confirmId} onOpenChange={(o) => !o && setConfirmId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Module</DialogTitle>
            <DialogDescription>This action cannot be undone.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <button className="border rounded px-3 py-2" onClick={() => setConfirmId(null)}>Cancel</button>
            <button className="border rounded px-3 py-2 bg-red-600 text-white disabled:opacity-60" disabled={isDeleting} onClick={async () => {
              if (!confirmId) return;
              setIsDeleting(true);
              try {
                await onDelete(confirmId);
                setItems((prev) => prev.filter((x) => x !== confirmId));
                if (selectedId === confirmId) onSelect("");
                toast.success("Module deleted", { position: "bottom-right" });
              } finally {
                setIsDeleting(false);
                setConfirmId(null);
              }
            }}>{isDeleting ? <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-current border-t-transparent animate-spin" /> Deleting…</span> : "Delete"}</button>
          </div>
        </DialogContent>
      </Dialog>
    </DndContext>
  );
}

function Header({ user }: { user: any }) {
  const { t } = useI18n();
  return (
    <header className="sticky top-0 z-10 border-b bg-background">
      <div className="mx-auto max-w-7xl px-4 py-3 flex items-center gap-3 justify-between">
        <div className="font-semibold inline-flex items-center gap-2">
          <img src="/qaalib.svg" alt="Qalib logo" className="h-5 w-5" />
          <span>{t("admin")}</span>
        </div>
        <div className="flex items-center gap-2">
          <LanguageToggle size="sm" showLabelOn="never" />
          <ThemeToggle size="sm" showLabelOn="never" />
          <UserButton afterSignOutUrl="/" appearance={{ elements: { avatarBox: "h-8 w-8" } }} />
        </div>
      </div>
    </header>
  );
}

function AccessRestricted() {
  const navigate = useNavigate();
  const canGoBack = typeof window !== "undefined" && ((window.history?.state as any)?.idx ?? 0) > 0;
  return (
    <div className="min-h-dvh grid place-items-center p-6">
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle className="inline-flex items-center gap-2">
            <Lock className="h-4 w-4" /> Access restricted
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">You don't have permission to view this page.</p>
          <div className="flex items-center gap-2">
            <button
              className="inline-flex items-center rounded border px-3 py-2 text-sm"
              onClick={() => (canGoBack ? navigate(-1) : navigate("/"))}
            >
              Go back
            </button>
            <Link className="inline-flex items-center rounded border px-3 py-2 text-sm" to="/">Home</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function AdminSplitView() {
  // Data
  const chaptersData = useQuery((api as any).chapters?.listChaptersWithModules, {} as any);
  const [selectedChapterId, setSelectedChapterId] = useState<string>("");
  const [selectedModuleId, setSelectedModuleId] = useState<string>("");

  const videosForModule = useQuery(api.videos.listVideos, selectedModuleId ? ({ moduleId: selectedModuleId } as any) : undefined as any);
  const selectedVideo = useMemo(() => {
    if (!selectedModuleId) return null;
    const v = (videosForModule ?? [])[0] || null;
    return v && v.moduleId === selectedModuleId ? v : null;
  }, [videosForModule, selectedModuleId]);
  const allVideos = useQuery(api.videos.listAll, {} as any) || [];
  const freeByModule = useMemo(() => {
    const s = new Set<string>();
    for (const v of allVideos) {
      if (v.moduleId && v.previewUnlocked) s.add(v.moduleId);
    }
    return s;
  }, [allVideos]);
  const resourcesForModule = useQuery(api.resources.listWithUrls as any, selectedModuleId ? ({ ownerType: "module", ownerId: selectedModuleId } as any) : undefined);

  const updateVideo = useMutation(api.videos.updateVideo);
  const createVideo = useMutation(api.videos.createVideo);
  const generateUploadUrl = useMutation(api.videos.generateUploadUrl);
  const attachAsset = useMutation(api.videos.attachAsset);
  const getVideoBySlug = useQuery as any;
  const getVideoById = useQuery as any;
  const createModule = useMutation(api.modules.createModule);
  const createChapter = useMutation((api as any).chapters?.createChapter);
  const updateChapter = useMutation((api as any).chapters?.updateChapter);
  const deleteChapter = useMutation((api as any).chapters?.deleteChapter);
  const resGenerateUploadUrl = useMutation(api.resources.generateUploadUrl);
  const attachResource = useMutation(api.resources.attachResource);
  const deleteResource = useMutation(api.resources.deleteResource);
  const updateResource = useMutation(api.resources.updateResource as any);
  const updateModule = useMutation(api.modules.updateModule);
  const deleteModule = useMutation(api.modules.deleteModule);
  // Bulk reorder/move
  const updateModuleOrdersBulk = useMutation((api as any).modules?.updateModuleOrdersBulk);
  const deleteVideo = useMutation(api.videos.deleteVideo);

  // Local UI state
  const [summary, setSummary] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [title, setTitle] = useState<string>("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfTitle, setPdfTitle] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [newChapterTitle, setNewChapterTitle] = useState("");

  // UI toggles
  const [showCreateChapter, setShowCreateChapter] = useState(false);
  const [showCreateModule, setShowCreateModule] = useState(false);
  const [showUploadVideo, setShowUploadVideo] = useState(false);
  const [showUploadPdf, setShowUploadPdf] = useState(false);
  const [isRenamingModule, setIsRenamingModule] = useState(false);
  const [isDeletingModule, setIsDeletingModule] = useState(false);
  const [isRenamingVideo, setIsRenamingVideo] = useState(false);
  const [isDeletingVideo, setIsDeletingVideo] = useState(false);
  const [isUpsertingVideo, setIsUpsertingVideo] = useState(false);
  const [openRenameModule, setOpenRenameModule] = useState(false);
  const [openDeleteModule, setOpenDeleteModule] = useState(false);
  const [openRenameVideo, setOpenRenameVideo] = useState(false);
  const [openDeleteVideo, setOpenDeleteVideo] = useState(false);
  const [renameModuleTitle, setRenameModuleTitle] = useState("");
  const [renameVideoTitle, setRenameVideoTitle] = useState("");
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [videoPercent, setVideoPercent] = useState(0);
  const [videoEta, setVideoEta] = useState<number | null>(null);

  // Hydrate editors when video changes
  const isLoading = chaptersData === undefined || (selectedModuleId ? videosForModule === undefined : false);
  const selectedChapter = useMemo(() => (chaptersData?.chapters ?? []).find((c: any) => c._id === selectedChapterId), [chaptersData, selectedChapterId]);
  const selectedModule = useMemo(() => {
    if (!chaptersData || !selectedModuleId) return null;

    // Look in all chapters
    for (const chapter of chaptersData.chapters || []) {
      const module = chapter.modules?.find((m: any) => m._id === selectedModuleId);
      if (module) return module;
    }

    // Look in orphaned modules
    const orphaned = chaptersData.orphanedModules?.find((m: any) => m._id === selectedModuleId);
    return orphaned || null;
  }, [chaptersData, selectedModuleId]);

  // Auto-select first chapter and module if none selected
  useEffect(() => {
    if (!selectedChapterId && chaptersData?.chapters && chaptersData.chapters.length > 0) {
      setSelectedChapterId(chaptersData.chapters[0]._id);
    }

    if (!selectedModuleId && chaptersData) {
      // Try to select first module in first chapter
      if (chaptersData.chapters?.[0]?.modules?.length > 0) {
        setSelectedModuleId(chaptersData.chapters[0].modules[0]._id);
      } else if (chaptersData.orphanedModules?.length > 0) {
        // Or first orphaned module
        setSelectedModuleId(chaptersData.orphanedModules[0]._id);
      }
    }
  }, [chaptersData, selectedChapterId, selectedModuleId]);

  // Initialize fields from selected video
  useEffect(() => {
    if (selectedVideo) {
      setTitle(selectedVideo.title || "");
      setSummary(selectedVideo.description || "");
      setNotes((selectedVideo as any).notes || "");
    } else {
      setTitle(""); setSummary(""); setNotes("");
    }
  }, [selectedVideo?._id]);

  // Simple debounce
  const saveTimerRef = useRef<any>(null);
  function saveMetadataDebounced(next: { title?: string; description?: string; notes?: string }) {
    if (!selectedVideo?._id) return;
    window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      setSaving(true);
      try {
        await updateVideo({ id: selectedVideo._id, title: next.title ?? title, description: next.description ?? summary, notes: next.notes ?? notes } as any);
      } finally {
        setSaving(false);
      }
    }, 500);
  }

  async function handleCreateVideo() {
    if (!selectedModuleId) return;
    const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const slug = slugify(title || "untitled");
    setIsUpsertingVideo(true);
    try {
      await createVideo({ slug, title: title || "Untitled", moduleId: selectedModuleId as any });
    } finally {
      setIsUpsertingVideo(false);
    }
    toast.success("Video created/updated", { position: "bottom-right" });
  }

  async function handleVideoUpload() {
    if (!videoFile || !selectedModuleId) return;
    // Ensure there is a video row to attach to. If none, create one now.
    const ensureVideoId = async () => {
      if (selectedVideo?._id) return selectedVideo._id as string;
      const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const slug = slugify(title || "untitled");
      const createdId = await createVideo({ slug, title: title || "Untitled", moduleId: selectedModuleId as any });
      return createdId as unknown as string;
    };
    const videoId = await ensureVideoId();
    setIsUploadingVideo(true);
    setVideoPercent(0);
    setVideoEta(null);
    try {
      const url = await generateUploadUrl();
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", url as any, true);
        xhr.setRequestHeader("Content-Type", videoFile.type);
        const start = Date.now();
        xhr.upload.onprogress = (evt) => {
          const total = evt.lengthComputable ? evt.total : videoFile.size;
          const loaded = evt.loaded;
          const percent = total ? (loaded / total) * 100 : 0;
          const elapsed = (Date.now() - start) / 1000;
          const speed = elapsed > 0 ? loaded / elapsed : 0;
          const remaining = Math.max(0, total - loaded);
          const eta = speed > 0 ? remaining / speed : null;
          setVideoPercent(percent);
          setVideoEta(eta);
        };
        xhr.onerror = () => reject(new Error("Network error during upload"));
        xhr.onload = async () => {
          try {
            const json = JSON.parse(xhr.responseText || "{}");
            await attachAsset({ videoId: videoId as any, storageId: json.storageId } as any);
            resolve();
          } catch (e) {
            reject(e);
          }
        };
        xhr.send(videoFile);
      });
      // toast success
      toast.success("Video uploaded", { position: "bottom-right" });
    } finally {
      setIsUploadingVideo(false);
      setVideoFile(null);
    }
  }

  async function handlePdfUpload() {
    if (!pdfFile || !selectedModuleId) return;
    const url = await resGenerateUploadUrl();
    const resp = await fetch(url as any, { method: "POST", headers: { "Content-Type": pdfFile.type }, body: pdfFile });
    const json = await resp.json();
    await attachResource({ ownerType: "module", ownerId: selectedModuleId as any, kind: "pdf", title: pdfTitle || pdfFile.name, storageId: json.storageId, size: pdfFile.size } as any);
    setPdfFile(null); setPdfTitle("");
    toast.success("PDF uploaded", { position: "bottom-right" });
  }

  // --- DnD state for Chapters & Modules ---
  type ContainersState = Record<string, string[]>; // key: chapterId | "orphaned"; value: module ids in order
  const [containers, setContainers] = useState<ContainersState>({});
  const [containerOrder, setContainerOrder] = useState<string[]>([]); // chapter ids in order + "orphaned" at end

  useEffect(() => {
    if (!chaptersData) return;
    const next: ContainersState = {};
    const order: string[] = [];
    for (const ch of chaptersData.chapters ?? []) {
      order.push(ch._id);
      next[ch._id] = (ch.modules ?? []).map((m: any) => m._id);
    }
    order.push("orphaned");
    next["orphaned"] = (chaptersData.orphanedModules ?? []).map((m: any) => m._id);
    setContainers(next);
    setContainerOrder(order);
  }, [chaptersData]);

  const sensors = useSensors(useSensor(PointerSensor));

  function findContainerIdByItem(itemId: string): string | null {
    for (const key of Object.keys(containers)) {
      if ((containers[key] ?? []).includes(itemId)) return key;
    }
    return null;
  }

  async function persistContainer(containerId: string) {
    const ids = containers[containerId] ?? [];
    await updateModuleOrdersBulk({
      ids: ids as any,
      targetChapterId: containerId === "orphaned" ? null : (containerId as any),
    } as any);
  }

  function useContainerDroppable(id: string) {
    const { setNodeRef, isOver, active } = useDroppable({ id });
    return { setNodeRef, isOver };
  }

function DnDModuleItem({ id, title, selected, free, onClick }: { id: string; title: string; selected: boolean; free?: boolean; onClick: (id: string) => void }) {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
    const style: React.CSSProperties = {
      transform:
        transform && typeof transform.y === "number"
          ? `translate3d(0px, ${transform.y}px, 0)`
          : undefined,
      transition,
    width: "100%",
    };
    return (
      <div
        ref={setNodeRef}
      style={style}
      className={`relative z-0 flex items-center justify-between gap-2 p-2 rounded text-sm cursor-pointer ${selected ? "bg-primary/10 text-primary" : "hover:bg-gray-50"}`}
        onClick={() => onClick(id)}
      >
        <span className="flex-1 inline-flex items-center gap-2">
          <span>{title}</span>
          {free ? (
            <span className="rounded-full bg-green-100 text-green-800 border border-green-200 text-[10px] px-2 py-0.5">Free</span>
          ) : null}
        </span>
        <span className="cursor-grab select-none" {...attributes} {...listeners}>⋮⋮</span>
      </div>
    );
  }

  function ChaptersModulesDnD() {
    const { active } = useDndContext();
    const allModulesById = new Map<string, any>();
    for (const ch of chaptersData?.chapters ?? []) {
      for (const m of ch.modules ?? []) allModulesById.set(m._id, m);
    }
    for (const m of chaptersData?.orphanedModules ?? []) allModulesById.set(m._id, m);

    const handleDragEnd = async (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over) return;
      const activeId = String(active.id);
      const overId = String(over.id);
      const sourceContainer = findContainerIdByItem(activeId);
      let targetContainer: string | null = null;
      if (Object.prototype.hasOwnProperty.call(containers, overId)) {
        targetContainer = overId; // dropped over a container
      } else {
        targetContainer = findContainerIdByItem(overId);
      }
      if (!sourceContainer || !targetContainer) return;
      if (sourceContainer === targetContainer && activeId === overId) return;

      const prev = { ...containers } as ContainersState;
      const next = { ...containers } as ContainersState;
      const sourceItems = next[sourceContainer].slice();
      const targetItems = sourceContainer === targetContainer ? sourceItems : (next[targetContainer].slice());

      const fromIndex = sourceItems.indexOf(activeId);
      let toIndex: number;
      if (Object.prototype.hasOwnProperty.call(containers, overId)) {
        toIndex = targetItems.length; // drop at end when over container
      } else {
        toIndex = targetItems.indexOf(overId);
        if (toIndex < 0) toIndex = targetItems.length;
      }

      // Remove from source
      sourceItems.splice(fromIndex, 1);
      if (sourceContainer === targetContainer) {
        // Reorder within same container
        // When dragging down, after removal the target index shifts by -1
        const adjust = toIndex > fromIndex ? -1 : 0;
        const insertIndex = Math.max(0, Math.min(sourceItems.length, toIndex + adjust));
        sourceItems.splice(insertIndex, 0, activeId);
        next[sourceContainer] = sourceItems;
        setContainers(next);
        await persistContainer(sourceContainer);
        toast.success("Module reordered", {
          position: "bottom-right",
          action: {
            label: "Undo",
            onClick: async () => {
              setContainers(prev);
              await persistContainer(sourceContainer);
            },
          },
        });
      } else {
        // Move across containers
        next[sourceContainer] = sourceItems;
        targetItems.splice(toIndex, 0, activeId);
        next[targetContainer] = targetItems;
        setContainers(next);
        await Promise.all([persistContainer(sourceContainer), persistContainer(targetContainer as string)]);
        toast.success("Module moved", {
          position: "bottom-right",
          action: {
            label: "Undo",
            onClick: async () => {
              setContainers(prev);
              await Promise.all([persistContainer(sourceContainer), persistContainer(targetContainer as string)]);
            },
          },
        });
      }
    };

    return (
      <DndContext sensors={sensors} collisionDetection={rectIntersection} onDragEnd={handleDragEnd}>
        <div className="space-y-4 max-h-96 overflow-auto">
          {(chaptersData?.chapters ?? []).map((chapter: any) => {
            const contId = chapter._id as string;
            const { setNodeRef, isOver } = useContainerDroppable(contId);
            const items = containers[contId] ?? [];
            return (
              <div key={contId} ref={setNodeRef} className={`border rounded p-3 space-y-2 ${isOver ? "ring-1 ring-primary/40" : ""}`}>
                <div
                  className={`flex items-center justify-between cursor-pointer ${selectedChapterId === contId ? "bg-blue-50 text-blue-800 -mx-3 -mt-3 px-3 pt-3" : ""}`}
                  onClick={() => setSelectedChapterId(contId)}
                >
                  <span className="font-medium text-sm">{chapter.title}</span>
                  <span className="text-xs text-muted-foreground">{items.length} modules</span>
                </div>
                <div className="flex items-center gap-2 ml-4">
                  <DeleteChapterButton chapterId={contId} onDeleted={() => toast.success("Chapter deleted", { position: "bottom-right" })} />
                </div>
                <SortableContext items={items} strategy={verticalListSortingStrategy}>
                  <div className={`ml-4 space-y-1 rounded min-h-10`}>
                    {items.map((id) => {
                      const m = allModulesById.get(id)!;
                      return (
                        <DnDModuleItem
                          key={id}
                          id={id}
                          title={m.title}
                          selected={selectedModuleId === id}
                          free={freeByModule.has(id)}
                          onClick={(mid) => { setSelectedChapterId(contId); setSelectedModuleId(mid); }}
                        />
                      );
                    })}
                    {items.length === 0 ? (
                      <div className="ml-0 text-xs text-muted-foreground">Drop modules here</div>
                    ) : null}
                  </div>
                </SortableContext>
              </div>
            );
          })}

          {/* Orphaned */}
          {(() => {
            const contId = "orphaned";
            const { setNodeRef, isOver } = useContainerDroppable(contId);
            const items = containers[contId] ?? [];
            return (
          <div ref={setNodeRef} className={`border border-dashed rounded p-3 space-y-2 ${isOver ? "ring-1 ring-primary/40" : ""}`}>
            <div className="text-sm font-medium text-muted-foreground">Modules without Chapter</div>
                <SortableContext items={items} strategy={verticalListSortingStrategy}>
                  <div className={`space-y-1 rounded min-h-10`}>
                    {items.map((id) => {
                      const m = allModulesById.get(id)!;
                      return (
                        <DnDModuleItem
                          key={id}
                          id={id}
                          title={m.title}
                          selected={selectedModuleId === id}
                          free={freeByModule.has(id)}
                          onClick={(mid) => { setSelectedChapterId(""); setSelectedModuleId(mid); }}
                        />
                      );
                    })}
                    {items.length === 0 ? (
                      <div className="text-xs text-muted-foreground">Drop modules here</div>
                    ) : null}
                  </div>
                </SortableContext>
          </div>
            );
          })()}
        </div>
        <DragOverlay dropAnimation={null}>
          {active ? (
            <div className="pointer-events-none shadow-xl shadow-black/20 ring-1 ring-black/10 rounded bg-background px-2 py-2 text-sm z-[9999]">
              <span className="opacity-80">Moving…</span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    );
  }

  return (
    <div className="mx-auto max-w-[1400px] p-4 flex flex-col lg:flex-row gap-6">
      {/* Left column (sticky) */}
      <div className="w-full lg:w-[520px] shrink-0 space-y-4 lg:sticky lg:top-[64px] self-start">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Quick actions</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <button className="border rounded px-3 py-2 text-sm" onClick={() => setShowCreateChapter((v) => !v)}>{showCreateChapter ? "Hide" : "New Chapter"}</button>
            <button className="border rounded px-3 py-2 text-sm" onClick={() => setShowCreateModule((v) => !v)}>{showCreateModule ? "Hide" : "New Module"}</button>
            <button className="border rounded px-3 py-2 text-sm" onClick={() => setShowUploadVideo((v) => !v)}>{showUploadVideo ? "Hide" : "Upload Video"}</button>
            <button className="border rounded px-3 py-2 text-sm" onClick={() => setShowUploadPdf((v) => !v)}>{showUploadPdf ? "Hide" : "Upload PDF"}</button>
            <Link className="border rounded px-3 py-2 text-sm" to="/admin/students">Students</Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Chapters & Modules</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {chaptersData === undefined ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <ChaptersModulesDnD />
            )}

            {/* Create chapter */}
            {showCreateChapter && (
              <div className="pt-2 border-t mt-2 space-y-2">
                <div className="text-xs text-muted-foreground">Create chapter</div>
                <div className="flex gap-2">
                  <input
                    className="border rounded px-2 py-2 flex-1"
                    placeholder="Chapter title"
                    value={newChapterTitle}
                    onChange={(e) => setNewChapterTitle(e.target.value)}
                  />
                  <button
                    className="border rounded px-3 disabled:opacity-60"
                    disabled={!newChapterTitle.trim()}
                    onClick={async () => {
                      if (!newChapterTitle.trim()) return;
                      const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
                      const createdId = await createChapter({
                        title: newChapterTitle.trim(),
                        slug: slugify(newChapterTitle),
                        description: `Chapter: ${newChapterTitle.trim()}`
                      } as any);
                      setNewChapterTitle("");
                      setSelectedChapterId(createdId as any);
                      toast.success("Chapter created", { position: "bottom-right" });
                    }}
                  >
                    Create
                  </button>
                </div>
              </div>
            )}

            {/* Create module */}
            {showCreateModule && (
              <div className="pt-2 border-t mt-2 space-y-2">
                <div className="text-xs text-muted-foreground">Create module</div>
                <div className="space-y-2">
                  <select
                    className="border rounded px-2 py-2 w-full text-sm"
                    value={selectedChapterId}
                    onChange={(e) => setSelectedChapterId(e.target.value)}
                  >
                    <option value="">No Chapter (orphaned)</option>
                    {(chaptersData?.chapters ?? []).map((chapter: any) => (
                      <option key={chapter._id} value={chapter._id}>
                        {chapter.title}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <input
                      className="border rounded px-2 py-2 flex-1"
                      placeholder="Module title"
                      value={newModuleTitle}
                      onChange={(e) => setNewModuleTitle(e.target.value)}
                    />
                    <button
                      className="border rounded px-3 disabled:opacity-60"
                      disabled={!newModuleTitle.trim()}
                      onClick={async () => {
                        if (!newModuleTitle.trim()) return;
                        const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
                        const createdId = await createModule({
                          title: newModuleTitle.trim(),
                          slug: slugify(newModuleTitle),
                          chapterId: selectedChapterId || undefined
                        } as any);
                        setNewModuleTitle("");
                        setSelectedModuleId(createdId as any);
                        toast.success("Module created", { position: "bottom-right" });
                      }}
                    >
                      Create
                    </button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Video</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <div className="flex gap-2">
              <input className="border rounded px-2 py-2 flex-1" placeholder="Video title (optional)" value={title} onChange={(e) => { setTitle(e.target.value); }} />
              <button className="border rounded px-3 disabled:opacity-60" onClick={handleCreateVideo} disabled={!selectedModuleId || isUpsertingVideo}>{isUpsertingVideo ? <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-current border-t-transparent animate-spin" /> Saving…</span> : "Save Title"}</button>
            </div>
            <div className="text-xs text-muted-foreground">If no video exists yet, saving will create it for this module.</div>
            <div className="flex items-center gap-2">
              <input
                id="free-preview-toggle"
                type="checkbox"
                className="h-4 w-4 accent-green-600"
                checked={!!selectedVideo?.previewUnlocked}
                onChange={async (e) => {
                  if (!selectedVideo?._id) return;
                  await updateVideo({ id: selectedVideo._id, previewUnlocked: e.target.checked } as any);
                  toast.success(e.target.checked ? "Marked as Free preview" : "Locked for free users", { position: "bottom-right" });
                }}
              />
              <label htmlFor="free-preview-toggle" className="text-sm">Free preview</label>
            </div>
            {/* Module-level toggle removed: gating is per-video only */}
            {showUploadVideo && (
              <div className="space-y-2">
                <FileUpload
                  accept="video/*"
                  onChange={(f) => setVideoFile(f[0] ?? null)}
                  className="border border-dashed bg-background border-neutral-200 dark:border-neutral-800 rounded-lg"
                />
                <button className="border rounded px-3 py-2 disabled:opacity-60" onClick={handleVideoUpload} disabled={!videoFile || !selectedModuleId || isUploadingVideo}>
                  {isUploadingVideo ? <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-current border-t-transparent animate-spin" /> Uploading…</span> : "Upload"}
                </button>
                {isUploadingVideo && (
                  <div className="space-y-1">
                    <div className="h-2 w-full bg-gray-200 rounded overflow-hidden">
                      <div className="h-full bg-blue-600 transition-[width]" style={{ width: `${Math.min(100, Math.max(0, videoPercent))}%` }} />
                    </div>
                    <div className="text-xs text-muted-foreground">{Math.round(videoPercent)}% {videoEta != null && isFinite(videoEta) ? `• ${Math.max(0, Math.round(videoEta))}s left` : ""}</div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Summary (public)</CardTitle></CardHeader>
          <CardContent>
            <RichTextEditor
              value={summary}
              onChange={(html) => { setSummary(html); saveMetadataDebounced({ description: html }); }}
              placeholder="Write the summary…"
              heightClass="min-h-48"
            />
            {saving && <div className="text-xs text-muted-foreground mt-2">Saving…</div>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Quiz</CardTitle>
          </CardHeader>
          <CardContent>
            {selectedModuleId && (
              <QuizManager
                moduleId={selectedModuleId as any}
                moduleTitle={selectedModule?.title || "Unknown Module"}
              />
            )}
          </CardContent>
        </Card>

        {/* Notes editor removed – students manage their own notes on their dashboard */}


        {showUploadPdf && (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Past Papers (PDF) — by Module</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <input className="border rounded px-2 py-2 w-full" placeholder="PDF title (optional)" value={pdfTitle} onChange={(e) => setPdfTitle(e.target.value)} />
              <FileUpload
                accept="application/pdf"
                onChange={(f) => setPdfFile(f[0] ?? null)}
                className="border border-dashed bg-background border-neutral-200 dark:border-neutral-800 rounded-lg"
              />
              <button className="border rounded px-3 py-2 disabled:opacity-60" onClick={async () => { await handlePdfUpload(); toast.success("PDF uploaded", { position: "bottom-right" }); }} disabled={!pdfFile || !selectedModuleId}>Upload PDF</button>
              <div className="mt-3 space-y-2">
                {resourcesForModule === undefined ? (
                  <Skeleton className="h-5 w-2/3" />
                ) : (resourcesForModule ?? []).length === 0 ? (
                  <div className="text-sm text-muted-foreground">No PDFs yet.</div>
                ) : (
                  (resourcesForModule ?? []).map((r: any) => (
                    <div key={r._id} className="border rounded p-2">
                      <div className="flex items-center justify-between gap-2">
                        <input className="border rounded px-2 py-1 text-sm flex-1" defaultValue={r.title} onBlur={async (e) => { await updateResource({ id: r._id, title: e.target.value } as any); toast.success("File renamed", { position: "bottom-right" }); }} />
                        <button className="text-xs underline" onClick={async () => { if (!confirm("Delete file?")) return; await deleteResource({ id: r._id } as any); toast.success("File deleted", { position: "bottom-right" }); }}>Delete</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right column (preview) */}
      <div className="hidden lg:block w-px bg-border rounded self-stretch" aria-hidden />
      <div className="flex-1 space-y-4">
        {selectedModule && (
          <div className="flex flex-wrap gap-2">
            <button className="border rounded px-3 py-1 text-sm disabled:opacity-60" disabled={!selectedModule} onClick={() => { if (!selectedModule) return; setRenameModuleTitle(selectedModule.title); setOpenRenameModule(true); }}>Rename Module</button>
            <button className="border rounded px-3 py-1 text-sm disabled:opacity-60" disabled={!selectedModule} onClick={() => setOpenDeleteModule(true)}>Delete Module</button>
            <button className="border rounded px-3 py-1 text-sm disabled:opacity-60" disabled={!selectedVideo} onClick={() => setOpenDeleteVideo(true)}>Delete Video</button>
          </div>
        )}
        <Card className="overflow-hidden">
          <CardHeader className="pb-2"><CardTitle className="text-base">Module Preview</CardTitle></CardHeader>
          <CardContent>
            {!selectedModule ? (
              <div className="w-full h-[560px] bg-muted rounded grid place-items-center text-sm text-muted-foreground">No module selected</div>
            ) : (
              <VideoPreview selectedVideo={selectedVideo} />
            )}
          </CardContent>
        </Card>

        {selectedModule && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Summary</CardTitle></CardHeader>
          <CardContent>
            <div className="tiptap max-w-none" dangerouslySetInnerHTML={{ __html: summary || "" }} />
          </CardContent>
        </Card>
        )}

        {selectedModule && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Notes</CardTitle></CardHeader>
          <CardContent>
            <div className="tiptap max-w-none" dangerouslySetInnerHTML={{ __html: notes || "" }} />
          </CardContent>
        </Card>
        )}

        {selectedModule && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Past Papers Preview</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {(resourcesForModule ?? []).filter((r: any) => r.kind === "pdf").map((r: any) => (
              <div key={r._id} className="w-full h-[480px] border rounded overflow-hidden">
                <iframe title={r.title} src={r.url} className="w-full h-full" />
              </div>
            ))}
          </CardContent>
        </Card>
        )}

        

        <Dialog open={openRenameModule} onOpenChange={setOpenRenameModule}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Rename Module</DialogTitle>
              <DialogDescription>Update the module title.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <input className="border rounded px-2 py-2 w-full" value={renameModuleTitle} onChange={(e) => setRenameModuleTitle(e.target.value)} />
              <div className="flex justify-end gap-2">
                <button className="border rounded px-3 py-2" onClick={() => setOpenRenameModule(false)}>Cancel</button>
                <button className="border rounded px-3 py-2 disabled:opacity-60" disabled={isRenamingModule || !renameModuleTitle.trim()} onClick={async () => {
                  if (!selectedModule) return;
                  setIsRenamingModule(true);
                  try { await updateModule({ id: selectedModule._id, title: renameModuleTitle.trim() } as any); setOpenRenameModule(false); toast.success("Module renamed", { position: "bottom-right" }); } finally { setIsRenamingModule(false); }
                }}>{isRenamingModule ? <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-current border-t-transparent animate-spin" /> Saving…</span> : "Save"}</button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={openDeleteModule} onOpenChange={setOpenDeleteModule}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Module</DialogTitle>
              <DialogDescription>This action cannot be undone.</DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-2">
              <button className="border rounded px-3 py-2" onClick={() => setOpenDeleteModule(false)}>Cancel</button>
              <button className="border rounded px-3 py-2 disabled:opacity-60" disabled={isDeletingModule} onClick={async () => {
                if (!selectedModule) return;
                setIsDeletingModule(true);
                try { await deleteModule({ id: selectedModule._id } as any); setSelectedModuleId(""); setOpenDeleteModule(false); toast.success("Module deleted", { position: "bottom-right" }); } finally { setIsDeletingModule(false); }
              }}>{isDeletingModule ? <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-current border-t-transparent animate-spin" /> Deleting…</span> : "Delete"}</button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={openRenameVideo} onOpenChange={setOpenRenameVideo}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Rename Video</DialogTitle>
              <DialogDescription>Update the video title.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <input className="border rounded px-2 py-2 w-full" value={renameVideoTitle} onChange={(e) => setRenameVideoTitle(e.target.value)} />
              <div className="flex justify-end gap-2">
                <button className="border rounded px-3 py-2" onClick={() => setOpenRenameVideo(false)}>Cancel</button>
                <button className="border rounded px-3 py-2 disabled:opacity-60" disabled={isRenamingVideo || !renameVideoTitle.trim()} onClick={async () => {
                  if (!selectedVideo) return;
                  setIsRenamingVideo(true);
                  try { await updateVideo({ id: selectedVideo._id, title: renameVideoTitle.trim() } as any); setOpenRenameVideo(false); toast.success("Video renamed", { position: "bottom-right" }); } finally { setIsRenamingVideo(false); }
                }}>{isRenamingVideo ? <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-current border-t-transparent animate-spin" /> Saving…</span> : "Save"}</button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={openDeleteVideo} onOpenChange={setOpenDeleteVideo}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Video</DialogTitle>
              <DialogDescription>This action cannot be undone.</DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-2">
              <button className="border rounded px-3 py-2" onClick={() => setOpenDeleteVideo(false)}>Cancel</button>
              <button className="border rounded px-3 py-2 disabled:opacity-60" disabled={isDeletingVideo} onClick={async () => {
                if (!selectedVideo) return;
                setIsDeletingVideo(true);
                try { await deleteVideo({ id: selectedVideo._id } as any); setOpenDeleteVideo(false); toast.success("Video deleted", { position: "bottom-right" }); } finally { setIsDeletingVideo(false); }
              }}>{isDeletingVideo ? <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-current border-t-transparent animate-spin" /> Deleting…</span> : "Delete"}</button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

function DeleteChapterButton({ chapterId, onDeleted }: { chapterId: string; onDeleted: () => void }) {
  const deleteChapter = useMutation((api as any).chapters?.deleteChapter);
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  return (
    <>
      <button className="text-xs underline text-red-600" onClick={() => setOpen(true)}>Delete chapter</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Chapter</DialogTitle>
            <DialogDescription>This will permanently delete the chapter and all of its modules. This action cannot be undone.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <button className="border rounded px-3 py-2" onClick={() => setOpen(false)}>Cancel</button>
            <button className="border rounded px-3 py-2 bg-red-600 text-white disabled:opacity-60" disabled={isDeleting} onClick={async () => {
              setIsDeleting(true);
              try {
                await deleteChapter({ id: chapterId } as any);
                setOpen(false);
                onDeleted();
              } finally {
                setIsDeleting(false);
              }
            }}>{isDeleting ? <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-current border-t-transparent animate-spin" /> Deleting…</span> : "Delete"}</button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function VideoPreview({ selectedVideo }: { selectedVideo: any }) {
  const data = useQuery(api.videos.getVideoBySlug, selectedVideo?.slug ? ({ slug: selectedVideo.slug } as any) : undefined as any);
  const isLoadingVideo = selectedVideo?._id ? data === undefined : false;
  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2"><CardTitle className="text-base">Video Preview</CardTitle></CardHeader>
      <CardContent>
        <div className="aspect-video w-full rounded bg-muted relative overflow-hidden">
          {isLoadingVideo ? (
            <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">Loading…</div>
          ) : data?.url ? (
            <video className="w-full h-full" src={data.url as string} controls poster={data.posterUrl ?? undefined} />
          ) : (
            <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">No video uploaded.</div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}


