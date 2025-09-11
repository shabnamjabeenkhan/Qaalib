import { isFeatureEnabled, isServiceEnabled } from "../../config";
import HeroSection from "~/components/homepage/hero";
import AboutMeSection from "~/components/homepage/about-me";
import TestimonialsSection from "~/components/homepage/testimonials";
import { api } from "../../convex/_generated/api";
import type { Route } from "./+types/home";
import { Suspense, lazy } from 'react';
import { ContentSkeleton, FeatureSkeleton, PricingSkeleton } from '~/components/ui/skeleton';
import MathBackground from "~/components/homepage/math-background";

// Lazy load components below the fold
const ContentSection = lazy(() => import("~/components/homepage/content"));
const CoreFeaturesSection = lazy(() => import("~/components/homepage/core-features"));
const ConvexComparison = lazy(() => import("~/components/homepage/convex-comparison").then(m => ({ default: m.ConvexComparison })));
const Pricing = lazy(() => import("~/components/homepage/pricing"));
const FAQ = lazy(() => import("~/components/homepage/faq"));
const Footer = lazy(() => import("~/components/ui/footer-section").then(m => ({ default: m.Footer })));

export function meta({}: Route.MetaArgs) {
  const title = "Qaalib - Bilingual GCSE/IGCSE Maths";
  const description =
    "Bilingual English–Somali GCSE/IGCSE maths platform with videos, notes, quizzes, and progress tracking.";
  const keywords = "Qaalib, GCSE, IGCSE, Maths, Somali, Bilingual";
  const siteUrl = "https://www.kaizen.codeandcreed.tech/";
  const imageUrl = "/kaizen.png";

  return [
    { title },
    {
      name: "description",
      content: description,
    },

    // Open Graph / Facebook
    { property: "og:type", content: "website" },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:image", content: imageUrl },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:url", content: siteUrl },
    { property: "og:site_name", content: "Qaalib" },

    // Twitter Card
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    {
      name: "twitter:description",
      content: description,
    },
    { name: "twitter:image", content: imageUrl },
    {
      name: "keywords",
      content: keywords,
    },
    { name: "author", content: "Qaalib" },
    { name: "favicon", content: imageUrl },
  ];
}

export async function loader(args: Route.LoaderArgs) {
  const authEnabled = isFeatureEnabled("auth") && isServiceEnabled("clerk");
  const convexEnabled = isFeatureEnabled("convex") && isServiceEnabled("convex");
  const paymentsEnabled = isFeatureEnabled("payments") && isServiceEnabled("polar");

  // 1. Auth: get userId if auth enabled, else null
  let userId: string | null = null;
  if (authEnabled) {
    const { getAuth } = await import("@clerk/react-router/ssr.server");
    ({ userId } = await getAuth(args));
  }

  // 2. Fetch subscription status & plans only if Convex enabled
  let subscriptionData: { hasActiveSubscription: boolean } | null = null;
  let plans: any = null;

  if (convexEnabled) {
    const { fetchQuery, fetchAction } = await import("convex/nextjs");

    const promises: Promise<any>[] = [
      userId
        ? fetchQuery(api.subscriptions.checkUserSubscriptionStatus, {
            userId,
          }).catch((error: unknown) => {
            console.error("Failed to fetch subscription data:", error);
            return null;
          })
        : Promise.resolve(null),
    ];

    // Only fetch plans if payments are enabled
    if (paymentsEnabled) {
      promises.push(fetchAction(api.subscriptions.getAvailablePlans));
    } else {
      promises.push(Promise.resolve(null));
    }

    [subscriptionData, plans] = await Promise.all(promises);
  }

  return {
    isSignedIn: !!userId,
    hasActiveSubscription: subscriptionData?.hasActiveSubscription || false,
    plans,
  };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <section className="relative">
        <MathBackground scope="parent" density={0.0022} />
        <HeroSection loaderData={loaderData} />
      </section>

      <section className="relative">
        <MathBackground scope="parent" density={0.0018} />
        <AboutMeSection />
      </section>

      <section className="relative">
        <MathBackground scope="parent" density={0.0016} />
        <TestimonialsSection />
      </section>

      <section className="relative">
        <MathBackground scope="parent" density={0.0018} />
        <Suspense fallback={<div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6"><PricingSkeleton /><PricingSkeleton /></div>}>
          <Pricing loaderData={loaderData} />
        </Suspense>
      </section>

      <section className="relative">
        <MathBackground scope="parent" density={0.0014} />
        <Suspense fallback={<ContentSkeleton />}>
          <FAQ />
        </Suspense>
      </section>

      <section className="relative">
        <MathBackground scope="parent" density={0.0012} />
        <Suspense fallback={<div className="h-32 bg-muted" />}>
          <Footer />
        </Suspense>
      </section>
    </>
  );
}
