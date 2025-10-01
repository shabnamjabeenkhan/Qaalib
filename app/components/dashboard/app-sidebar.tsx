"use client";
import { IconDashboard, IconSettings, IconMessageCircle, IconLock } from "@tabler/icons-react";
import { IconTool, IconUsers } from "@tabler/icons-react";
import { Link, useLocation } from "react-router";
import { useUser } from "@clerk/react-router";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useEffect, useRef, useState } from "react";
import { NavMain } from "./nav-main";
import { NavSecondary } from "./nav-secondary";
import { NavUser } from "./nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "~/components/ui/sidebar";
import { useMutation as useConvexMutation, useQuery as useConvexQuery } from "convex/react";
import { api as convexApi } from "../../../convex/_generated/api";
import { Skeleton } from "~/components/ui/skeleton";
import { useI18n } from "~/lib/i18n";
import { ChevronDown, ChevronRight } from "lucide-react";

// items now computed inside component for i18n

export function AppSidebar({
  variant,
}: {
  variant: "sidebar" | "floating" | "inset";
}) {
  const { t } = useI18n();
  const location = useLocation();
  const { user, isLoaded, isSignedIn } = useUser();
  const chaptersData = useQuery((api as any).chapters?.listChaptersWithModules, {} as any);
  const progress = useConvexQuery(convexApi.progress.list, {} as any) || [];
  const toggleComplete = useConvexMutation(convexApi.progress.toggleComplete);
  const subStatus = useConvexQuery(convexApi.subscriptions.checkUserSubscriptionStatus, {} as any);
  const hasActiveSubscription = !!subStatus?.hasActiveSubscription;
  const videos = useQuery(api.videos.listVideos, {} as any) || [];
  const freeByModule = new Map<string, boolean>();
  for (const v of videos) {
    if (v.moduleId) {
      if (v.previewUnlocked) freeByModule.set(v.moduleId, true);
      else if (!freeByModule.has(v.moduleId)) freeByModule.set(v.moduleId, false);
    }
  }
  const seedModules = useMutation(api.modules.seedPlaceholders);
  const seedChapters = useMutation((api as any).chapters?.seedPlaceholderChapters);
  const [optimisticCompleted, setOptimisticCompleted] = useState<Record<string, boolean>>({});
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>({});
  const adminEmailsRaw = (import.meta as any).env?.VITE_ADMIN_EMAILS || (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@example.com";
  const adminEmails = String(adminEmailsRaw)
    .split(/[;,\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const isAdmin = !!user?.primaryEmailAddress?.emailAddress && adminEmails.includes(user.primaryEmailAddress.emailAddress.toLowerCase());
  // Auto-seed placeholders globally (one-shot on first viewer) to visualize long lists
  const seededRef = useRef(false);
  useEffect(() => {
    if (!chaptersData) return;
    const totalModules = (chaptersData.chapters || []).reduce((acc: number, ch: any) => acc + (ch.modules?.length || 0), 0) + (chaptersData.orphanedModules?.length || 0);

    if (totalModules < 150 && !seededRef.current) {
      seededRef.current = true;

      // First seed chapters if we don't have enough
      const chapterCount = chaptersData.chapters?.length || 0;
      if (chapterCount < 10) {
        void seedChapters({ count: 10 } as any).then(() => {
          // Then seed modules
          void seedModules({ count: 150 } as any).catch(() => {
            seededRef.current = false;
          });
        }).catch(() => {
          seededRef.current = false;
        });
      } else {
        // Just seed modules
        void seedModules({ count: 150 } as any).catch(() => {
          seededRef.current = false;
        });
      }
    }
  }, [chaptersData, seedModules, seedChapters]);

  const toggleChapterExpansion = (chapterId: string) => {
    setExpandedChapters(prev => ({
      ...prev,
      [chapterId]: !prev[chapterId]
    }));
  };

  // Ensure the chapter containing the selected module is expanded
  useEffect(() => {
    const currentSelectedSlug = new URLSearchParams(location.search).get("module");
    if (!currentSelectedSlug || !chaptersData) return;
    const containing = (chaptersData.chapters || []).find((ch: any) =>
      (ch.modules || []).some((m: any) => {
        if (!currentSelectedSlug || !m.slug) return false;
        return currentSelectedSlug.trim() === m.slug.trim();
      })
    );
    if (containing && !expandedChapters[containing._id]) {
      setExpandedChapters((prev) => ({ ...prev, [containing._id]: true }));
    }
  }, [location.search, chaptersData, expandedChapters]);

  // Define selectedSlug once at the component level to avoid confusion
  const selectedSlug = new URLSearchParams(location.search).get("module");


  // Debug the actual URL and selection
  console.log(`🎯 Current URL selectedSlug: "${selectedSlug}"`);

  // Simple exact string matching - no normalization to avoid bugs
  const isModuleSelected = (moduleSlug: string) => {
    const result = selectedSlug === moduleSlug;

    // Debug every module selection for debugging
    if (moduleSlug === "module-3" || moduleSlug === "module-43") {
      console.log(`🔍 Module ${moduleSlug}: selectedSlug="${selectedSlug}" === moduleSlug="${moduleSlug}" = ${result}`);
    }

    return result;
  };

  return (
    <Sidebar collapsible="offcanvas" variant={variant}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <Link to="/" prefetch="viewport" className="block pl-3 pr-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold tracking-wide">
                <img src="/qaalib.svg" alt="Qalib logo" className="h-4 w-4" />
                {t("brand.name")}
              </span>
            </Link>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {!isAdmin && (
          <SidebarMenu className="mt-2">
            <SidebarMenuItem>
              <SidebarMenuButton asChild className="text-sm">
                <Link to="/dashboard" prefetch="viewport">
                  <span className="inline-flex items-center gap-2"><IconDashboard size={14} /> {t("sidebar.dashboard")}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        )}
        {isAdmin && (
          <>
            <SidebarMenu className="mt-2">
              <SidebarMenuItem>
                <SidebarMenuButton asChild className="text-sm">
                  <Link to="/admin" prefetch="viewport">
                    <span className="inline-flex items-center gap-2"><IconTool size={14} /> {t("sidebar.adminPanel")}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            <SidebarMenu className="mt-2">
              <SidebarMenuItem>
                <SidebarMenuButton asChild className="text-sm">
                  <Link to="/dashboard/admin/students" prefetch="viewport">
                    <span className="inline-flex items-center gap-2"><IconUsers size={14} /> Students</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </>
        )}
        <div className="pl-3 pr-2 py-3 text-xs font-semibold uppercase text-muted-foreground">Chapters</div>
        <SidebarMenu>
          {chaptersData === undefined && (
            Array.from({ length: 5 }).map((_, i) => (
              <SidebarMenuItem key={`skeleton-chapter-${i}`}>
                <div className="flex items-center gap-2 rounded-md px-2 py-1.5">
                  <Skeleton className="h-4 w-4 rounded-sm" />
                  <Skeleton className="h-6 w-full" />
                </div>
              </SidebarMenuItem>
            ))
          )}

          {/* Render chapters with their modules */}
          {(chaptersData?.chapters ?? []).map((chapter: any) => {
            const chapterHasSelectedModule = (chapter.modules ?? []).some((m: any) => isModuleSelected(m.slug));
            const isExpanded = expandedChapters[chapter._id] || chapterHasSelectedModule;

            return (
              <SidebarMenuItem key={chapter._id}>
                <div className="space-y-1">
                  {/* Chapter header */}
                  <button
                    onClick={() => toggleChapterExpansion(chapter._id)}
                    className="flex items-center gap-2 w-full rounded-lg px-3 py-2 text-left hover:bg-sidebar-accent/60 transition-colors outline-none focus:outline-none focus-visible:outline-none ring-0"
                  >
                    {isExpanded ? (
                      <ChevronDown size={14} className="text-muted-foreground" />
                    ) : (
                      <ChevronRight size={14} className="text-muted-foreground" />
                    )}
                    <span className="font-medium text-sm">{chapter.title}</span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {chapter.modules?.length || 0}
                    </span>
                  </button>

                  {/* Chapter modules (when expanded) */}
                  {isExpanded && (
                    <div className="ml-6 space-y-1">
                      {(chapter.modules ?? []).map((m: any) => {
                        const p = progress.find((x: any) => x.moduleId === m._id);
                        const serverCompleted = !!p?.completed || p?.percent === 100;
                        const isCompleted =
                          optimisticCompleted[m._id] !== undefined
                            ? optimisticCompleted[m._id]
                            : serverCompleted;
                        const isSelected = isModuleSelected(m.slug);

                        // Debug completion and selection status
                        if (m.title === "Module 3" || m.title === "Module 43") {
                          console.log(`📊 ${m.title}: isSelected=${isSelected}, isCompleted=${isCompleted}, serverCompleted=${serverCompleted}`);
                        }
                        const isPending = !!pendingIds[m._id];
                        const isFreePreview = !!freeByModule.get(m._id);
                        const isLocked = !isAdmin && !hasActiveSubscription && !isFreePreview;

                        return (
                          <div key={`chapter-module-${m._id}`} className="flex items-center gap-2 rounded-lg px-3 py-2 transition-all">
                            <input
                              type="checkbox"
                              checked={isCompleted}
                              onChange={async () => {
                                const next = !isCompleted;
                                setOptimisticCompleted((prev) => ({ ...prev, [m._id]: next }));
                                setPendingIds((prev) => ({ ...prev, [m._id]: true }));
                                try {
                                  await toggleComplete({ moduleId: m._id } as any);
                                } catch (e) {
                                  setOptimisticCompleted((prev) => ({ ...prev, [m._id]: !next }));
                                } finally {
                                  setPendingIds((prev) => ({ ...prev, [m._id]: false }));
                                }
                              }}
                              className="h-4 w-4 accent-green-600 disabled:opacity-60"
                              disabled={isPending}
                              aria-label={isCompleted ? t("sidebar.markIncomplete") : t("sidebar.markComplete")}
                              aria-busy={isPending}
                            />
                            <SidebarMenuButton
                              asChild
                              size="sm"
                              data-module-id={m._id}
                              data-module-slug={m.slug}
                              className={`flex-1 justify-start transition-colors border focus:outline-none focus-visible:outline-none ring-0 hover:bg-sidebar-accent border-muted-foreground/30 border-dashed
                                ${isSelected
                                  ? "bg-sidebar-accent"
                                  : isLocked
                                    ? "text-muted-foreground/90"
                                    : ""}
                              `}
                            >
                              <Link to={`/dashboard?module=${encodeURIComponent(m.slug)}`} prefetch="viewport">
                                <span className="inline-flex items-center gap-2 text-sm">
                                  {!isAdmin && isLocked && <IconLock size={14} />}
                                  {m.title}
                                </span>
                              </Link>
                            </SidebarMenuButton>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </SidebarMenuItem>
            );
          })}

          {/* Render orphaned modules (modules without chapters) */}
          {(chaptersData?.orphanedModules ?? []).length > 0 && (
            <>
              <div className="pl-3 pr-2 py-2 text-xs font-medium text-muted-foreground border-t mt-2 pt-4">
                Other Modules
              </div>
              {(chaptersData?.orphanedModules ?? []).map((m: any) => {
                const p = progress.find((x: any) => x.moduleId === m._id);
                const serverCompleted = !!p?.completed || p?.percent === 100;
                const isCompleted =
                  optimisticCompleted[m._id] !== undefined
                    ? optimisticCompleted[m._id]
                    : serverCompleted;
                const isSelected = isModuleSelected(m.slug);
                const isPending = !!pendingIds[m._id];
                const isFreePreview = !!freeByModule.get(m._id);
                const isLocked = !isAdmin && !hasActiveSubscription && !isFreePreview;

                return (
                  <SidebarMenuItem key={`orphaned-module-${m._id}`}>
                    <div className="flex items-center gap-2 rounded-lg px-3 py-2 transition-all">
                      <input
                        type="checkbox"
                        checked={isCompleted}
                        onChange={async () => {
                          const next = !isCompleted;
                          setOptimisticCompleted((prev) => ({ ...prev, [m._id]: next }));
                          setPendingIds((prev) => ({ ...prev, [m._id]: true }));
                          try {
                            await toggleComplete({ moduleId: m._id } as any);
                          } catch (e) {
                            setOptimisticCompleted((prev) => ({ ...prev, [m._id]: !next }));
                          } finally {
                            setPendingIds((prev) => ({ ...prev, [m._id]: false }));
                          }
                        }}
                        className="h-4 w-4 accent-green-600 disabled:opacity-60"
                        disabled={isPending}
                        aria-label={isCompleted ? t("sidebar.markIncomplete") : t("sidebar.markComplete")}
                        aria-busy={isPending}
                      />
                      <SidebarMenuButton
                        asChild
                        size="sm"
                        data-module-id={m._id}
                        data-module-slug={m.slug}
                        className={`flex-1 justify-start transition-colors border focus:outline-none focus-visible:outline-none ring-0 hover:bg-sidebar-accent border-muted-foreground/30 border-dashed
                          ${isSelected
                            ? "bg-sidebar-accent"
                            : isLocked
                              ? "text-muted-foreground/90"
                              : ""}
                        `}
                      >
                        <Link to={`/dashboard?module=${encodeURIComponent(m.slug)}`} prefetch="viewport">
                          <span className="inline-flex items-center gap-2 text-sm">
                            {!isAdmin && isLocked && <IconLock size={14} />}
                            {m.title}
                          </span>
                        </Link>
                      </SidebarMenuButton>
                    </div>
                  </SidebarMenuItem>
                );
              })}
            </>
          )}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <NavSecondary items={[{ title: t("settings"), url: "/dashboard/settings", icon: IconSettings }]} />
        {isLoaded && isSignedIn && user && <NavUser user={user} />}
      </SidebarFooter>
    </Sidebar>
  );
}
