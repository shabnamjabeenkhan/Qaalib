"use client";
import { useQuery, useAction } from "convex/react";
import { useAuth } from "@clerk/react-router";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Calendar, CreditCard, ExternalLink, Loader2 } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useState } from "react";
import { isFeatureEnabled, config } from "../../config";
import { useI18n } from "~/lib/i18n";

export default function SubscriptionStatus() {
  const { t } = useI18n();
  // Early return if payments are not enabled
  if (!isFeatureEnabled('payments') || !config.ui.showPricing) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("sub.title")}</CardTitle>
          <CardDescription>{t("sub.disabled")}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  // Early return if convex is not enabled (needed for subscription data)
  if (!isFeatureEnabled('convex')) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("sub.title")}</CardTitle>
          <CardDescription>{t("sub.requiresBackend")}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const { isSignedIn, userId } = useAuth();
  const [loadingDashboard, setLoadingDashboard] = useState(false);

  const subscription = useQuery(api.subscriptions.fetchUserSubscription);
  const subscriptionStatus = useQuery(
    api.subscriptions.checkUserSubscriptionStatus,
    {
      userId: isSignedIn ? userId : undefined,
    }
  );
  const createPortalUrl = useAction(api.subscriptions.createCustomerPortalUrl);

  const handleManageSubscription = async () => {
    if (!subscription?.customerId) return;

    setLoadingDashboard(true);
    try {
      const result = await createPortalUrl({
        customerId: subscription.customerId,
      });
      window.open(result.url, "_blank");
    } catch (error) {
      console.error("Failed to open customer portal:", error);
    } finally {
      setLoadingDashboard(false);
    }
  };

  if (!isSignedIn) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("sub.title")}</CardTitle>
          <CardDescription>{t("sub.signInPrompt")}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  // Show a loading state only while data is being fetched (undefined)
  if (subscription === undefined || subscriptionStatus === undefined) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("sub.title")}</CardTitle>
          <CardDescription>
            <div className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> {t("sub.loading")}</div>
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  // After loading, treat a missing subscription (null) as no active subscription
  if (subscription === null || !subscriptionStatus?.hasActiveSubscription) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("sub.title")}</CardTitle>
          <CardDescription>{t("sub.none")}</CardDescription>
        </CardHeader>
        {/* <CardContent>
          <Button asChild className="w-full">
            <span>View Plans</span>
          </Button>
        </CardContent> */}
      </Card>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-green-100 text-green-800 border-green-200";
      case "canceled":
        return "bg-red-100 text-red-800 border-red-200";
      case "past_due":
        return "bg-yellow-100 text-yellow-800 border-yellow-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">{t("sub.title")}
              <Badge
                variant="outline"
                className={getStatusColor(subscription.status || "unknown")}
              >
                {subscription.status || "unknown"}
              </Badge>
            </CardTitle>
            <CardDescription>{t("sub.manage")}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex items-center gap-3">
            <CreditCard className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">{t("sub.amount")}</p>
              <p className="text-sm text-muted-foreground">
                $
                {subscription.amount
                  ? (subscription.amount / 100).toFixed(2)
                  : "0.00"}{" "}
                {subscription.currency
                  ? subscription.currency.toUpperCase()
                  : "USD"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">{t("sub.nextBilling")}</p>
              <p className="text-sm text-muted-foreground">
                {subscription.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).toLocaleDateString() : t("sub.na")}
              </p>
            </div>
          </div>
        </div>
        {subscription.cancelAtPeriodEnd && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-md"><p className="text-sm text-yellow-800">{t("sub.willCancel")}</p></div>
        )}
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={handleManageSubscription}
            disabled={loadingDashboard || !subscription.customerId}
            className="flex-1"
          >
            {loadingDashboard ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" /> {t("sub.loadingBtn")}</>) : (<><ExternalLink className="mr-2 h-4 w-4" /> {t("sub.manageBtn")}</>)}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
