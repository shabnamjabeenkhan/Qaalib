"use client";
import { useQuery } from "convex/react";
import { Badge } from "~/components/ui/badge";
import { api } from "../../../convex/_generated/api";
import { isFeatureEnabled } from "../../../config";
import { SignOutButton } from "@clerk/react-router";
import {
  IconDotsVertical,
  IconLogout,
  IconUserCircle,
} from "@tabler/icons-react";
import { Loader2, SettingsIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "~/components/ui/sidebar";
import { useClerk } from "@clerk/react-router";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "~/components/ui/dialog";
import { useAction } from "convex/react";
import { Skeleton } from "~/components/ui/skeleton";
import { useState } from "react";
import { useI18n } from "~/lib/i18n";

export function NavUser({ user }: any) {
  const { t } = useI18n();
  const { isMobile } = useSidebar();
  const userFullName = user.firstName + " " + user.lastName;
  const userEmail = user.emailAddresses[0].emailAddress;
  const userInitials =
    (user?.firstName?.charAt(0) || "").toUpperCase() +
    (user?.lastName?.charAt(0) || "").toUpperCase();
  const userProfile = user.imageUrl;
  const { signOut } = useClerk();
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [open, setOpen] = useState(false);
  const loadPlans = useAction(api.subscriptions.getAvailablePlansQuery);
  const [plans, setPlans] = useState<any | null>(null);
  const [plansLoading, setPlansLoading] = useState(false);
  const [plansError, setPlansError] = useState<string | null>(null);
  const createCheckout = useAction(api.subscriptions.createCheckoutSession);
  const [pendingPriceId, setPendingPriceId] = useState<string | null>(null);

  // no useEffect fetching — fetch on click instead

  const showBillingUi = isFeatureEnabled("payments") && isFeatureEnabled("convex");

  function PlanPill() {
    const subscription = useQuery(api.subscriptions.fetchUserSubscription);
    const hasActive = subscription?.status === "active";
    if (!hasActive) return null;

    const interval = (subscription?.interval || "").replace("_", " ");
    const intervalShort = interval === "month" ? t("monthShort") : interval === "year" ? t("yearShort") : interval;
    const currency = subscription?.currency?.toUpperCase();
    const symbol = currency === "USD" ? "$" : "";
    const amount = typeof subscription?.amount === "number" ? (subscription.amount / 100).toFixed(0) : undefined;
    const label = amount ? `${symbol}${amount}${intervalShort ? "/" + intervalShort : ""}` : t("active");
    return (
      <div className="mb-2">
        <Badge variant="outline" className="rounded-full px-2 py-0.5 text-xs">
          {label}
        </Badge>
      </div>
    );
  }

  function UpgradeButton() {
    const subscription = useQuery(api.subscriptions.fetchUserSubscription);
    const hasActive = subscription?.status === "active";
    if (hasActive) return null;

    return (
      <>
        <div className="mb-2">
          <Button
            size="sm"
            className="w-full"
            onClick={async () => {
              setPlansError(null);
              setPlansLoading(true);
              setOpen(true);
              try {
                const res = await loadPlans({} as any);
                setPlans(res);
              } catch (e) {
                console.error(e);
                setPlansError("Failed to load plans");
              } finally {
                setPlansLoading(false);
              }
            }}
          >
            {t("upgradePlan")}
          </Button>
        </div>
        {/* Dialog rendered globally outside conditional below */}
      </>
    );
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        {showBillingUi && <UpgradeButton />}
        {showBillingUi && <PlanPill />}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="h-8 w-8 rounded-lg">
                <AvatarImage src={userProfile} alt={userFullName} />
                <AvatarFallback className="rounded-lg">
                  {userInitials}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{userFullName}</span>
                <span className="text-muted-foreground truncate text-xs">
                  {userEmail}
                </span>
              </div>
              <IconDotsVertical className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage src={userProfile} alt={userFullName} />
                  <AvatarFallback className="rounded-lg">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">{userFullName}</span>
                  <span className="text-muted-foreground truncate text-xs">
                    {userEmail}
                  </span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem>
                <IconUserCircle />
                {t("account")}
              </DropdownMenuItem>
              <DropdownMenuItem>
                <SettingsIcon />
                {t("settings")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => signOut({ redirectUrl: "/" })}>
              <IconLogout />
              {t("signout")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {/* Stable, globally-rendered plans dialog to avoid unmount/flicker */}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{t("chooseYourPlan")}</DialogTitle>
              <DialogDescription>
                {t("supportYourLearning")}
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-1 gap-4">
              {plansLoading && (
                <>
                  {[0,1].map((i) => (
                    <div key={i} className="rounded-xl border bg-card p-5 shadow-sm">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <Skeleton className="h-5 w-48 mb-2" />
                          <Skeleton className="h-4 w-80" />
                        </div>
                        <Skeleton className="h-8 w-20 rounded-full" />
                      </div>
                    </div>
                  ))}
                </>
              )}
              {plansError && (
                <div className="text-sm text-red-600">{plansError}</div>
              )}
              {plans?.disabled && (
                <div className="text-sm text-muted-foreground">Billing is not configured.</div>
              )}
              {(plans?.items || []).map((p: any) => (
                <div key={p.id} className="rounded-xl border bg-card p-5 shadow-sm hover:shadow transition-shadow">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="font-semibold text-base">{p.name}</div>
                      {p.description && (
                        <div className="text-sm text-muted-foreground mt-1 max-w-prose">{p.description}</div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {p.prices.map((price: any) => {
                        const amount = (price.amount / 100).toFixed(0);
                        const currency = (price.currency || "USD").toUpperCase();
                        const symbol = currency === "USD" ? "$" : currency === "GBP" ? "£" : "";
                        const interval = price.interval === "month" ? t("monthShort") : price.interval === "year" ? t("yearShort") : price.interval;
                        return (
                          <div key={price.id} className="flex items-center gap-2">
                            <span className="rounded-full bg-muted px-3 py-1 text-sm font-medium">
                              {symbol}{amount}/{interval}
                            </span>
                            <Button
                              variant="default"
                              size="sm"
                              className="rounded-full"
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
                                <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> {t("redirecting")}</span>
                              ) : (
                                <>{t("purchase")}</>
                              )}
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
              {plans && plans.items?.length === 0 && !plansLoading && !plansError && !plans?.disabled && (
                <div className="text-sm text-muted-foreground">No plans available.</div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
