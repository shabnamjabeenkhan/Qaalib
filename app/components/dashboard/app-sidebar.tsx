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

// items now computed inside component for i18n

export function AppSidebar({
  variant,
}: {
  variant: "sidebar" | "floating" | "inset";
}) {
  const { t } = useI18n();
  const location = useLocation();
  const { user, isLoaded, isSignedIn } = useUser();
  const modules = useQuery(api.modules.listModules, {} as any);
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
  const [optimisticCompleted, setOptimisticCompleted] = useState<Record<string, boolean>>({});
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});
  const adminEmailsRaw = (import.meta as any).env?.VITE_ADMIN_EMAILS || (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@example.com";
  const adminEmails = String(adminEmailsRaw)
    .split(/[;,\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const isAdmin = !!user?.primaryEmailAddress?.emailAddress && adminEmails.includes(user.primaryEmailAddress.emailAddress.toLowerCase());
  // Auto-seed placeholders globally (one-shot on first viewer) to visualize long module list
  const seededRef = useRef(false);
  useEffect(() => {
    if (!modules) return;
    if (modules.length < 150 && !seededRef.current) {
      seededRef.current = true;
      void seedModules({ count: 150 } as any).catch(() => {
        seededRef.current = false;
      });
    }
  }, [modules, seedModules]);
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
        <div className="pl-3 pr-2 py-3 text-xs font-semibold uppercase text-muted-foreground">{t("sidebar.modules")}</div>
        <SidebarMenu>
          {modules === undefined && (
            Array.from({ length: 10 }).map((_, i) => (
              <SidebarMenuItem key={`skeleton-${i}`}>
                <div className="flex items-center gap-2 rounded-md px-2 py-1.5">
                  <Skeleton className="h-4 w-4 rounded-sm" />
                  <Skeleton className="h-6 w-full" />
                </div>
              </SidebarMenuItem>
            ))
          )}
          {(modules ?? []).map((m: any) => {
            const p = progress.find((x: any) => x.moduleId === m._id);
            const serverCompleted = !!p?.completed || p?.percent === 100;
            const isCompleted =
              optimisticCompleted[m._id] !== undefined
                ? optimisticCompleted[m._id]
                : serverCompleted;
            const selectedSlug = new URLSearchParams(location.search).get("module");
            const isSelected = selectedSlug === m.slug;
            const isPending = !!pendingIds[m._id];
            const isFreePreview = !!freeByModule.get(m._id);
            const isLocked = !isAdmin && !hasActiveSubscription && !isFreePreview;
            return (
              <SidebarMenuItem key={m._id}>
                <div
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 transition-all
                    ${isSelected
                      ? "bg-primary/10 text-primary shadow-[inset_0_0_0_1px_hsl(var(--primary)/0.6),0_2px_6px_-2px_hsl(var(--primary)/0.25)]"
                      : isCompleted
                        ? "bg-green-50 text-green-800"
                        : isLocked
                          ? "text-muted-foreground/90"
                          : "text-foreground hover:bg-sidebar-accent/60"}
                  `}
                >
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
                        // revert on error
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
                    className={`flex-1 justify-center transition-colors border
                      ${isSelected
                        ? "bg-transparent text-primary border-transparent"
                        : isCompleted
                          ? "bg-green-100 text-green-800 border-green-300"
                          : isLocked
                            ? "border-muted-foreground/30 border-dashed"
                            : "hover:bg-sidebar-accent border-muted-foreground/30 border-dashed"}
                    `}
                  >
                    <Link to={`/dashboard?module=${encodeURIComponent(m.slug)}`} prefetch="viewport" aria-current={isSelected ? "page" : undefined}>
                      <span className="inline-flex items-center gap-2 text-sm font-medium">
                        {!isAdmin && isLocked && <IconLock size={14} />}
                        {m.title}
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </div>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <NavSecondary items={[{ title: t("settings"), url: "/dashboard/settings", icon: IconSettings }]} />
        {isLoaded && isSignedIn && user && <NavUser user={user} />}
      </SidebarFooter>
    </Sidebar>
  );
}
