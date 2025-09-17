import { SignUp } from "@clerk/react-router";
import { dark } from "@clerk/themes";
import { Navigate } from "react-router";
import { isFeatureEnabled, isServiceEnabled } from "../../config";

export default function SignUpPage() {
  // Redirect if auth is not enabled
  if (!isFeatureEnabled('auth') || !isServiceEnabled('clerk')) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="flex items-center justify-center h-screen">
      <SignUp
        redirectUrl="/post-signup"
        afterSignUpUrl="/post-signup"
        appearance={{ baseTheme: dark }}
      />
    </div>
  );
}
