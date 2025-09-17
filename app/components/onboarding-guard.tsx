import { useMemo } from "react";
import { Navigate, useLocation } from "react-router";
import { useAuth, useUser } from "@clerk/react-router";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

export default function OnboardingGuard() {
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const location = useLocation();
  const profile = useQuery(api.profiles.get, {} as any);

  const complete = useMemo(() => {
    return !!(profile && (profile.onboardingComplete || profile.pathway));
  }, [profile]);

  const adminEmailsRaw = (import.meta as any).env?.VITE_ADMIN_EMAILS || (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@example.com";
  const adminEmails = String(adminEmailsRaw)
    .split(/[;,.\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const email = user?.primaryEmailAddress?.emailAddress;
  const isAdmin = !!email && adminEmails.includes(email.toLowerCase());

  // Allow unauthenticated users
  if (!isSignedIn) return null;

  // For admins: if they hit /onboarding, send to /admin; otherwise don't block
  if (isAdmin) {
    if (location.pathname === "/onboarding") {
      return <Navigate to="/admin" replace />;
    }
    return null;
  }

  // Wait for profile to load before deciding
  if (profile === undefined) return null;

  const path = location.pathname;
  const isOnboarding = path === "/onboarding";
  const isAuthRoute = path.startsWith("/sign-in") || path.startsWith("/sign-up") || path.startsWith("/post-signup");

  // Block accessing onboarding once complete
  if (isOnboarding && complete) {
    return <Navigate to="/dashboard" replace />;
  }

  // Force onboarding for signed-in users until complete, except on auth/onboarding routes
  if (!complete && !isOnboarding && !isAuthRoute) {
    return <Navigate to="/onboarding" replace />;
  }

  return null;
}


