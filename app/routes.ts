import {
  type RouteConfig,
  index,
  layout,
  route,
} from "@react-router/dev/routes";

// Static routes configuration - no dynamic config loading during module initialization
const routes: RouteConfig = [
  // Home route is always available
  index("routes/home.tsx"),
  
  // Changelog is always available
  route("changelog", "routes/changelog.tsx"),
  
  // Authentication routes (always included, conditionally rendered)
  route("sign-in/*", "routes/sign-in.tsx"),
  route("sign-up/*", "routes/sign-up.tsx"),
  route("post-signup", "routes/post-signup.tsx"),
  
  // Success route (after checkout)
  route("success", "routes/success.tsx"),

  // Onboarding route
  route("onboarding", "routes/onboarding.tsx"),

  // Forum routes (always included, auth-protected in components)
  route("forum", "routes/forum._index.tsx"),
  route("forum/new", "routes/forum.new.tsx"),
  route("forum/post/:postId", "routes/forum.post.$postId.tsx"),

  // Standalone Admin route (no dashboard layout/sidebar)
  route("admin", "routes/admin.tsx"),
  route("admin/students", "routes/admin-students.tsx"),
  route("admin/students/:userId", "routes/admin-student.$userId.tsx"),
  
  // Dashboard routes (always included)
  layout("routes/dashboard/layout.tsx", [
    route("dashboard", "routes/dashboard/index.tsx"),
    route("dashboard/settings", "routes/dashboard/settings.tsx"),
    route("dashboard/chat", "routes/dashboard/chat.tsx"),
    route("dashboard/admin", "routes/dashboard/admin.tsx"),
    route("dashboard/admin/students", "routes/dashboard/admin-students.tsx"),
    route("dashboard/admin/students/:userId", "routes/dashboard/admin-student.$userId.tsx"),
  ]),

  // MVP videos
  route("videos", "routes/videos.tsx"),
  route("videos/:slug", "routes/videos.$slug.tsx"),
];

export default routes satisfies RouteConfig;
