import type { Route } from "./+types/post-signup";
import { redirect } from "react-router";
import { isFeatureEnabled, isServiceEnabled } from "../../config";

export async function loader(args: Route.LoaderArgs) {
  const authEnabled = isFeatureEnabled("auth") && isServiceEnabled("clerk");
  if (!authEnabled) {
    throw redirect("/");
  }

  const { getAuth } = await import("@clerk/react-router/ssr.server");
  const { createClerkClient } = await import("@clerk/react-router/api.server");

  const auth = await getAuth(args);
  if (!auth.userId) {
    throw redirect("/sign-in");
  }

  const client = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY as string });
  const user = await client.users.getUser(auth.userId);
  const adminEmail = process.env.VITE_ADMIN_EMAIL || "admin@example.com";
  const email = user?.primaryEmailAddress?.emailAddress;
  const isAdmin = !!email && email === adminEmail;

  if (isAdmin) {
    throw redirect("/dashboard");
  }

  throw redirect("/onboarding");
}

export default function PostSignupRedirect() {
  return null;
}


