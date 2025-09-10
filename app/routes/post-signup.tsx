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
  const adminEmail = (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@example.com";
  const email = user?.primaryEmailAddress?.emailAddress;
  const isAdmin = !!email && email === adminEmail;

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      navigate("/sign-in", { replace: true });
      return;
    }
    navigate(isAdmin ? "/dashboard" : "/onboarding", { replace: true });
  }, [isLoaded, isSignedIn, isAdmin, navigate]);

  return null;
}


