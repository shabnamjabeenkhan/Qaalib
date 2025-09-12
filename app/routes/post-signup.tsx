import type { Route } from "./+types/post-signup";
import { useEffect } from "react";
import { Navigate, useNavigate } from "react-router";
import { useAuth, useUser } from "@clerk/react-router";

export async function loader(_: Route.LoaderArgs) {
  return {};
}

export default function PostSignupRedirect() {
  const navigate = useNavigate();
  const { isSignedIn, isLoaded } = useAuth();
  const { user } = useUser();
  const email = user?.primaryEmailAddress?.emailAddress;
  const adminEmailsRaw = (import.meta as any).env?.VITE_ADMIN_EMAILS || (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@example.com";
  const adminEmails = String(adminEmailsRaw)
    .split(/[;,\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const isAdmin = !!email && adminEmails.includes(email.toLowerCase());

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      navigate("/sign-in", { replace: true });
      return;
    }
    navigate(isAdmin ? "/admin" : "/onboarding", { replace: true });
  }, [isLoaded, isSignedIn, isAdmin, navigate]);

  return null;
}


