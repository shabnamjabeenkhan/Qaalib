import { IconDashboard, IconSettings, IconMessageCircle } from "@tabler/icons-react";
import { Link, useLocation } from "react-router";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useEffect, useRef } from "react";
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

const data = {
  navSecondary: [
    {
      title: "Settings",
      url: "/dashboard/settings",
      icon: IconSettings,
    },
  ],
};

export function AppSidebar({
  variant,
  user,
}: {
  variant: "sidebar" | "floating" | "inset";
  user: any;
}) {
  const location = useLocation();
  const modules = useQuery(api.modules.listModules, {} as any);
  const progress = useConvexQuery(convexApi.progress.list, {} as any) || [];
  const toggleComplete = useConvexMutation(convexApi.progress.toggleComplete);
  const seedModules = useMutation(api.modules.seedPlaceholders);
  const adminEmail = (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@example.com";
  const isAdmin = !!user?.primaryEmailAddress?.emailAddress && user.primaryEmailAddress.emailAddress === adminEmail;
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
              <span className="text-sm font-semibold tracking-wide">Qaalib</span>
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
                  <span className="inline-flex items-center gap-2"><IconDashboard size={14} /> Dashboard</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        )}
        <div className="pl-3 pr-2 py-3 text-xs font-semibold uppercase text-muted-foreground">Modules</div>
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
            const isCompleted = !!p?.completed || p?.percent === 100;
            const selectedSlug = new URLSearchParams(location.search).get("module");
            const isSelected = selectedSlug === m.slug;
            return (
              <SidebarMenuItem key={m._id}>
                <div className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${isCompleted ? "bg-green-50 text-green-800" : "text-foreground"} ${isSelected ? "ring-2 ring-primary bg-primary/5" : ""}`}>
                  <input
                    type="checkbox"
                    checked={isCompleted}
                    onChange={async () => { await toggleComplete({ moduleId: m._id } as any); }}
                    className="h-4 w-4 accent-green-600"
                    aria-label={isCompleted ? "Mark as incomplete" : "Mark as complete"}
                  />
                  <SidebarMenuButton
                    asChild
                    size="sm"
                    className={`flex-1 justify-center ${isCompleted ? "bg-green-100 text-green-800" : isSelected ? "bg-primary/10 text-primary" : "hover:bg-sidebar-accent"} border border-dashed ${isCompleted ? "border-green-300" : isSelected ? "border-primary" : "border-muted-foreground/30"}`}
                  >
                    <Link to={`/dashboard?module=${encodeURIComponent(m.slug)}`} prefetch="viewport" aria-current={isSelected ? "page" : undefined}>
                      <span className="text-sm font-medium">{m.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </div>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>{user && <NavUser user={user} />}</SidebarFooter>
    </Sidebar>
  );
}
