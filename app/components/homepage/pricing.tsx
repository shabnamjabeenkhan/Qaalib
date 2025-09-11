"use client";
import { useAuth } from "@clerk/react-router";
import { useAction, useMutation, useQuery } from "convex/react";
import { Check, Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { api } from "../../../convex/_generated/api";
import { isFeatureEnabled, config } from "../../../config";
import { useI18n } from "~/lib/i18n";

export default function Pricing({ loaderData }: { loaderData: any }) {
  const { t } = useI18n();
  // Early return if payments are not enabled
  if (!isFeatureEnabled('payments') || !config.ui.showPricing) {
    return null;
  }

  const { isSignedIn } = useAuth();
  const [loadingPriceId, setLoadingPriceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const userSubscription = useQuery(api.subscriptions.fetchUserSubscription);
  const createCheckout = useAction(api.subscriptions.createCheckoutSession);
  const createPortalUrl = useAction(api.subscriptions.createCustomerPortalUrl);
  const upsertUser = useMutation(api.users.upsertUser);

  const handleSubscribe = async (priceId: string) => {
    if (!isSignedIn) {
      window.location.href = "/sign-in";
      return;
    }

    setLoadingPriceId(priceId);
    setError(null);

    try {
      // Ensure user exists in database before action
      await upsertUser();

      // If user has active subscription, redirect to customer portal for plan changes
      if (
        userSubscription?.status === "active" &&
        userSubscription?.customerId
      ) {
        const portalResult = await createPortalUrl({
          customerId: userSubscription.customerId,
        });
        window.open(portalResult.url, "_blank");
        setLoadingPriceId(null);
        return;
      }

      // Otherwise, create new checkout for first-time subscription
      const checkoutUrl = await createCheckout({ priceId });

      window.location.href = checkoutUrl;
    } catch (error) {
      console.error("Failed to process subscription action:", error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to process request. Please try again.";
      setError(errorMessage);
      setLoadingPriceId(null);
    }
  };

  function benefitsForPlan(allPlans: any[], currentPlan: any) {
    const price = currentPlan.prices?.[0] || {};
    const interval = (price.interval || "month").toString();
    const base: string[] = [
      t("pricing.benefit.1"),
      t("pricing.benefit.2"),
      t("pricing.benefit.3"),
      t("pricing.benefit.4"),
      t("pricing.benefit.5"),
    ];
    if (interval === "year") {
      const monthly = allPlans.find((p: any) => (p.prices?.[0]?.interval || "") === "month");
      const monthlyAmount = monthly?.prices?.[0]?.amount;
      const yearlyAmount = price.amount;
      const saveLabel = typeof monthlyAmount === "number" && typeof yearlyAmount === "number"
        ? (() => {
            const est = monthlyAmount * 12 - yearlyAmount;
            if (est > 0) return t("pricing.bestValueSave").replace("${amount}", (est / 100).toFixed(0));
            return t("pricing.bestValueAnnual");
          })()
        : t("pricing.bestValueAnnual");
      return [
        ...base,
        "Priority content requests (topics/past papers)",
        saveLabel,
      ];
    }
    return base;
  }

  return (
    <section id="pricing" className="py-16 md:py-32">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mx-auto max-w-2xl space-y-6 text-center">
          <h1 className="text-center text-4xl font-semibold lg:text-5xl">
            {t("pricing.title")}
          </h1>
          <p>
            {t("pricing.subtitle")}
          </p>
        </div>

        {!loaderData?.plans ? (
          <div className="mt-8 flex items-center justify-center">
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{t("pricing.loading")}</span>
            </div>
            {error && <p className="text-red-500 mt-4 text-center">{error}</p>}
          </div>
        ) : (
          (() => {
            const plans = loaderData.plans.items as any[];
            const count = plans.length as number;
            const cols =
              count <= 1
                ? "grid-cols-1"
                : count === 2
                  ? "grid-cols-1 sm:grid-cols-2"
                  : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3";
            return (
            <div className={`mt-8 grid gap-6 md:mt-20 ${cols} justify-items-center w-fit mx-auto`}>
            {plans
              .sort((a: any, b: any) => {
                const priceComparison = a.prices[0].amount - b.prices[0].amount;
                return priceComparison !== 0
                  ? priceComparison
                  : a.name.localeCompare(b.name);
              })
              .map((plan: any, index: number) => {
                const isPopular =
                  loaderData.plans.items.length === 2
                    ? index === 1
                    : index === Math.floor(loaderData.plans.items.length / 2); // Mark middle/higher priced plan as popular
                const price = plan.prices[0];
                const isCurrentPlan =
                  userSubscription?.status === "active" &&
                  userSubscription?.amount === price.amount;

                return (
                  <Card
                    key={plan.id}
                    className={`relative ${isPopular ? "border-primary" : ""} ${
                      isCurrentPlan ? "border-green-500 bg-green-50/50" : ""
                    }`}
                  >
                    {isPopular && !isCurrentPlan && (
                      <span className="bg-primary text-primary-foreground absolute inset-x-0 -top-3 mx-auto flex h-6 w-fit items-center rounded-full px-3 py-1 text-xs font-medium">
                        {t("pricing.popular")}
                      </span>
                    )}
                    {isCurrentPlan && (
                      <span className="bg-green-500 text-white absolute inset-x-0 -top-3 mx-auto flex h-6 w-fit items-center rounded-full px-3 py-1 text-xs font-medium">
                        {t("pricing.currentPlan")}
                      </span>
                    )}

                    <CardHeader>
                      <CardTitle className="font-medium">{plan.name}</CardTitle>

                      <span className="my-3 block text-2xl font-semibold">
                        ${(price.amount / 100).toFixed(0)} /{" "}
                        {price.interval || "mo"}
                      </span>

                      <CardDescription className="text-sm">
                        {plan.description}
                      </CardDescription>

                      <Button
                        className="mt-4 w-full"
                        variant={
                          isCurrentPlan
                            ? "secondary"
                            : isPopular
                            ? "default"
                            : "outline"
                        }
                        onClick={() => handleSubscribe(price.id)}
                        disabled={loadingPriceId === price.id}
                      >
                        {loadingPriceId === price.id ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            {t("pricing.settingUpCheckout")}
                          </>
                        ) : isCurrentPlan ? (
                          t("pricing.currentPlanCheck")
                        ) : userSubscription?.status === "active" ? (
                          (() => {
                            const currentAmount = userSubscription.amount || 0;
                            const newAmount = price.amount;

                            if (newAmount > currentAmount) {
                              return `Upgrade (+$${(
                                (newAmount - currentAmount) /
                                100
                              ).toFixed(0)}/mo)`;
                            } else if (newAmount < currentAmount) {
                              return `Downgrade (-$${(
                                (currentAmount - newAmount) /
                                100
                              ).toFixed(0)}/mo)`;
                            } else {
                              return t("pricing.managePlan");
                            }
                          })()
                        ) : (
                          t("pricing.getStarted")
                        )}
                      </Button>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      <hr className="border-dashed" />

                      <ul className="list-outside space-y-3 text-sm">
                        {benefitsForPlan(plans, plan).map((b) => (
                          <li key={b} className="flex items-center gap-2">
                            <Check className="size-3" />
                            {b}
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
            );
          })()
        )}

        {error && (
          <div className="mt-8 p-4 bg-red-50 border border-red-200 rounded-md max-w-md mx-auto">
            <p className="text-red-800 text-center">{error}</p>
          </div>
        )}

        {userSubscription &&
          !loaderData.plans?.items.some(
            (plan: any) => plan.prices[0].id === userSubscription.polarPriceId
          ) && (
            <div className="mt-8 p-4 bg-amber-50 border border-amber-200 rounded-md max-w-md mx-auto">
              <p className="text-amber-800 text-center text-sm">{t("pricing.userHasOther")}</p>
            </div>
          )}
      </div>
    </section>
  );
}
