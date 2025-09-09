import { IconDashboard, IconSettings, IconMessageCircle } from "@tabler/icons-react";
import { Link } from "react-router";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useEffect } from "react";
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
  const modules = useQuery(api.modules.listModules, {} as any);
  const adminEmail = (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@example.com";
  const isAdmin = !!user?.primaryEmailAddress?.emailAddress && user.primaryEmailAddress.emailAddress === adminEmail;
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
          {(modules ?? []).map((m: any) => (
            <SidebarMenuItem key={m._id}>
              <SidebarMenuButton asChild size="sm">
                <Link to={`/dashboard?module=${encodeURIComponent(m.slug)}`} prefetch="viewport">
                  {m.title}
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>{user && <NavUser user={user} />}</SidebarFooter>
    </Sidebar>
  );
}
