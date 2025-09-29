import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import { ClerkProvider, useAuth } from "@clerk/react-router";
import { dark } from "@clerk/themes";
import { ConvexReactClient, ConvexProvider } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import type { Route } from "./+types/root";
import "./app.css";
import { ThemeProvider } from "next-themes";
import { Analytics } from "@vercel/analytics/react";
import { config, initializeConfig, isFeatureEnabled, isServiceEnabled } from "../config";
import { Toaster } from "sonner";
import { UserSync } from "~/components/dashboard/user-sync";
import NavigationLoader from "~/components/navigation-loader";
import MathBackground from "~/components/homepage/math-background";
import { I18nProvider } from "~/lib/i18n";
import OnboardingGuard from "~/components/onboarding-guard";

// Defer configuration initialization
let configInitialized = false;
const ensureConfigInitialized = () => {
  if (!configInitialized) {
    initializeConfig();
    configInitialized = true;
  }
};

// Lazy initialize Convex client
let convex: ConvexReactClient | null = null;
const getConvexClient = () => {
  ensureConfigInitialized();
  if (!convex && isFeatureEnabled('convex') && config.services.convex?.url) {
    convex = new ConvexReactClient(config.services.convex.url);
  }
  return convex;
};

export async function loader(args: Route.LoaderArgs) {
  ensureConfigInitialized();
  if (isFeatureEnabled('auth') && isServiceEnabled('clerk')) {
    const { rootAuthLoader } = await import("@clerk/react-router/ssr.server");
    return rootAuthLoader(args);
  }
  return {};
}

export const links: Route.LinksFunction = () => [
  // DNS prefetch for external services
  { rel: "dns-prefetch", href: "https://fonts.googleapis.com" },
  { rel: "dns-prefetch", href: "https://fonts.gstatic.com" },
  { rel: "dns-prefetch", href: "https://api.convex.dev" },
  { rel: "dns-prefetch", href: "https://clerk.dev" },
  
  // Preconnect to font services
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  
  // Optimized font loading - only load commonly used weights
  {
    rel: "preload",
    href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap",
    as: "style",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap",
    media: "print",
    onLoad: "this.media='all'",
  },
  // Handwritten font for math background (Kalam)
  {
    rel: "preload",
    href: "https://fonts.googleapis.com/css2?family=Kalam:wght@300;400;700&display=swap",
    as: "style",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Kalam:wght@300;400;700&display=swap",
    media: "print",
    onLoad: "this.media='all'",
  },
  
  // Preload critical images with proper types
  {
    rel: "preload",
    href: "/kaizen-no-bg.png",
    as: "image",
    type: "image/png",
    fetchPriority: "high",
  },
  {
    rel: "preload",
    href: "/kaizen-favicon.png", 
    as: "image",
    type: "image/png",
  },
  
  // Icon
  {
    rel: "icon",
    type: "image/svg+xml",
    href: "/qaalib.svg",
  },
  // PNG fallbacks
  {
    rel: "icon",
    type: "image/png",
    sizes: "32x32",
    href: "/kaizen-favicon/favicon-32x32.png",
  },
  {
    rel: "icon",
    type: "image/png",
    sizes: "16x16",
    href: "/kaizen-favicon/favicon-16x16.png",
  },
  // Apple touch icon
  {
    rel: "apple-touch-icon",
    sizes: "180x180",
    href: "/kaizen-favicon/apple-touch-icon.png",
  },
  // Web app manifest (if installed)
  {
    rel: "manifest",
    href: "/kaizen-favicon/site.webmanifest",
  },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <Analytics />
          <NavigationLoader />
          <I18nProvider>
            {children}
          </I18nProvider>
          <Toaster />
          <ScrollRestoration />
          <Scripts />
        </ThemeProvider>
      </body>
    </html>
  );
}

export default function App({ loaderData }: Route.ComponentProps) {
  ensureConfigInitialized();
  const authEnabled = isFeatureEnabled('auth') && isServiceEnabled('clerk');
  const convexClient = getConvexClient();
  const convexEnabled = isFeatureEnabled('convex') && convexClient;

  // Case 1: Both auth and convex enabled
  if (authEnabled && convexEnabled && convexClient) {
  return (
    <ClerkProvider
      loaderData={loaderData}
      signUpFallbackRedirectUrl="/post-signup"
      signInFallbackRedirectUrl="/post-signup"
      appearance={{ baseTheme: dark }}
    >
      <ConvexProviderWithClerk client={convexClient} useAuth={useAuth}>
        {/* Ensure user is upserted on any page after sign-in (including home) */}
        <UserSync />
        {/* Enforce onboarding redirect rules for signed-in users */}
        <OnboardingGuard />
        <div className="relative min-h-screen">
          <MathBackground density={0.0012} />
          <Outlet />
        </div>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
  }

  // Case 2: Only auth enabled
  if (authEnabled && !convexEnabled) {
    return (
      <ClerkProvider
        loaderData={loaderData}
      signUpFallbackRedirectUrl="/post-signup"
      signInFallbackRedirectUrl="/post-signup"
        appearance={{ baseTheme: dark }}
      >
        <div className="relative min-h-screen">
          <MathBackground density={0.0012} />
          <Outlet />
        </div>
      </ClerkProvider>
    );
  }

  // Case 3: Only convex enabled
  if (!authEnabled && convexEnabled && convexClient) {
    return (
      <ConvexProvider client={convexClient}>
        <div className="relative min-h-screen">
          <MathBackground density={0.0012} />
          <Outlet />
        </div>
      </ConvexProvider>
    );
  }

  // Case 4: Neither auth nor convex enabled
  return (
    <div className="relative min-h-screen">
      <MathBackground density={0.0012} />
      <Outlet />
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "The requested page could not be found."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
